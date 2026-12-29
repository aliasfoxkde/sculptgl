#![cfg_attr(not(target_arch = "wasm32"), windows_subsystem = "windows")]

use eframe::egui::{self, Color32, Pos2, Rect, Sense, Stroke, Vec2};
use glam::Vec3;
use simple_sculpt3d_core::{Brush, SculptSession, project_point};
#[cfg(target_arch = "wasm32")]
use std::{cell::RefCell, rc::Rc};
#[cfg(target_arch = "wasm32")]
use wasm_bindgen::JsCast as _;

const MAX_HISTORY_ENTRIES: usize = 32;
const MAX_HISTORY_BYTES: usize = 32 << 20;
const MAX_IMPORT_BYTES: usize = 32 << 20;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Tool {
    Sculpt,
    Paint,
    Orbit,
}

struct SculptApp {
    session: SculptSession,
    tool: Tool,
    brush: Brush,
    brush_radius: f32,
    strength: f32,
    paint_color: [f32; 3],
    mirror_x: bool,
    undo: Vec<Vec<u8>>,
    redo: Vec<Vec<u8>>,
    pending_before: Option<Vec<u8>>,
    last_orbit_delta: Vec2,
    status: String,
    render_texture: Option<egui::TextureHandle>,
    #[cfg(target_arch = "wasm32")]
    pending_files: Rc<RefCell<Vec<(String, Result<Vec<u8>, String>)>>>,
}

impl Default for SculptApp {
    fn default() -> Self {
        Self {
            session: SculptSession::new(),
            tool: Tool::Sculpt,
            brush: Brush::Draw,
            brush_radius: 0.075,
            strength: 0.4,
            paint_color: [0.95, 0.25, 0.16],
            mirror_x: true,
            undo: Vec::new(),
            redo: Vec::new(),
            pending_before: None,
            last_orbit_delta: Vec2::ZERO,
            status: "Drag on the mesh to sculpt. Choose Paint to add vertex color.".to_string(),
            render_texture: None,
            #[cfg(target_arch = "wasm32")]
            pending_files: Rc::default(),
        }
    }
}

impl SculptApp {
    fn show_tools(&mut self, ui: &mut egui::Ui) {
        ui.label("WORKSPACE");
        ui.selectable_value(&mut self.tool, Tool::Sculpt, "Sculpt");
        ui.selectable_value(&mut self.tool, Tool::Paint, "Paint");
        ui.selectable_value(&mut self.tool, Tool::Orbit, "Orbit / move view");
        ui.add_space(8.0);
        ui.label("SCULPT BRUSH");
        egui::ComboBox::from_id_salt("simple-sculpt3d-brush")
            .selected_text(format!("{:?}", self.brush))
            .show_ui(ui, |ui| {
                for brush in [Brush::Draw, Brush::Clay, Brush::Inflate, Brush::Smooth] {
                    ui.selectable_value(&mut self.brush, brush, format!("{brush:?}"));
                }
            });
        ui.label("Brush size");
        ui.add(egui::Slider::new(&mut self.brush_radius, 0.015..=0.2).show_value(false));
        ui.label("Strength");
        ui.add(egui::Slider::new(&mut self.strength, 0.05..=1.0).show_value(false));
        ui.checkbox(&mut self.mirror_x, "Mirror across X");
        ui.label("MESH PAINT");
        let mut color = Color32::from_rgb(
            (self.paint_color[0] * 255.0) as u8,
            (self.paint_color[1] * 255.0) as u8,
            (self.paint_color[2] * 255.0) as u8,
        );
        if ui.color_edit_button_srgba(&mut color).changed() {
            self.paint_color = [
                color.r() as f32 / 255.0,
                color.g() as f32 / 255.0,
                color.b() as f32 / 255.0,
            ];
        }
        ui.small(format!(
            "{} triangles · drag to paint",
            self.session.triangles()
        ));
        self.sync_brush();
    }

    fn sync_brush(&mut self) {
        self.session
            .configure_brush(self.brush, self.brush_radius, self.strength, self.mirror_x);
    }

    fn undo_once(&mut self) {
        let Some(bytes) = self.undo.last().cloned() else {
            return;
        };
        let current = self.session.save_project();
        match self.session.open_project(&bytes) {
            Ok(()) => {
                self.undo.pop();
                let saved = push_bounded_snapshot(&mut self.redo, current);
                self.status = if saved {
                    "Undid the last mesh edit".to_string()
                } else {
                    "Undid the edit; redo is unavailable for this project size.".to_string()
                };
                self.sync_brush();
            }
            Err(error) => self.status = error,
        }
    }

    fn redo_once(&mut self) {
        let Some(bytes) = self.redo.last().cloned() else {
            return;
        };
        let current = self.session.save_project();
        match self.session.open_project(&bytes) {
            Ok(()) => {
                self.redo.pop();
                let saved = push_bounded_snapshot(&mut self.undo, current);
                self.status = if saved {
                    "Redid the mesh edit".to_string()
                } else {
                    "Redid the edit; undo is unavailable for this project size.".to_string()
                };
                self.sync_brush();
            }
            Err(error) => self.status = error,
        }
    }

