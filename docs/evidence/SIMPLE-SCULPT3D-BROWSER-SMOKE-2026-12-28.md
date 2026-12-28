# SimpleSculpt3D browser smoke — 2026-12-28

## Build

- Public preview: <https://aliasfoxkde.github.io/sculptgl/>
- GitHub Pages source commit: `5d02651f93fe41ac6985d4bc6964e895d64eeca3`
- Source branch commit: `9ec17db928d572d79dab69b923d5005701a1d0b7`
- Renderer and import behavior were built with Trunk 0.22.2, Rust 1.99.1, and the pinned OxyBrush source revision `a361351c9cedbfcfe9e72c628f912004ac772717`.
- Chromium console: no errors; one Chromium notice says SRI is ignored for a preload resource.

## Checks

- Default starter mesh rendered at 1440×900 and 390×844.
- At 390×844, the top file and history actions, canvas, and bottom tool controls remained visible.
- Opened the in-browser file chooser and selected `simple-sculpt3d-browser-test.obj`, containing one triangle. The starter sphere was replaced; the status showed the opened filename and one triangle.
- Pinch/orbit state change and viewport z-buffer unit tests pass; the full 11-test app suite passed on the same source tree.
- Selecting the OBJ in Chromium updated the viewport and status within 1.2 seconds without requiring another user action.

The mobile-sized screenshot is Chromium viewport emulation on a desktop host. It does not certify a physical phone/tablet, touch gestures, pointer pressure, camera orbit/zoom, or sculpt/paint interaction. The fixture OBJ is intentionally simple and does not establish broad format conformance.

## Screenshots

![Default mesh at 390×844](simple-sculpt3d-mobile-390x844-default.png)

![OBJ import at 390×844](simple-sculpt3d-mobile-390x844-obj-import.png)

![Default mesh at 1440×900](simple-sculpt3d-desktop-1440x900-default.png)
