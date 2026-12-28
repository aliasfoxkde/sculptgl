# SimpleSculpt3D browser smoke — 2026-12-28

## Build

- Public preview: <https://aliasfoxkde.github.io/sculptgl/>
- GitHub Pages source commit: `2480c7b60316ebec6bb07245126c762c7cb1eed0` (published and verified live).
- Source code commit used for the page build: `bace4c0c347c4d72b260854dda5cb18e7c9efd67` (updated cancellation/input hardening build; original screenshots show the unchanged mesh layout and paint/import workflow). Latest source branch commit: `6417cbc706121a20c3e7a6eb17216704ab68020d` (documentation receipt).
- Renderer and import behavior were built with Trunk 0.22.2, Rust 1.99.1, and the pinned OxyBrush source revision `a361351c9cedbfcfe9e72c628f912004ac772717`.
- Chromium console: no errors; one Chromium notice says SRI is ignored for a preload resource.

## Live deployment follow-up

- GitHub Pages build API reports commit `2480c7b60316ebec6bb07245126c762c7cb1eed0` as `built`.
- Cache-busted live page returned HTTP 200 and referenced WASM `simple-sculpt3d-3ec348bfd4c30391_bg.wasm`; that binary also returned HTTP 200.
- Playwright loaded the deployed app at 390×844, reported title `SimpleSculpt3D`, and measured the canvas at 390×844. No console errors occurred. Chromium logged one SRI-preload notice and three WebGL driver `ReadPixels` performance warnings; these are retained here as observed output.
- [Live deployment screenshot at 390×844](simple-sculpt3d-live-deployment-390x844.png).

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