    fn import_drop(&mut self, name: String, bytes: &[u8]) {
        if bytes.len() > MAX_IMPORT_BYTES {
            self.status = "Mesh file is larger than the 32 MiB POC limit.".to_string();
            return;
        }
        let extension = name
            .rsplit('.')
            .next()
            .unwrap_or_default()
            .to_ascii_lowercase();
        let before = self.session.save_project();
        let result = match extension.as_str() {
            "oxb" => self.session.open_project(bytes),
            "obj" => self.session.import_obj(&name, bytes),
            "stl" => self.session.import_stl(&name, bytes),
            "ply" => self.session.import_ply(&name, bytes),
            _ => {
                self.status =
                    "Open .oxb projects or import .obj, .stl, and .ply meshes.".to_string();
                return;
            }
        };
        match result {
            Ok(()) => {
                let saved = push_bounded_snapshot(&mut self.undo, before);
                self.redo.clear();
                self.sync_brush();
                self.status = if saved {
                    format!("Opened {name}")
                } else {
                    format!("Opened {name}; previous state is too large for undo history.")
                };
            }
            Err(error) => self.status = error,
        }
    }

    fn download(&mut self, extension: &str) {
        let result = match extension {
            "oxb" => Ok(self.session.save_project()),
            "obj" => self.session.export_obj(),
            "ply" => self.session.export_ply(),
            "stl" => self.session.export_stl(),
            _ => Err("Unsupported export format.".to_string()),
        };
        match result {
            Ok(bytes) => match download_bytes(&format!("sculpt.{}", extension), &bytes) {
                Ok(()) => self.status = format!("Downloaded .{extension} mesh"),
                Err(error) => self.status = error,
            },
            Err(error) => self.status = error,
        }
    }
}

impl eframe::App for SculptApp {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        let dropped = ui.input(|input| input.raw.dropped_files.clone());
        for file in dropped {
            let name = file
                .path()
                .file_name()
                .and_then(|name| name.to_str())
                .unwrap_or("mesh.obj")
                .to_string();
            #[cfg(target_arch = "wasm32")]
            {
                let pending = Rc::clone(&self.pending_files);
                wasm_bindgen_futures::spawn_local(async move {
                    let result = file.bytes_async().await;
                    pending.borrow_mut().push((name, result));
                });
            }
            #[cfg(not(target_arch = "wasm32"))]
            match file.bytes() {
                Ok(bytes) => self.import_drop(name, &bytes),
                Err(error) => self.status = error,
            }
        }
        #[cfg(target_arch = "wasm32")]
        let pending_files = std::mem::take(&mut *self.pending_files.borrow_mut());
        #[cfg(target_arch = "wasm32")]
        for (name, result) in pending_files {
            match result {
                Ok(bytes) => self.import_drop(name, &bytes),
                Err(error) => self.status = error,
            }
        }

        egui::Panel::top("simple-sculpt3d-topbar")
            .frame(
                egui::Frame::new()
                    .fill(Color32::from_rgb(24, 28, 35))
                    .inner_margin(10.0),
            )
            .show(ui, |ui| {
                ui.horizontal_wrapped(|ui| {
                    ui.heading("SimpleSculpt3D");
                    ui.label("SculptGL · Rust proof of concept");
                    ui.separator();
                    if ui.button("Open mesh").clicked() {
                        match open_file_picker() {
                            Ok(()) => self.status = "Choose .oxb, .obj, .stl, or .ply".to_string(),
                            Err(error) => self.status = error,
                        }
                    }
                    ui.separator();
                    if ui.button("Undo").clicked() {
                        self.undo_once();
                    }
                    if ui.button("Redo").clicked() {
                        self.redo_once();
                    }
                    ui.separator();
                    if ui.button("Save .oxb").clicked() {
                        self.download("oxb");
                    }
                    if ui.button("Export OBJ").clicked() {
                        self.download("obj");
                    }
                    if ui.button("Export PLY").clicked() {
                        self.download("ply");
                    }
                    if ui.button("Export STL").clicked() {
                        self.download("stl");
                    }
                });
            });

        let narrow = ui.available_width() < 680.0;
        if narrow {
            egui::Panel::bottom("simple-sculpt3d-tools-mobile")
                .resizable(true)
                .default_size(124.0)
                .frame(
                    egui::Frame::new()
                        .fill(Color32::from_rgb(31, 35, 43))
                        .inner_margin(10.0),
                )
                .show(ui, |ui| ui.horizontal_wrapped(|ui| self.show_tools(ui)));
        } else {
            egui::Panel::left("simple-sculpt3d-tools")
                .resizable(false)
                .default_size(224.0)
                .frame(
                    egui::Frame::new()
                        .fill(Color32::from_rgb(31, 35, 43))
                        .inner_margin(12.0),
                )
                .show(ui, |ui| self.show_tools(ui));
        }

