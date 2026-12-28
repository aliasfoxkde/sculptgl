//! Sculpt session used by the standalone Rust SculptGL web app.
//!
//! OxyBrush owns mesh operations and native project interchange. The host owns document
//! persistence, UI state, and undo snapshots. FireCraft currently launches the web app and does
//! not link this crate.

use glam::{Mat4, Vec3, Vec4};
use oxy_doc::{Piece, SceneData, format};
use oxy_mesh::Mesh;
use oxy_web::BrowserSculpt;

const MAX_PROJECT_BYTES: usize = 32 << 20;
const MAX_DECODED_BYTES: u64 = 96 << 20;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Brush {
    Draw,
    Clay,
    Inflate,
    Smooth,
}

impl Brush {
    fn engine_name(self) -> &'static str {
        match self {
            Self::Draw => "Draw",
            Self::Clay => "Clay",
            Self::Inflate => "Inflate",
            Self::Smooth => "Smooth",
        }
    }
}

/// Stateful OxyBrush-backed project. Hosts serialize `save_project()` in their canonical owner.
pub struct SculptSession {
    engine: BrowserSculpt,
    project: Vec<u8>,
    paint_working: Option<SceneData>,
    paint_normals: Option<Vec<Vec3>>,
    brush: Brush,
    radius: f32,
    strength: f32,
    mirror_x: bool,
    orbit: Vec2Orbit,
    zoom: f32,
}

#[derive(Clone, Copy, Debug, Default)]
struct Vec2Orbit {
    yaw: f32,
    pitch: f32,
}

impl SculptSession {
    pub fn new() -> Self {
        let mut engine = BrowserSculpt::new();
        let project = engine.save_project();
        Self {
            engine,
            project,
            paint_working: None,
            paint_normals: None,
            brush: Brush::Draw,
            radius: 0.075,
            strength: 0.4,
            mirror_x: true,
            orbit: Vec2Orbit::default(),
            zoom: 0.0,
        }
    }

    pub fn open_project(&mut self, bytes: &[u8]) -> Result<(), String> {
        if bytes.len() > MAX_PROJECT_BYTES {
            return Err("OxyBrush project is larger than the 32 MiB POC limit.".to_string());
        }
        self.engine.open_project(bytes.to_vec())?;
        self.project = bytes.to_vec();
        self.paint_working = None;
        self.paint_normals = None;
        self.orbit = Vec2Orbit::default();
        self.zoom = 0.0;
        self.configure_brush(self.brush, self.radius, self.strength, self.mirror_x);
        Ok(())
    }

    pub fn import_obj(&mut self, name: &str, bytes: &[u8]) -> Result<(), String> {
        self.engine.import_obj(name, bytes)?;
        self.project = self.engine.save_project();
        self.paint_working = None;
        self.paint_normals = None;
        self.orbit = Vec2Orbit::default();
        self.zoom = 0.0;
        self.configure_brush(self.brush, self.radius, self.strength, self.mirror_x);
        Ok(())
    }

    pub fn save_project(&mut self) -> Vec<u8> {
        if self.commit_paint().is_err() {
            if let Some(project) = &self.paint_working {
                return format::encode(project);
            }
        }
        self.project = self.engine.save_project();
        self.project.clone()
    }

    pub fn export_obj(&mut self) -> Result<Vec<u8>, String> {
        self.commit_paint()?;
        self.engine.export_obj()
    }

    pub fn export_ply(&self) -> Result<Vec<u8>, String> {
        let data = match &self.paint_working {
            Some(project) => project.clone(),
            None => format::decode_with_budget(&self.project, MAX_DECODED_BYTES)
                .map_err(|error| error.to_string())?,
        };
        let piece = data
            .pieces
            .get(self.engine.selected())
            .ok_or_else(|| "No active mesh is available.".to_string())?;
        let mesh = Mesh::from_data(piece.mesh.clone());
        let mut bytes = Vec::new();
        oxy_io::write_ply(&mesh, &mut bytes).map_err(|error| error.to_string())?;
        Ok(bytes)
    }

    pub fn export_stl(&self) -> Result<Vec<u8>, String> {
        let data = format::decode_with_budget(&self.project, MAX_DECODED_BYTES)
            .map_err(|error| error.to_string())?;
        let piece = data
            .pieces
            .get(self.engine.selected())
            .ok_or_else(|| "No active mesh is available.".to_string())?;
        let mesh = Mesh::from_data(piece.mesh.clone());
        let mut bytes = Vec::new();
        oxy_io::write_stl(&mesh, &mut bytes).map_err(|error| error.to_string())?;
        Ok(bytes)
    }

