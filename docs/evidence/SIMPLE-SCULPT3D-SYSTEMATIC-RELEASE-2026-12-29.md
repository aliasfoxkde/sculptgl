# SimpleSculpt3D systematic release receipt — 2026-12-29

## Exact build

- SculptGL source code SHA: `540f6d7c25733c634a36f4298887a1353dd080c0` (Rust app plus interop verifier; release application behavior is unchanged by the lint cleanup).
- Pages artifact commit: `6b8e9549a6a63745626b00ceab791b97b8917b0c`.
- Toolchain: Rust 1.99.1 and Trunk 0.22.2.
- Build command: `trunk build --release --dist /tmp/sculptgl-systematic-pages-2026-12-29 --public-url /sculptgl/`.
- Generated WASM: 5,353,324 bytes.

## Browser checks

The release output was served at `/sculptgl/`, matching the GitHub Pages project path. Chromium 154.0.8037.92 with Playwright loaded the editor at 390×844 and 1440×900. Both viewports showed the expected viewport-sized canvas, with no JavaScript page errors or failed resource requests.

- [390×844 mobile browser capture](simple-sculpt3d-systematic-mobile-390x844.png)
- [1440×900 desktop browser capture](simple-sculpt3d-systematic-desktop-1440x900.png)
- [390×844 live Pages capture](simple-sculpt3d-systematic-live-390x844.png)

The mobile viewport is desktop Chromium emulation with touch enabled; it is not physical-device certification. This smoke pass does not cover sculpt, paint, touch gestures, export/download, accessibility, or performance budgets. Those limits remain in the gap audit.

## Deployment

GitHub Actions [Pages run `52462291527`](https://github.com/aliasfoxkde/sculptgl/actions/runs/52462291527) succeeded for artifact commit `6b8e9549a6a63745626b00ceab791b97b8917b0c`. Cache-busted live requests returned HTTP 200 for the index (1,846 bytes), JS (90,315 bytes), and WASM (5,353,324 bytes). The live mobile Chromium pass at 390×844 reported title `SimpleSculpt3D`, a 390×844 canvas, no page errors, and no failed resource requests.
