use simple_sculpt3d_core::SculptSession;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut session = SculptSession::new();
    let bytes = session.save_project();
    std::fs::write("/tmp/simple-sculpt3d-interop.oxb", bytes)?;
    Ok(())
}