    pub fn import_stl(&mut self, name: &str, bytes: &[u8]) -> Result<(), String> {
        if bytes.len() > MAX_PROJECT_BYTES {
            return Err("STL file is larger than the 32 MiB POC limit.".to_string());
        }
        self.import_mesh(name, oxy_io::import_stl(bytes).map_err(|error| error.to_string())?)
    }

    pub fn import_ply(&mut self, name: &str, bytes: &[u8]) -> Result<(), String> {
        if bytes.len() > MAX_PROJECT_BYTES {
            return Err("PLY file is larger than the 32 MiB POC limit.".to_string());
        }
        self.import_mesh(name, oxy_io::import_ply(bytes).map_err(|error| error.to_string())?)
    }

    fn import_mesh(&mut self, name: &str, mesh: Mesh) -> Result<(), String> {
        if mesh.triangle_count() > 250_000 || mesh.vertex_count() > 300_000 {
            return Err("Mesh exceeds the 250,000 triangle or 300,000 vertex limit.".to_string());
        }
        let scene = SceneData {
            pieces: vec![Piece::new(name, mesh).to_data()],
            ..SceneData::default()
        };
        let bytes = format::encode(&scene);
        if bytes.len() > MAX_PROJECT_BYTES {
            return Err("Imported mesh exceeds the 32 MiB project limit.".to_string());
        }
        self.engine.open_project(bytes.clone())?;
        self.project = bytes;
        self.paint_working = None;
        self.paint_normals = None;
        self.orbit = Vec2Orbit::default();
        self.zoom = 0.0;
        self.configure_brush(self.brush, self.radius, self.strength, self.mirror_x);
        Ok(())
    }

    pub fn configure_brush(&mut self, brush: Brush, radius: f32, strength: f32, mirror_x: bool) {
        self.brush = brush;
        self.radius = radius.clamp(0.002, 0.45);
        self.strength = strength.clamp(0.0, 1.0);
        self.mirror_x = mirror_x;
        self.engine
            .configure_brush(brush.engine_name(), self.radius, self.strength, mirror_x);
    }

    pub fn start_stroke(
        &mut self,
        x: f32,
        y: f32,
        aspect: f32,
        pressure: f32,
        invert: bool,
    ) -> bool {
        self.engine.start_stroke(x, y, aspect, pressure, invert)
    }

    pub fn move_stroke(&mut self, x: f32, y: f32, aspect: f32, pressure: f32) -> bool {
        self.engine.move_stroke(x, y, aspect, pressure)
    }

    pub fn end_stroke(&mut self) -> bool {
        let changed = self.engine.end_stroke();
        if changed {
            self.project = self.engine.save_project();
        }
        changed
    }

    pub fn cancel_stroke(&mut self) {
        self.engine.cancel_stroke();
    }

    pub fn orbit(&mut self, dx: f32, dy: f32) {
        self.engine.orbit(dx, dy);
        self.orbit.yaw += dx;
        self.orbit.pitch += dy;
    }

    pub fn zoom(&mut self, amount: f32) {
        self.engine.zoom(amount);
        self.zoom += amount;
    }

    pub fn selected(&self) -> usize {
        self.engine.selected()
    }

    pub fn triangles(&self) -> usize {
        self.engine.triangles()
    }

    pub fn vertices(&self) -> Vec<f32> {
        let mut vertices = self.engine.vertices(self.engine.selected());
        if let Some(piece) = self
            .paint_working
            .as_ref()
            .and_then(|project| project.pieces.get(self.engine.selected()))
        {
            for (index, color) in piece.mesh.color.iter().enumerate() {
                let base = index * 10;
                if base + 8 >= vertices.len() {
                    break;
                }
                vertices[base + 6] = color.x;
                vertices[base + 7] = color.y;
                vertices[base + 8] = color.z;
            }
        }
        vertices
    }

    pub fn indices(&self) -> Vec<u32> {
        self.engine.indices(self.engine.selected())
    }

    pub fn view_projection(&self, aspect: f32) -> [f32; 16] {
        let values = self.engine.view_projection(aspect);
        let mut result = [0.0; 16];
        if values.len() == 16 {
            result.copy_from_slice(&values);
        }
        result
    }

    pub fn camera_position(&self) -> [f32; 3] {
        let values = self.engine.camera_position();
        if values.len() == 3 {
            [values[0], values[1], values[2]]
        } else {
            [0.0, 0.0, 3.0]
        }
    }

