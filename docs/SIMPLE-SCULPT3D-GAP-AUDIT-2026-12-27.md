# SimpleSculpt3D gap audit and delivery roadmap — 2026-12-27

## Current baseline

This is a tested proof of concept, not a finished SculptGL rewrite or a FireCraft mesh editor. The standalone Rust app uses OxyBrush Rust crates pinned to `a361351c9cedbfcfe9e72c628f912004ac772717`. The UI offers one starter sphere, Draw/Clay/Inflate/Smooth sculpting, vertex color paint, orbit, zoom, bounded undo/redo snapshots, `.oxb` open/save, OBJ and STL import/export, and colored PLY import/export. A browser file picker now complements desktop drag/drop. The CPU viewport uses a per-pixel depth buffer. Paint samples update a working project in memory and commit once when the stroke ends.

The FireCraft change is a disabled-by-default launcher. It opens the companion in a browser tab; FireCraft does not depend on the sculpt core, exchange files directly, or store 3D meshes in its document. The public GitHub Pages artifact is reachable at `https://aliasfoxkde.github.io/sculptgl/`. Thirteen automated app tests pass, including buffered paint commit/miss behavior, depth ordering, and a pinch/orbit view-change test. A Playwright Chromium smoke pass covers the default mesh at desktop and 390×844 viewport sizes, browser OBJ import, paint stroke, and Undo. Physical touch hardware, pressure, accessibility, performance budgets, and full format acceptance remain open.

## Gap register

| Priority | Gap | Why it matters | Evidence to close |
| --- | --- | --- | --- |
| Resolved | Sculpt brush controls were not applied to the engine | `show_tools()` now synchronizes selected brush, radius, strength, and mirror settings before the next stroke. | `brush_control_state_is_applied_before_the_next_sculpt_stroke` passes. |
| Resolved | No public preview URL | The user approved public repository visibility and Pages enablement. | Pages reports the latest `gh-pages` deployment built; the URL returns the new browser app. |
| P0 | Physical touch and full gesture evidence are incomplete | A build-matched Chromium smoke pass shows the default sphere, a paint stroke, Undo, and browser OBJ import at a 390×844 viewport. The mobile viewport is emulated in desktop Chromium; this does not verify touch hardware, pressure, pinch, or two-finger orbit. | Repeat the interaction matrix on physical touch hardware and record successful sculpt, paint, orbit, zoom, and import/export results. |
| P0 | FireCraft is launcher-only | The extension does not use `simple-sculpt3d-core`; there is no 3D object, canonical document persistence, or shared undo authority. FireCraft currently has no native 3D mesh model, so the companion/manual-file boundary is the supported architecture for this POC. | Keep the boundary explicit; any future native integration needs a canonical FireCraft document/session/undo design first. |
| Resolved | Extension enablement persistence needed regression coverage | FireCraft snapshots already persist extension IDs. | `simple_sculpt3d_opt_in_preference_survives_workspace_restart` passes. |
| P1 | Format implementation is narrower than OxyBrush | The app exposes `.oxb`, OBJ, STL, and PLY only. OxyBrush's other formats, options, and parameters are not wired into this UI. The supplied web-WASM ZIP is not consumed directly; the app builds pinned Rust crates. | Exact support matrix; OxyBrush-generated fixtures and independent readers for every claimed format/option. |
| P1 | Paint remains vertex-only | Sparse topology gives coarse paint. The working project and normals now stay in memory for a stroke; the engine/project reopen happens once at commit. | Surface-space paint behavior, preserved selection/camera/tool state, and measured frame/brush latency on size tiers. |
| P1 | Renderer is a CPU software rasterizer | It now uses per-pixel depth for occlusion and bounds work to the viewport. The browser still needs mesh-corpus visual checks and frame-time budgets; large meshes may need a GPU path. | Depth-order unit test plus front/back/concave fixture screenshots and frame-time measurements at mesh-size tiers. |
| P1 | Mobile input and file workflow are incomplete | A browser `.oxb`/OBJ/STL/PLY picker is available alongside drag/drop. Pinch zoom and two-finger orbit are implemented; physical touch hardware, pressure, and touch-cancel behavior remain unverified. | Build-matched touch-device interaction matrix, pointer-cancel recovery, and mobile screenshots. |
| Resolved | Undo memory was unbounded | Undo and redo histories now cap at 32 entries and 32 MiB per history. | `undo_history_evicts_old_snapshots_by_count_and_bytes` and `mesh_undo_and_redo_restore_the_edited_state` pass. |
| P1 | Input limits need app-level contracts and tests | The pinned OxyBrush web engine enforces 32 MiB file, 96 MiB decoded-data, 250,000 triangle, and 300,000 point limits for `.oxb`/OBJ. The app does not surface these limits consistently, validate its export-size behavior, or test every path. | Assert and surface the upstream caps, bound generated exports/history, and test malformed and boundary-size inputs. |
| P2 | Native app is not a complete native workflow | Native builds compile, but open/export currently report that downloads are browser-only; there is no native file dialog or save path. | Either label the binary WASM-only or add native file open/save and verify platform behavior. |
| P2 | PWA polish is absent | The page has viewport metadata and full-window canvas, but no install manifest, icons, offline cache, or explicit recovery/update UX. | Decide whether installability/offline support is required; if yes, add manifest/service worker and test update behavior. |
| P2 | Accessibility and onboarding are unverified | Controls have no help/shortcut guide, and keyboard, screen-reader, contrast, focus, and reduced-motion behavior have no acceptance evidence. | Accessibility review plus keyboard and screen-reader interaction passes. |
| P2 | Accessibility, performance, and release evidence are incomplete | Thirteen deterministic app tests and a current Pages Chromium smoke pass are recorded. GitHub Actions remains unavailable under the account billing gate. | Record touch-hardware, accessibility, performance, fixture-conformance, and remote CI receipts. |