        egui::CentralPanel::default()
            .frame(
                egui::Frame::new()
                    .fill(Color32::from_rgb(20, 23, 29))
                    .inner_margin(0.0),
            )
            .show(ui, |ui| {
                let available = ui.available_size();
                let (rect, response) = ui.allocate_exact_size(available, Sense::drag());
                self.handle_viewport_input(rect, &response);
                paint_mesh(ui, rect, &self.session, &mut self.render_texture);
                if response.hovered()
                    && self.tool != Tool::Orbit
                    && let Some(pointer) = response.hover_pos()
                {
                    ui.painter().circle_stroke(
                        pointer,
                        self.brush_radius * rect.width().min(rect.height()),
                        Stroke::new(1.0, Color32::from_white_alpha(180)),
                    );
                }
                ui.painter().text(
                    rect.left_bottom() + Vec2::new(14.0, -12.0),
                    egui::Align2::LEFT_BOTTOM,
                    &self.status,
                    egui::FontId::proportional(12.0),
                    Color32::from_rgb(196, 205, 218),
                );
            });
    }
}

impl SculptApp {
    fn handle_viewport_input(&mut self, rect: Rect, response: &egui::Response) {
        let cancelled = response
            .ctx
            .input(|input| gesture_was_cancelled(&input.raw.events));
        if cancelled && self.pending_before.is_some() {
            self.cancel_pending_edit();
            return;
        }
        let multi_touch = response.ctx.input(|input| input.multi_touch());
        if let Some(gesture) = multi_touch
            && apply_multitouch(
                &mut self.session,
                rect,
                gesture.center_pos,
                gesture.translation_delta,
                gesture.zoom_delta,
            )
        {
            if let Some(before) = self.pending_before.take() {
                if self.tool == Tool::Sculpt {
                    self.session.end_stroke();
                } else if self.tool == Tool::Paint
                    && let Err(error) = self.session.commit_paint()
                {
                    self.status = error;
                }
                let saved = push_bounded_snapshot(&mut self.undo, before);
                self.redo.clear();
                self.status = if saved {
                    "Mesh edit recorded".to_string()
                } else {
                    "Mesh edit completed; this project is too large for undo history.".to_string()
                };
            }
            return;
        }
        let aspect = (rect.width() / rect.height().max(1.0)).max(0.01);
        if response.drag_started() {
            self.last_orbit_delta = Vec2::ZERO;
            if let Some(pointer) = response.interact_pointer_pos() {
                match self.tool {
                    Tool::Sculpt => {
                        let before = self.session.save_project();
                        if self.session.start_stroke(
                            ndc_x(rect, pointer),
                            ndc_y(rect, pointer),
                            aspect,
                            1.0,
                            false,
                        ) {
                            self.pending_before = Some(before);
                        }
                    }
                    Tool::Paint => {
                        let before = self.session.save_project();
                        match self.session.paint_projected(
                            [pointer.x - rect.left(), pointer.y - rect.top()],
                            [rect.width(), rect.height()],
                            self.brush_radius * rect.width().min(rect.height()),
                            self.paint_color,
                            self.strength,
                        ) {
                            Ok(true) => self.pending_before = Some(before),
                            Ok(false) => {}
                            Err(error) => self.status = error,
                        }
                    }
                    Tool::Orbit => {}
                }
            }
        } else if response.dragged()
            && let Some(pointer) = response.interact_pointer_pos()
        {
            match self.tool {
                Tool::Sculpt => {
                    self.session.move_stroke(
                        ndc_x(rect, pointer),
                        ndc_y(rect, pointer),
                        aspect,
                        1.0,
                    );
                }
                Tool::Paint => {
                    if let Err(error) = self.session.paint_projected(
                        [pointer.x - rect.left(), pointer.y - rect.top()],
                        [rect.width(), rect.height()],
                        self.brush_radius * rect.width().min(rect.height()),
                        self.paint_color,
                        self.strength,
                    ) {
                        self.status = error;
                    }
                }
                Tool::Orbit => {
                    let total = response.drag_delta();
                    let delta = total - self.last_orbit_delta;
                    self.last_orbit_delta = total;
                    self.session.orbit(delta.x * 0.008, delta.y * 0.008);
                }
            }
        }
        if response.drag_stopped() {
            if self.tool == Tool::Sculpt {
                self.session.end_stroke();
            } else if self.tool == Tool::Paint
                && let Err(error) = self.session.commit_paint()
            {
                self.status = error;
            }
            if let Some(before) = self.pending_before.take() {
                let saved = push_bounded_snapshot(&mut self.undo, before);
                self.redo.clear();
                self.status = if saved {
                    "Mesh edit recorded".to_string()
                } else {
                    "Mesh edit completed; this project is too large for undo history.".to_string()
                };
            }
            self.last_orbit_delta = Vec2::ZERO;
        }
        let scroll = response.ctx.input(|input| input.smooth_scroll_delta.y);
        if response.hovered() && scroll != 0.0 {
            self.session.zoom(-scroll * 0.001);
        }
    }

    fn cancel_pending_edit(&mut self) {
        if self.pending_before.take().is_none() {
            return;
        }
        self.session.cancel_stroke();
        self.session.cancel_paint();
        self.last_orbit_delta = Vec2::ZERO;
        self.sync_brush();
        self.status = "Gesture cancelled; mesh restored".to_string();
    }
}

