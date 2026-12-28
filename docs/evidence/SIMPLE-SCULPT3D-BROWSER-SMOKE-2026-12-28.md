# SimpleSculpt3D browser smoke — 2026-12-28

## Build

- Public preview: <https://aliasfoxkde.github.io/sculptgl/>
- GitHub Pages source commit: `dd22fbce2199955ad6d637f2f131c71cf807f86e`
- Source branch commit: `bace4c0c347c4d72b260854dda5cb18e7c9efd67` (updated cancellation/input hardening build; original screenshots still show the unchanged mesh layout and paint/import workflow).
- Renderer and import behavior were built with Trunk 0.22.2, Rust 1.99.1, and the pinned OxyBrush source revision `a361351c9cedbfcfe9e72c628f912004ac772717`.
- Chromium console: no errors; one Chromium notice says SRI is ignored for a preload resource.

## Checks

- Default starter mesh rendered at 1440×900 and 390×844.
- At 390×844, the top file and history actions, canvas, and bottom tool controls remained visible.
- Opened the in-browser file chooser and selected `simple-sculpt3d-browser-test.obj`, containing one triangle. The starter sphere was replaced; the status showed the opened filename and one triangle.
- Pinch/orbit state change, buffered paint commit/miss/cancel, malformed imports, oversized import rejection, and viewport z-buffer tests pass; the full 18-test app suite and release WASM build passed on the source commit above.
- Selecting the OBJ in Chromium updated the viewport and status within 1.2 seconds without requiring another user action.
- At 390×844, used Paint and dragged over the starter sphere. A red stroke appeared and the status reported “Mesh edit recorded.” Undo restored the original sphere and reported “Undid the last mesh edit.”

The mobile-sized screenshot is Chromium viewport emulation on a desktop host. It does not certify a physical phone/tablet, touch gestures, pointer pressure, camera orbit/zoom, or sculpt/paint interaction. The fixture OBJ is intentionally simple and does not establish broad format conformance.

## Screenshots

![Default mesh at 390×844](simple-sculpt3d-mobile-390x844-default.png)

![OBJ import at 390×844](simple-sculpt3d-mobile-390x844-obj-import.png)

![Default mesh at 1440×900](simple-sculpt3d-desktop-1440x900-default.png)

![Paint stroke at 390×844](simple-sculpt3d-mobile-390x844-painted.png)

![Undo restored the mesh at 390×844](simple-sculpt3d-mobile-390x844-undo.png)