## Ordered work plan

## Pinned OxyBrush 6 format inventory

This inventory is from the pinned source revision and its README, not a claim about SimpleSculpt3D support.

| Format/capability | OxyBrush source at pinned revision | SimpleSculpt3D UI now |
| --- | --- | --- |
| `.oxb` project | Native open/save | Open/save implemented; round-trip test now covers a starter mesh. |
| OBJ | Import/export | Import/export implemented; a triangle test covers that route. |
| PLY | Import/export, including vertex color | Import/export implemented; painted-color and triangle round-trip tests cover the browser core paths. |
| STL | Import/export | Import/export implemented; triangle round-trip test covers the core path. |
| glTF/GLB | Import/export with none, quantized, and meshopt compression modes | Not exposed. |
| FBX | Import | Not exposed. |
| ZBrush `.ztl` / `.zpr` | Import | Not exposed. |
| 3MF | Export, with separate pieces in millimetres | Not exposed. |
| OxyBrush 6 web-WASM ZIP | Separately shipped browser package | Not loaded; this POC compiles the pinned Rust crates into its WASM app. |

The `.oxb`/OBJ inputs currently reach OxyBrush web-engine limits, but the app must make those limits visible and verify them. The format list above is a roadmap inventory only. Each future format must pass independent fixture and round-trip checks before the UI advertises it.

### Phase 0 — unblock a reviewable browser baseline

1. Rebuild and deploy the current source to the configured public Pages host.
2. Run the deployed app in desktop Chromium and a 390×844 viewport. Capture startup, default sphere, and picker import. Physical touch workflows remain open.
3. Confirm the `.oxb`/OBJ/PLY sample files open and exported artifacts reopen in OxyBrush. Record exact app, browser, OxyBrush, and fixture revisions.

**Gate:** the public preview is reachable and the small advertised workflow works in desktop Chromium. Touch hardware remains open.

### Phase 1 — define ownership and harden the core

1. Brush configuration disconnect fixed and covered by a passing regression test.
2. Decide whether SimpleSculpt3D remains a standalone companion with manual files or becomes native FireCraft content. Do not add a second document/undo authority.
3. If standalone, revise crate metadata to describe that scope and keep FireCraft integration as a safe launcher. If native, first specify the FireCraft document/session/undo boundary and a versioned mesh payload; then decide how the core crate is shared across repositories.
4. Thirteen tests cover brush configuration, project open/save, paint color export/buffering, OBJ, STL/PLY round trip, invalid/oversized inputs, undo/redo history caps, rasterizer depth ordering, and touch gesture camera updates.
5. Remaining unit coverage: projection, interrupted-stroke cancellation, malformed input matrix, and boundary limits.