fn gesture_was_cancelled(events: &[egui::Event]) -> bool {
    if events.iter().any(|event| {
        matches!(
            event,
            egui::Event::Touch {
                phase: egui::TouchPhase::Cancel,
                ..
            }
        )
    }) {
        return true;
    }
    let pointer_released = events.iter().any(|event| {
        matches!(
            event,
            egui::Event::PointerButton {
                button: egui::PointerButton::Primary,
                pressed: false,
                ..
            }
        )
    });
    !pointer_released
        && events
            .iter()
            .any(|event| matches!(event, egui::Event::PointerGone))
}

fn apply_multitouch(
    session: &mut SculptSession,
    rect: Rect,
    center: Pos2,
    translation: Vec2,
    zoom_delta: f32,
) -> bool {
    if !rect.contains(center) {
        return false;
    }
    session.orbit(translation.x * 0.008, translation.y * 0.008);
    if zoom_delta.is_finite() && zoom_delta > 0.0 && (zoom_delta - 1.0).abs() > 0.001 {
        session.zoom(-zoom_delta.clamp(0.1, 10.0).ln());
    }
    true
}

fn push_bounded_snapshot(stack: &mut Vec<Vec<u8>>, snapshot: Vec<u8>) -> bool {
    push_snapshot_with_limits(stack, snapshot, MAX_HISTORY_ENTRIES, MAX_HISTORY_BYTES)
}

fn push_snapshot_with_limits(
    stack: &mut Vec<Vec<u8>>,
    snapshot: Vec<u8>,
    max_entries: usize,
    max_bytes: usize,
) -> bool {
    if snapshot.len() > max_bytes || max_entries == 0 {
        return false;
    }
    stack.push(snapshot);
    while stack.len() > max_entries
        || stack
            .iter()
            .map(Vec::len)
            .fold(0usize, usize::saturating_add)
            > max_bytes
    {
        if stack.is_empty() {
            break;
        }
        stack.remove(0);
    }
    true
}

fn ndc_x(rect: Rect, pointer: Pos2) -> f32 {
    ((pointer.x - rect.left()) / rect.width().max(1.0)) * 2.0 - 1.0
}

fn ndc_y(rect: Rect, pointer: Pos2) -> f32 {
    1.0 - ((pointer.y - rect.top()) / rect.height().max(1.0)) * 2.0
}

fn paint_mesh(
    ui: &egui::Ui,
    rect: Rect,
    session: &SculptSession,
    texture: &mut Option<egui::TextureHandle>,
) {
    let matrix = session.view_projection(rect.width() / rect.height().max(1.0));
    let vertices = session.vertices();
    let indices = session.indices();
    let width = (rect.width().round() as usize).clamp(1, 2048);
    let height = (rect.height().round() as usize).clamp(1, 2048);
    let mut pixels = vec![Color32::TRANSPARENT; width * height];
    let mut depth = vec![f32::INFINITY; width * height];
    let light_direction = Vec3::new(-0.25, 0.45, 1.0).normalize();
    for tri in indices.as_chunks::<3>().0 {
        let mut screen = [Pos2::ZERO; 3];
        let mut ndc_depth = [0.0; 3];
        let mut colors = [Vec3::ZERO; 3];
        let mut lights = [0.0; 3];
        let mut valid = true;
        for (slot, index) in tri.iter().enumerate() {
            let base = *index as usize * 10;
            if base + 9 >= vertices.len() {
                valid = false;
                break;
            }
            let Some(ndc) = project_point(
                matrix,
                [vertices[base], vertices[base + 1], vertices[base + 2]],
            ) else {
                valid = false;
                break;
            };
            screen[slot] = Pos2::new(
                (ndc[0] + 1.0) * 0.5 * width as f32,
                (1.0 - ndc[1]) * 0.5 * height as f32,
            );
            ndc_depth[slot] = ndc[2];
            let normal = Vec3::new(vertices[base + 3], vertices[base + 4], vertices[base + 5]);
            lights[slot] = normal.dot(light_direction).max(0.0);
            colors[slot] = Vec3::new(vertices[base + 6], vertices[base + 7], vertices[base + 8]);
        }
        if !valid {
            continue;
        }

        rasterize_triangle(
            &mut pixels,
            &mut depth,
            width,
            height,
            RasterTriangle {
                points: screen,
                point_depth: ndc_depth,
                colors,
                lights,
            },
        );
    }
    let image = egui::ColorImage::new([width, height], pixels);
    let render_texture = texture.get_or_insert_with(|| {
        ui.ctx().load_texture(
            "simple-sculpt3d-viewport",
            image.clone(),
            egui::TextureOptions::LINEAR,
        )
    });
    render_texture.set(image, egui::TextureOptions::LINEAR);
    ui.painter().image(
        render_texture.id(),
        rect,
        Rect::from_min_max(Pos2::ZERO, Pos2::new(1.0, 1.0)),
        Color32::WHITE,
    );
}