    pub fn paint_projected(
        &mut self,
        pointer: [f32; 2],
        viewport: [f32; 2],
        radius_pixels: f32,
        color: [f32; 3],
        strength: f32,
    ) -> Result<bool, String> {
        if !viewport
            .iter()
            .all(|value| value.is_finite() && *value > 0.0)
            || !pointer.iter().all(|value| value.is_finite())
            || !radius_pixels.is_finite()
        {
            return Err("Paint input is outside the supported range.".to_string());
        }
        let active = self.engine.selected();
        let matrix = Mat4::from_cols_array(&self.view_projection(viewport[0] / viewport[1]));
        let eye_data = self.engine.camera_position();
        if eye_data.len() < 3 {
            return Err("The sculpting camera is unavailable.".to_string());
        }
        let eye = Vec3::new(eye_data[0], eye_data[1], eye_data[2]);
        let had_working_paint = self.paint_working.is_some();
        if self.paint_working.is_none() {
            let project = format::decode_with_budget(&self.project, MAX_DECODED_BYTES)
                .map_err(|error| error.to_string())?;
            let piece = project
                .pieces
                .get(active)
                .ok_or_else(|| "No active mesh is available.".to_string())?;
            self.paint_normals = Some(Mesh::from_data(piece.mesh.clone()).normals);
            self.paint_working = Some(project);
        }
        let changed = {
            let Some(project) = self.paint_working.as_mut() else {
                return Err("Paint state is unavailable.".to_string());
            };
            let piece = project
                .pieces
                .get_mut(active)
                .ok_or_else(|| "No active mesh is available.".to_string())?;
            let radius_sq = radius_pixels.max(1.0).powi(2);
            if piece.mesh.color.len() != piece.mesh.positions.len() {
                piece
                    .mesh
                    .color
                    .resize(piece.mesh.positions.len(), oxy_mesh::WHITE);
            }
            let normals = self.paint_normals.as_ref();
            let mut changed = false;
            for (index, position) in piece.mesh.positions.iter().enumerate() {
                let clip = matrix * position.extend(1.0);
                if clip.w <= 0.0 || !clip.is_finite() {
                    continue;
                }
                let ndc = clip.truncate() / clip.w;
                let x = (ndc.x + 1.0) * 0.5 * viewport[0];
                let y = (1.0 - ndc.y) * 0.5 * viewport[1];
                let distance_sq = (x - pointer[0]).powi(2) + (y - pointer[1]).powi(2);
                if distance_sq >= radius_sq {
                    continue;
                }
                let normal = normals
                    .and_then(|values| values.get(index))
                    .copied()
                    .unwrap_or(Vec3::Y);
                if normal.dot(eye - *position) <= 0.0 {
                    continue;
                }
                let falloff = 1.0 - distance_sq.sqrt() / radius_pixels.max(1.0);
                let amount = (strength.clamp(0.0, 1.0) * falloff * falloff).clamp(0.0, 1.0);
                let target = Vec3::new(color[0], color[1], color[2]).clamp(Vec3::ZERO, Vec3::ONE);
                piece.mesh.color[index] = piece.mesh.color[index].lerp(target, amount);
                changed |= amount > 0.0;
            }
            changed
        };
        if !had_working_paint && !changed {
            self.paint_working = None;
            self.paint_normals = None;
        }
        Ok(changed)
    }

    pub fn commit_paint(&mut self) -> Result<(), String> {
        let Some(project) = self.paint_working.as_ref() else {
            return Ok(());
        };
        let next_project = format::encode(project);
        if next_project.len() > MAX_PROJECT_BYTES {
            return Err("Painted project exceeds the 32 MiB POC limit.".to_string());
        }
        let previous_project = std::mem::replace(&mut self.project, next_project);
        if let Err(error) = self.reopen_project_preserving_view() {
            self.project = previous_project;
            return Err(error);
        }
        self.paint_working = None;
        self.paint_normals = None;
        Ok(())
    }

    pub fn has_pending_paint(&self) -> bool {
        self.paint_working.is_some()
    }

    pub fn cancel_paint(&mut self) {
        self.paint_working = None;
        self.paint_normals = None;
    }

    fn reopen_project_preserving_view(&mut self) -> Result<(), String> {
        self.engine.open_project(self.project.clone())?;
        self.engine.orbit(self.orbit.yaw, self.orbit.pitch);
        if self.zoom != 0.0 {
            self.engine.zoom(self.zoom);
        }
        self.engine.configure_brush(
            self.brush.engine_name(),
            self.radius,
            self.strength,
            self.mirror_x,
        );
        Ok(())
    }
}

impl Default for SculptSession {
    fn default() -> Self {
        Self::new()
    }
}

/// Project one world point to normalized device coordinates for the host viewport.
pub fn project_point(matrix: [f32; 16], point: [f32; 3]) -> Option<[f32; 3]> {
    let clip = Mat4::from_cols_array(&matrix) * Vec4::new(point[0], point[1], point[2], 1.0);
    if clip.w <= 0.0 || !clip.is_finite() {
        return None;
    }
    let ndc = clip.truncate() / clip.w;
    ndc.is_finite().then_some(ndc.to_array())
}
