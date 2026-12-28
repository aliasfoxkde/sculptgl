#![cfg_attr(not(target_arch = "wasm32"), windows_subsystem = "windows")]

use eframe::egui::{self, Color32, Pos2, Rect, Sense, Shape, Stroke, Vec2};
use glam::Vec3;
use simple_sculpt3d_core::{Brush, SculptSession, project_point};
#[cfg(target_arch = "wasm32")]
use std::{cell::RefCell, rc::Rc};
#[cfg(target_arch = "wasm32")]
use wasm_bindgen::JsCast as _;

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
    }

    fn sync_brush(&mut self) {
        self.session
            .configure_brush(self.brush, self.brush_radius, self.strength, self.mirror_x);
    }

    fn undo_once(&mut self) {
        if let Some(bytes) = self.undo.pop() {
            self.redo.push(self.session.save_project());
            match self.session.open_project(&bytes) {
                Ok(()) => self.status = "Undid the last mesh edit".to_string(),
                Err(error) => self.status = error,
            }
            self.sync_brush();
        }
    }

    fn redo_once(&mut self) {
        if let Some(bytes) = self.redo.pop() {
            self.undo.push(self.session.save_project());
            match self.session.open_project(&bytes) {
                Ok(()) => self.status = "Redid the mesh edit".to_string(),
                Err(error) => self.status = error,
            }
            self.sync_brush();
        }
    }

    fn import_drop(&mut self, name: String, bytes: &[u8]) {
        let extension = name
            .rsplit('.')
            .next()
            .unwrap_or_default()
            .to_ascii_lowercase();
        let before = self.session.save_project();
        let result = match extension.as_str() {
            "oxb" => self.session.open_project(bytes),
            "obj" => self.session.import_obj(&name, bytes),
            _ => {
                self.status = "Open .oxb projects or import .obj meshes in this POC.".to_string();
                return;
            }
        };
        match result {
            Ok(()) => {
                self.undo.push(before);
                self.redo.clear();
                self.sync_brush();
                self.status = format!("Opened {name}");
            }
            Err(error) => self.status = error,
        }
    }

    fn download(&mut self, extension: &str) {
        let result = match extension {
            "oxb" => Ok(self.session.save_project()),
            "obj" => self.session.export_obj(),
            "ply" => self.session.export_ply(),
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
                paint_mesh(ui, rect, &self.session);
                if response.hovered() && self.tool != Tool::Orbit {
                    if let Some(pointer) = response.hover_pos() {
                        ui.painter().circle_stroke(
                            pointer,
                            self.brush_radius * rect.width().min(rect.height()),
                            Stroke::new(1.0, Color32::from_white_alpha(180)),
                        );
                    }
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
        } else if response.dragged() {
            if let Some(pointer) = response.interact_pointer_pos() {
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
        }
        if response.drag_stopped() {
            if self.tool == Tool::Sculpt {
                self.session.end_stroke();
            }
            if let Some(before) = self.pending_before.take() {
                self.undo.push(before);
                self.redo.clear();
                self.status = "Mesh edit recorded".to_string();
            }
            self.last_orbit_delta = Vec2::ZERO;
        }
        let scroll = response.ctx.input(|input| input.smooth_scroll_delta.y);
        if response.hovered() && scroll != 0.0 {
            self.session.zoom(-scroll * 0.001);
        }
    }
}

fn ndc_x(rect: Rect, pointer: Pos2) -> f32 {
    ((pointer.x - rect.left()) / rect.width().max(1.0)) * 2.0 - 1.0
}

fn ndc_y(rect: Rect, pointer: Pos2) -> f32 {
    1.0 - ((pointer.y - rect.top()) / rect.height().max(1.0)) * 2.0
}

fn paint_mesh(ui: &egui::Ui, rect: Rect, session: &SculptSession) {
    let matrix = session.view_projection(rect.width() / rect.height().max(1.0));
    let vertices = session.vertices();
    let indices = session.indices();
    let mut triangles = Vec::with_capacity(indices.len() / 3);
    for tri in indices.chunks_exact(3) {
        let mut points = Vec::with_capacity(3);
        let mut z = 0.0;
        let mut light = 0.0;
        let mut color = Vec3::ZERO;
        for index in tri {
            let base = *index as usize * 10;
            if base + 9 >= vertices.len() {
                points.clear();
                break;
            }
            let Some(ndc) = project_point(
                matrix,
                [vertices[base], vertices[base + 1], vertices[base + 2]],
            ) else {
                points.clear();
                break;
            };
            points.push(Pos2::new(
                rect.left() + (ndc[0] + 1.0) * 0.5 * rect.width(),
                rect.top() + (1.0 - ndc[1]) * 0.5 * rect.height(),
            ));
            z += ndc[2];
            let normal = Vec3::new(vertices[base + 3], vertices[base + 4], vertices[base + 5]);
            light += normal.dot(Vec3::new(-0.25, 0.45, 1.0).normalize()).max(0.0);
            color += Vec3::new(vertices[base + 6], vertices[base + 7], vertices[base + 8]);
        }
        if points.len() == 3 {
            let base = color / 3.0;
            let shade = 0.35 + (light / 3.0) * 0.65;
            let fill = Color32::from_rgb(
                (base.x * shade * 255.0).clamp(0.0, 255.0) as u8,
                (base.y * shade * 255.0).clamp(0.0, 255.0) as u8,
                (base.z * shade * 255.0).clamp(0.0, 255.0) as u8,
            );
            triangles.push((z / 3.0, points, fill));
        }
    }
    triangles.sort_by(|a, b| b.0.total_cmp(&a.0));
    for (_, points, color) in triangles {
        ui.painter()
            .add(Shape::convex_polygon(points, color, Stroke::NONE));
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
        let runner = eframe::WebRunner::new();
        if runner
            .start(
                canvas,
                eframe::WebOptions::default(),
                Box::new(|_| Ok(Box::new(SculptApp::default()))),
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