struct RasterTriangle {
    points: [Pos2; 3],
    point_depth: [f32; 3],
    colors: [Vec3; 3],
    lights: [f32; 3],
}

fn rasterize_triangle(
    pixels: &mut [Color32],
    depth: &mut [f32],
    width: usize,
    height: usize,
    triangle: RasterTriangle,
) {
    let RasterTriangle {
        points,
        point_depth,
        colors,
        lights,
    } = triangle;
    let min_x = points
        .iter()
        .map(|p| p.x.floor() as i32)
        .min()
        .unwrap_or(0)
        .clamp(0, width as i32 - 1);
    let max_x = points
        .iter()
        .map(|p| p.x.ceil() as i32)
        .max()
        .unwrap_or(0)
        .clamp(0, width as i32 - 1);
    let min_y = points
        .iter()
        .map(|p| p.y.floor() as i32)
        .min()
        .unwrap_or(0)
        .clamp(0, height as i32 - 1);
    let max_y = points
        .iter()
        .map(|p| p.y.ceil() as i32)
        .max()
        .unwrap_or(0)
        .clamp(0, height as i32 - 1);
    let denominator = (points[1].y - points[2].y) * (points[0].x - points[2].x)
        + (points[2].x - points[1].x) * (points[0].y - points[2].y);
    if denominator.abs() < f32::EPSILON {
        return;
    }
    for y in min_y..=max_y {
        for x in min_x..=max_x {
            let px = x as f32 + 0.5;
            let py = y as f32 + 0.5;
            let a = ((points[1].y - points[2].y) * (px - points[2].x)
                + (points[2].x - points[1].x) * (py - points[2].y))
                / denominator;
            let b = ((points[2].y - points[0].y) * (px - points[2].x)
                + (points[0].x - points[2].x) * (py - points[2].y))
                / denominator;
            let c = 1.0 - a - b;
            if a < 0.0 || b < 0.0 || c < 0.0 {
                continue;
            }
            let index = y as usize * width + x as usize;
            let z = a * point_depth[0] + b * point_depth[1] + c * point_depth[2];
            if z >= depth[index] {
                continue;
            }
            depth[index] = z;
            let color = colors[0] * a + colors[1] * b + colors[2] * c;
            let shade = 0.35 + (lights[0] * a + lights[1] * b + lights[2] * c) * 0.65;
            pixels[index] = Color32::from_rgb(
                (color.x * shade * 255.0).clamp(0.0, 255.0) as u8,
                (color.y * shade * 255.0).clamp(0.0, 255.0) as u8,
                (color.z * shade * 255.0).clamp(0.0, 255.0) as u8,
            );
        }
    }
}

#[cfg(target_arch = "wasm32")]
fn download_bytes(name: &str, bytes: &[u8]) -> Result<(), String> {
    use wasm_bindgen::JsCast as _;
    let window = web_sys::window().ok_or_else(|| "Browser window is unavailable.".to_string())?;
    let document = window
        .document()
        .ok_or_else(|| "Browser document is unavailable.".to_string())?;
    let array = js_sys::Uint8Array::from(bytes);
    let parts = js_sys::Array::new();
    parts.push(&array);
    let options = web_sys::BlobPropertyBag::new();
    options.set_type("application/octet-stream");
    let blob = web_sys::Blob::new_with_u8_array_sequence_and_options(&parts, &options)
        .map_err(|_| "Could not prepare the download.".to_string())?;
    let url = web_sys::Url::create_object_url_with_blob(&blob)
        .map_err(|_| "Could not create the download URL.".to_string())?;
    let anchor = document
        .create_element("a")
        .map_err(|_| "Could not create a download link.".to_string())?
        .dyn_into::<web_sys::HtmlAnchorElement>()
        .map_err(|_| "Could not prepare the download link.".to_string())?;
    anchor.set_href(&url);
    anchor.set_download(name);
    anchor.click();
    let _ = web_sys::Url::revoke_object_url(&url);
    Ok(())
}

#[cfg(target_arch = "wasm32")]
fn open_file_picker() -> Result<(), String> {
    let document = web_sys::window()
        .and_then(|window| window.document())
        .ok_or_else(|| "Browser document is unavailable.".to_string())?;
    let input = document
        .get_element_by_id("simple-sculpt3d-file-picker")
        .ok_or_else(|| "File picker is unavailable.".to_string())?
        .dyn_into::<web_sys::HtmlInputElement>()
        .map_err(|_| "File picker is unavailable.".to_string())?;
    input.set_value("");
    input.click();
    Ok(())
}

#[cfg(not(target_arch = "wasm32"))]
fn open_file_picker() -> Result<(), String> {
    Err("Open is available in the browser build.".to_string())
}

#[cfg(not(target_arch = "wasm32"))]
fn download_bytes(_name: &str, _bytes: &[u8]) -> Result<(), String> {
    Err("File downloads are available in the browser build.".to_string())
}

