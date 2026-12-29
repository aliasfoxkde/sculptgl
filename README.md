# SimpleSculpt3D

SimpleSculpt3D is the Rust and WebAssembly successor experiment for SculptGL. It keeps the first sculpting workflow small: shape a starter sphere, paint vertex colors, and share the mesh with OxyBrush.

**Browser preview:** [SimpleSculpt3D on GitHub Pages](https://aliasfoxkde.github.io/sculptgl/)

## Use it

- Drag on the mesh in **Sculpt** mode to shape it. Pick Draw, Clay, Inflate, or Smooth and tune size and strength.
- Choose **Paint** and drag to paint vertex color. Choose **Orbit / move view** and drag to turn the view. Scroll to zoom.
- On touch screens, one finger uses the selected tool; pinch zooms and two-finger drag orbits the view.
- Open or drop an OxyBrush `.oxb` project, OBJ mesh, STL mesh, or PLY mesh.
- Save the native OxyBrush `.oxb` project, or export OBJ, colored PLY, or STL.

The browser build runs locally and does not upload meshes. The editor is a proof of concept: it currently focuses on a single active piece and a short tool list. It does not claim parity with the full SculptGL feature set, FireCraft's 2D feature set, or every OxyBrush import/export option. glTF/GLB, FBX, ZBrush, and 3MF interchange are follow-up work; OxyBrush project files remain the recommended round-trip format for this slice.

## FireCraft extension

The bundled FireCraft extension is named **SimpleSculpt3D** and stays disabled until enabled in Extensions. It opens this companion in a new browser tab. Mesh files must be saved in the companion and opened in the other app explicitly; there is no direct app-to-app transfer, and 3D objects are not FireCraft canvas objects.

## Build locally

Install Rust 1.99.1 and the `wasm32-unknown-unknown` target. Install Trunk, then run:

```sh
cd rust-app
trunk serve
```

Build the GitHub Pages site with:

```sh
cd rust-app
trunk build --release --dist ../public --public-url /sculptgl/
```

The SculptSession uses OxyBrush's Rust project and mesh crates pinned to upstream commit [`a361351c9cedbfcfe9e72c628f912004ac772717`](https://github.com/crisprintsstuff/OxyBrush/commit/a361351c9cedbfcfe9e72c628f912004ac772717). OxyBrush is dual-licensed under MIT or Apache-2.0; see [OxyBrush licensing](https://github.com/crisprintsstuff/OxyBrush#license) for its code and asset terms.

The `.oxb` path has been checked in both directions with the official [OxyBrush 6.0.0 web package](https://github.com/crisprintsstuff/OxyBrush/releases/tag/v6.0.0), and that package also exported OBJ successfully. See the [reproducible interoperability harness](tools/oxybrush6/README.md) and its scope limits.

See the [gap audit and ordered delivery roadmap](docs/SIMPLE-SCULPT3D-GAP-AUDIT-2026-12-27.md) for current evidence, limitations, and acceptance gates.

## License

The original SculptGL repository code remains under the repository's MIT license. SimpleSculpt3D code in this repository is also MIT-licensed, with OxyBrush dependencies retaining their upstream licenses.