**Gate:** deterministic state and undo tests pass, and a malformed/oversized input cannot leave a partial document or unbounded history.

### Phase 2 — make the sculpting and painting usable

1. Browser file picker/open now supports `.oxb`, `.obj`, `.stl`, and `.ply`; add clear new/reset actions and preserve drag/drop as an additional desktop path.
2. Pinch zoom and two-finger orbit are implemented. Verify both on touch devices and add pressure-aware input where supported.
3. Improve the paint algorithm beyond projected vertex dots; stroke working data now avoids re-decoding and reopening the complete project for each pointer event.
4. Add selection, safe framing, brush cursor feedback, cancel behavior, and clear dirty/save status.

**Gate:** touch and mouse tasks have matching success criteria, paint is smooth on the supported topology range, and interrupted gestures leave undo consistent.

### Phase 3 — establish render and performance limits

1. Validate clipping, occlusion, normals, winding, colored surfaces, and imported mesh framing against a small fixture corpus.
2. Measure startup, memory, export time, brush latency, and frame time at agreed triangle counts on desktop and mobile devices.
3. Replace or optimize the CPU triangle painter if it cannot meet those budgets; preserve WebAssembly portability.

**Gate:** documented performance thresholds pass and visual output is stable across supported browsers.

### Phase 4 — implement an honest OxyBrush compatibility matrix

1. Confirm the pinned-source inventory above against the supplied `OxyBrush-6.0.0-web-wasm.zip`; decide whether to reuse the package or continue compiling upstream Rust crates.
2. Implement STL, glTF/GLB, FBX, and ZBrush import; then PLY/STL/glTF/GLB/3MF export, including standard/quantized/meshopt glTF and 3MF millimetre units.
3. Preserve color, names, pieces, transforms, and supported mesh attributes with clear losses documented per format.
4. Test import/export using OxyBrush-generated fixtures and independent parsers; include colored mesh cases, compression-option checks, and unit-scale checks.

**Gate:** every advertised format/option has an independent round-trip or conformance receipt. Do not promote a format based on compilation alone.

### Phase 5 — close FireCraft and release gates

1. Keep the extension disabled by default and keep all external navigation user initiated. Never execute VBA, SVG scripts, or community code.
2. If native integration was selected, complete canonical persistence, undo, recovery, migration, and cross-platform tests before enabling mesh objects.
3. Run security/fuzz checks for project and mesh parsers, keyboard/screen-reader checks, mobile visual review, and full build-matched release checks.
4. Record exact commit SHAs, CI jobs, screenshots, fixture hashes, supported browser/format matrix, and remaining limitations in the release note.

**Gate:** no unsupported format claim, no silent data loss, no unbounded input path, and every released capability has reproducible evidence.

## Immediate next action

Complete physical touch-device gesture checks, then continue with Phase 2 paint-stroke quality and Phase 3 performance measurement. Keep the stated OxyBrush support matrix and FireCraft companion boundary until their gates pass.

## Current evidence and exact heads

- SculptGL source: `work/simple-sculpt3d-rust-2026-12-27` at `80e241ae13ffb1d45f02bb774c73946411c4c013`.
- FireCraft extension and persistence: `work/simple-sculpt3d-extension-2026-12-27` at `c854fe9b` (pushed to `gitforge` and `origin`).
- Pages artifact: `gh-pages` at `dd22fbce2199955ad6d637f2f131c71cf807f86e`; GitHub Pages reported `built` and the URL returned HTTP 200.
- SculptGL unit tests: `cargo test --offline --manifest-path rust-app/Cargo.toml`, 13 passed.
- Browser build: `trunk build --release --dist ../public --public-url /sculptgl/`, passed; the target is `wasm32-unknown-unknown`.
- FireCraft persistence test: `cargo test --offline --manifest-path app/Cargo.toml simple_sculpt3d_opt_in_preference_survives_workspace_restart`, 1 passed.
- Chromium browser screenshots plus OBJ, paint, and Undo smoke details: [browser evidence](evidence/SIMPLE-SCULPT3D-BROWSER-SMOKE-2026-12-28.md). The latest artifact imported the OBJ and updated status without another UI interaction.
- Remote GitHub Actions CI was not available under the account billing/spending gate. The exact local build and test receipts above are the current evidence.