#[cfg(target_arch = "wasm32")]
fn main() {
    wasm_bindgen_futures::spawn_local(async {
        let Some(window) = web_sys::window() else {
            return;
        };
        let Some(document) = window.document() else {
            return;
        };
        let Some(element) = document.get_element_by_id("simple-sculpt3d-canvas") else {
            return;
        };
        let Ok(canvas) = element.dyn_into::<web_sys::HtmlCanvasElement>() else {
            return;
        };
        let Some(input) = document.get_element_by_id("simple-sculpt3d-file-picker") else {
            return;
        };
        let Ok(input) = input.dyn_into::<web_sys::HtmlInputElement>() else {
            return;
        };
        let pending_files = Rc::new(RefCell::new(Vec::new()));
        let change_pending = Rc::clone(&pending_files);
        let repaint_context = Rc::new(RefCell::new(None::<egui::Context>));
        let change_repaint_context = Rc::clone(&repaint_context);
        let change = wasm_bindgen::closure::Closure::<dyn FnMut(web_sys::Event)>::new(
            move |event: web_sys::Event| {
                let Some(input) = event
                    .target()
                    .and_then(|target| target.dyn_into::<web_sys::HtmlInputElement>().ok())
                else {
                    return;
                };
                let Some(file) = input.files().and_then(|files| files.get(0)) else {
                    return;
                };
                let name = file.name();
                let pending = Rc::clone(&change_pending);
                let repaint_context = Rc::clone(&change_repaint_context);
                if file.size() > MAX_IMPORT_BYTES as f64 {
                    pending.borrow_mut().push((
                        name,
                        Err("Mesh file is larger than the 32 MiB POC limit.".to_string()),
                    ));
                    if let Some(context) = repaint_context.borrow().as_ref() {
                        context.request_repaint();
                    }
                    return;
                }
                wasm_bindgen_futures::spawn_local(async move {
                    let result = wasm_bindgen_futures::JsFuture::from(file.array_buffer())
                        .await
                        .map(|buffer| js_sys::Uint8Array::new(&buffer).to_vec())
                        .map_err(|_| "Could not read the selected file.".to_string());
                    pending.borrow_mut().push((name, result));
                    if let Some(context) = repaint_context.borrow().as_ref() {
                        context.request_repaint();
                    }
                });
            },
        );
        let _ = input.add_event_listener_with_callback("change", change.as_ref().unchecked_ref());
        change.forget();
        let runner = eframe::WebRunner::new();
        if runner
            .start(
                canvas,
                eframe::WebOptions::default(),
                Box::new(move |creation_context| {
                    *repaint_context.borrow_mut() = Some(creation_context.egui_ctx.clone());
                    let mut app = SculptApp::default();
                    app.pending_files = Rc::clone(&pending_files);
                    Ok(Box::new(app))
                }),
            )
            .await
            .is_err()
        {
            if let Some(status) = document.get_element_by_id("simple-sculpt3d-status") {
                status.set_text_content(Some(
                    "WebAssembly could not start. Try a recent browser with WebGL2.",
                ));
            }
        }
    });
}

