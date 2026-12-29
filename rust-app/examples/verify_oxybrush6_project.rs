use simple_sculpt3d_core::SculptSession;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let path = std::env::args()
        .nth(1)
        .ok_or_else(|| std::io::Error::other("pass the OxyBrush 6 .oxb file path"))?;
    let bytes = std::fs::read(path)?;
    let mut session = SculptSession::new();
    session
        .open_project(&bytes)
        .map_err(std::io::Error::other)?;
    let triangles = session.triangles();
    if triangles == 0 {
        return Err(std::io::Error::other("OxyBrush 6 project has no triangles").into());
    }
    println!("opened {} bytes and {triangles} triangles", bytes.len());
    Ok(())
}