#[cfg(not(target_arch = "wasm32"))]
fn main() {
    let options = eframe::NativeOptions::default();
    let _ = eframe::run_native(
        "SimpleSculpt3D",
        options,
        Box::new(|_| Ok(Box::new(SculptApp::default()))),
    );
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn oxybrush_project_round_trip_preserves_mesh_vertices() {
        let mut session = SculptSession::new();
        let vertices = session.vertices();
        let bytes = session.save_project();
        let mut reopened = SculptSession::new();

        assert!(reopened.open_project(&bytes).is_ok());
        assert_eq!(reopened.vertices(), vertices);
    }

    #[test]
    fn invalid_project_keeps_the_current_mesh() {
        let mut session = SculptSession::new();
        let vertices = session.vertices();

        assert!(session.open_project(b"not an OxyBrush project").is_err());
        assert_eq!(session.vertices(), vertices);
    }

    #[test]
    fn oversized_project_and_obj_inputs_are_rejected_without_replacing_mesh() {
        let mut session = SculptSession::new();
        let vertices = session.vertices();
        let oversized = vec![0; (32 << 20) + 1];

        assert!(session.open_project(&oversized).is_err());
        assert!(session.import_obj("oversized.obj", &oversized).is_err());
        assert_eq!(session.vertices(), vertices);
    }

    #[test]
    fn obj_import_and_export_preserve_a_triangle() {
        let mut session = SculptSession::new();
        let obj = b"o Triangle\nv 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n";

        assert!(session.import_obj("triangle.obj", obj).is_ok());
        assert_eq!(session.triangles(), 1);
        let exported = session.export_obj();
        assert!(exported.is_ok());
        let exported = exported.unwrap_or_default();
        let text = String::from_utf8_lossy(&exported);
        assert!(text.contains("v "));
        assert!(text.contains("f "));
    }

    #[test]
    fn projected_paint_exports_ply_vertex_colors() {
        let mut session = SculptSession::new();
        let painted =
            session.paint_projected([300.0, 300.0], [600.0, 600.0], 100.0, [1.0, 0.0, 0.0], 1.0);
        assert!(matches!(painted, Ok(true)));

        let bytes = session.export_ply();
        assert!(bytes.is_ok());
        let bytes = bytes.unwrap_or_default();
        let header_end = bytes
            .windows(11)
            .position(|window| window == b"end_header\n");
        assert!(header_end.is_some());
        let Some(header_end) = header_end else { return };
        let header = String::from_utf8_lossy(&bytes[..header_end + 11]);
        assert!(header.contains("property uchar red"));
        assert!(header.contains("property uchar green"));
        assert!(header.contains("property uchar blue"));
    }

    #[test]
    fn paint_stroke_buffers_updates_until_one_project_commit() {
        let mut session = SculptSession::new();
        let before_project = session.save_project();
        let before_vertices = session.vertices();

        assert!(
            session
                .paint_projected([300.0, 300.0], [600.0, 600.0], 100.0, [1.0, 0.0, 0.0], 1.0)
                .expect("first paint sample succeeds")
        );
        let _ = session
            .paint_projected([305.0, 300.0], [600.0, 600.0], 100.0, [1.0, 0.0, 0.0], 1.0)
            .expect("following paint sample succeeds");

        assert!(session.has_pending_paint());
        assert_ne!(session.vertices(), before_vertices);
        session
            .commit_paint()
            .expect("paint commits once at stroke end");
        assert!(!session.has_pending_paint());
        assert_ne!(session.save_project(), before_project);
    }

    #[test]
    fn paint_miss_does_not_leave_a_pending_project() {
        let mut session = SculptSession::new();
        assert!(
            !session
                .paint_projected([0.0, 0.0], [600.0, 600.0], 48.0, [1.0, 0.0, 0.0], 1.0)
                .expect("paint miss is a valid input")
        );
        assert!(!session.has_pending_paint());
    }

    #[test]
    fn cancelled_paint_discards_the_uncommitted_working_project() {
        let mut session = SculptSession::new();
        let before = session.save_project();
        assert!(
            session
                .paint_projected([300.0, 300.0], [600.0, 600.0], 100.0, [1.0, 0.0, 0.0], 1.0)
                .expect("paint sample succeeds")
        );
        assert!(session.has_pending_paint());

        session.cancel_paint();

        assert!(!session.has_pending_paint());
        assert_eq!(session.save_project(), before);
    }

    #[test]
    fn cancelled_gesture_restores_sculpt_and_does_not_add_undo() {
        let mut app = SculptApp::default();
        let before = app.session.save_project();
        assert!(app.session.start_stroke(-0.1, 0.0, 1.0, 1.0, false));
        assert!(app.session.move_stroke(0.1, 0.1, 1.0, 1.0));
        app.pending_before = Some(before.clone());

        app.cancel_pending_edit();

        assert_eq!(app.session.save_project(), before);
        assert!(app.undo.is_empty());
        assert!(app.pending_before.is_none());
    }

    #[test]
    fn pointer_and_touch_cancellation_are_distinguished_from_release() {
        let gone = [egui::Event::PointerGone];
        let released = [
            egui::Event::PointerButton {
                pos: Pos2::ZERO,
                button: egui::PointerButton::Primary,
                pressed: false,
                modifiers: egui::Modifiers::default(),
            },
            egui::Event::PointerGone,
        ];
        let touch_cancel = [egui::Event::Touch {
            device_id: egui::TouchDeviceId(0),
            id: egui::TouchId(1),
            phase: egui::TouchPhase::Cancel,
            pos: Pos2::ZERO,
            force: None,
        }];

        assert!(gesture_was_cancelled(&gone));
        assert!(!gesture_was_cancelled(&released));
        assert!(gesture_was_cancelled(&touch_cancel));
    }

    #[test]
    fn oversized_imports_are_rejected_before_changing_any_state() {
        let mut app = SculptApp::default();
        let before = app.session.save_project();
        let oversized = vec![0; MAX_IMPORT_BYTES + 1];

        for name in ["mesh.oxb", "mesh.obj", "mesh.stl", "mesh.ply"] {
            app.import_drop(name.to_string(), &oversized);
            assert_eq!(app.session.save_project(), before);
            assert!(app.undo.is_empty());
            assert!(app.status.contains("32 MiB"));
        }
    }

    #[test]
    fn malformed_supported_imports_leave_the_document_unchanged() {
        let mut app = SculptApp::default();
        let before = app.session.save_project();

        for extension in ["oxb", "obj", "stl", "ply"] {
            for size in 0..=128 {
                let malformed = vec![size as u8; size];
                app.import_drop(format!("malformed.{extension}"), &malformed);
                assert_eq!(app.session.save_project(), before);
                assert!(app.undo.is_empty());
            }
        }
    }

    #[test]
    fn stl_and_ply_import_export_round_trip_triangle_meshes() {
        let mut session = SculptSession::new();
        session
            .import_obj(
                "triangle.obj",
                b"o Triangle\nv 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n",
            )
            .expect("triangle imports");
        let stl = session.export_stl().expect("STL exports");
        let ply = session.export_ply().expect("PLY exports");

        let mut from_stl = SculptSession::new();
        from_stl
            .import_stl("triangle.stl", &stl)
            .expect("STL imports");
        let mut from_ply = SculptSession::new();
        from_ply
            .import_ply("triangle.ply", &ply)
            .expect("PLY imports");

        assert_eq!(from_stl.triangles(), 1);
        assert_eq!(from_ply.triangles(), 1);
    }

    #[test]
    fn brush_control_state_is_applied_before_the_next_sculpt_stroke() {
        let configurations = [
            (Brush::Smooth, 0.14, 0.72, false),
            (Brush::Inflate, 0.03, 0.9, true),
            (Brush::Clay, 0.15, 0.23, false),
        ];

        for (brush, radius, strength, mirror_x) in configurations {
            let mut app = SculptApp {
                brush,
                brush_radius: radius,
                strength,
                mirror_x,
                ..SculptApp::default()
            };
            let context = egui::Context::default();
            let mut output = context.run_ui(egui::RawInput::default(), |ui| app.show_tools(ui));
            output.textures_delta.clear();

            let mut expected = SculptSession::new();
            expected.configure_brush(brush, radius, strength, mirror_x);
            apply_sample_stroke(&mut app.session);
            apply_sample_stroke(&mut expected);

            assert_eq!(
                mesh_signature(&app.session.vertices()),
                mesh_signature(&expected.vertices()),
                "brush settings did not reach the sculpt engine"
            );
        }
    }

    #[test]
    fn undo_history_evicts_old_snapshots_by_count_and_bytes() {
        let mut stack = Vec::new();
        assert!(push_snapshot_with_limits(&mut stack, vec![1; 3], 2, 7));
        assert!(push_snapshot_with_limits(&mut stack, vec![2; 3], 2, 7));
        assert!(push_snapshot_with_limits(&mut stack, vec![3; 3], 2, 7));

        assert_eq!(stack, vec![vec![2; 3], vec![3; 3]]);
        assert!(push_snapshot_with_limits(&mut stack, vec![4; 4], 2, 7));
        assert_eq!(stack, vec![vec![3; 3], vec![4; 4]]);
        assert!(!push_snapshot_with_limits(&mut stack, vec![5; 8], 2, 7));
        assert_eq!(stack, vec![vec![3; 3], vec![4; 4]]);
    }

    #[test]
    fn mesh_undo_and_redo_restore_the_edited_state() {
        let mut app = SculptApp::default();
        let before = app.session.save_project();
        let before_expected = before.clone();
        apply_sample_stroke(&mut app.session);
        let after = app.session.save_project();
        assert_ne!(after, before_expected);
        assert!(push_bounded_snapshot(&mut app.undo, before));

        app.undo_once();
        assert_eq!(app.session.save_project(), before_expected);
        app.redo_once();
        assert_eq!(app.session.save_project(), after);
    }

    #[test]
    fn software_depth_buffer_keeps_the_nearer_triangle_visible() {
        let points = [
            Pos2::new(0.0, 0.0),
            Pos2::new(4.0, 0.0),
            Pos2::new(0.0, 4.0),
        ];
        let mut pixels = vec![Color32::TRANSPARENT; 16];
        let mut depth = vec![f32::INFINITY; 16];
        rasterize_triangle(
            &mut pixels,
            &mut depth,
            4,
            4,
            RasterTriangle {
                points,
                point_depth: [0.5; 3],
                colors: [Vec3::X; 3],
                lights: [0.0; 3],
            },
        );
        rasterize_triangle(
            &mut pixels,
            &mut depth,
            4,
            4,
            RasterTriangle {
                points,
                point_depth: [-0.5; 3],
                colors: [Vec3::Y; 3],
                lights: [0.0; 3],
            },
        );

        assert!(pixels.iter().any(|color| color.g() > color.r()));
    }

    #[test]
    fn multitouch_translation_and_pinch_change_the_view() {
        let mut session = SculptSession::new();
        let before = session.view_projection(1.0);
        let rect = Rect::from_min_size(Pos2::ZERO, Vec2::splat(100.0));

        assert!(apply_multitouch(
            &mut session,
            rect,
            Pos2::new(50.0, 50.0),
            Vec2::new(12.0, -8.0),
            1.2,
        ));
        assert_ne!(session.view_projection(1.0), before);
        assert!(!apply_multitouch(
            &mut session,
            rect,
            Pos2::new(120.0, 120.0),
            Vec2::ZERO,
            1.0,
        ));
    }

    fn apply_sample_stroke(session: &mut SculptSession) {
        assert!(session.start_stroke(-0.1, 0.0, 1.6, 1.0, false));
        assert!(session.move_stroke(0.1, 0.1, 1.6, 1.0));
        assert!(session.end_stroke());
    }

    fn mesh_signature(vertices: &[f32]) -> [f32; 4] {
        let mut signature = [0.0; 4];
        for vertex in vertices.as_chunks::<10>().0 {
            signature[0] += vertex[0];
            signature[1] += vertex[1];
            signature[2] += vertex[2];
            signature[3] += vertex[0] * vertex[0] + vertex[1] * vertex[1] + vertex[2] * vertex[2];
        }
        signature
    }
}
