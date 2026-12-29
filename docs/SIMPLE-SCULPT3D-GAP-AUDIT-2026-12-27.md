# SimpleSculpt3D gap audit and delivery roadmap — 2026-12-27

## Current baseline

This is a tested proof of concept, not a finished SculptGL rewrite or a FireCraft mesh editor. The standalone Rust app uses OxyBrush Rust crates pinned to `a361351c9cedbfcfe9e72c628f912004ac772717`. The UI offers one starter sphere, Draw/Clay/Inflate/Smooth sculpting, vertex color paint, orbit, zoom, bounded undo/redo snapshots, `.oxb` open/save, OBJ and STL import/export, and colored PLY import/export. A browser file picker now complements desktop drag/drop. The CPU viewport uses a per-pixel depth buffer. Paint samples update a working project in memory and commit once when the stroke ends. The app rejects any file larger than 32 MiB before codec work or history snapshots, and interrupted sculpt/paint gestures explicitly roll back.

The FireCraft change is a disabled-by-default launcher. It opens the companion in a browser tab; FireCraft does not depend on the sculpt core, exchange files directly, or store 3D meshes in its document. The public GitHub Pages artifact is reachable at `https://aliasfoxkde.github.io/sculptgl/`. Eighteen automated app tests pass, including buffered paint commit/miss/cancel behavior, malformed short inputs across all advertised formats, app-level oversized input rejection, depth ordering, and pinch/orbit view updates. A Playwright Chromium smoke pass covers the default mesh at desktop and 390×844 viewport sizes, browser OBJ import, paint stroke, and Undo. Physical touch hardware, pressure, accessibility, performance budgets, fuzzing, and independent format acceptance remain open.

## OxyBrush 6.0.0 web package audit

The official `OxyBrush-6.0.0-web-wasm.zip` was downloaded from the v6.0.0 release and verified against its published `SHA256SUMS.txt` (SHA-256 `0d2ceb484d426ad4d9746795e5bf3d7a4f7b8cc41c6533043228881888a269a8`). Its browser API exposes `.oxb` open/save, OBJ export and triangle count. The web package is not integrated as the SimpleSculpt3D runtime: this repository currently compiles the pinned OxyBrush Rust crates at `a361351c9cedbfcfe9e72c628f912004ac772717`. The web bundle's smaller public API does not establish compatibility for every OxyBrush desktop format or option.

`tools/oxybrush6-interop.html` is a manual, browser-executable interoperability harness. It loads the official v6 package from a local `tools/oxybrush6/` directory, opens a `.oxb` produced by this app, saves and reopens it, exports OBJ, and creates an OxyBrush-owned `.oxb` fixture. `verify_oxybrush6_project` then opens that generated fixture through the Rust session. The official package and generated `.oxb` files are intentionally not vendored. This validates `.oxb` open/save in both directions and web-package OBJ export, but not desktop-only formats or every editor option.

## Gap register

| Priority | Gap | Why it matters | Evidence to close |
| --- | --- | --- | --- |
| Resolved | Sculpt brush controls were not applied to the engine | `show_tools()` now synchronizes selected brush, radius, strength, and mirror settings before the next stroke. | `brush_control_state_is_applied_before_the_next_sculpt_stroke` passes. |
| Resolved | Strict Clippy rejected existing viewport/rasterizer code | Collapsed nested input conditions, used fixed-size array chunks, and grouped triangle raster data into `RasterTriangle`. | `cargo clippy --offline --manifest-path rust-app/Cargo.toml --all-targets -- -D warnings` passes at source `540f6d7c25733c634a36f4298887a1353dd080c0`. |
| Resolved | No public preview URL | The user approved public repository visibility and Pages enablement. | Pages reports the latest `gh-pages` deployment built; the URL returns the new browser app. |
| P0 | Physical touch and full gesture evidence are incomplete | A build-matched Chromium smoke pass shows the default sphere, a paint stroke, Undo, and browser OBJ import at a 390×844 viewport. The mobile viewport is emulated in desktop Chromium; this does not verify touch hardware, pressure, pinch, or two-finger orbit. | Repeat the interaction matrix on physical touch hardware and record successful sculpt, paint, orbit, zoom, and import/export results. |
| P0 | FireCraft is launcher-only | The extension does not use `simple-sculpt3d-core`; there is no 3D object, canonical document persistence, or shared undo authority. FireCraft currently has no native 3D mesh model, so the companion/manual-file boundary is the supported architecture for this POC. | Keep the boundary explicit; any future native integration needs a canonical FireCraft document/session/undo design first. |
| Resolved | Extension enablement persistence needed regression coverage | FireCraft snapshots already persist extension IDs. | `simple_sculpt3d_opt_in_preference_survives_workspace_restart` passes. |
| P1 | Format implementation is narrower than OxyBrush | The app exposes `.oxb`, OBJ, STL, and PLY only. OxyBrush's other formats, options, and parameters are not wired into this UI. The supplied web-WASM ZIP is not consumed directly; the app builds pinned Rust crates. | Exact support matrix; OxyBrush-generated fixtures and independent readers for every claimed format/option. |
| P1 | Paint remains vertex-only | Sparse topology gives coarse paint. The working project and normals now stay in memory for a stroke; the engine/project reopen happens once at commit. | Surface-space paint behavior, preserved selection/camera/tool state, and measured frame/brush latency on size tiers. |
| P1 | Renderer is a CPU software rasterizer | It now uses per-pixel depth for occlusion and bounds work to the viewport. The browser still needs mesh-corpus visual checks and frame-time budgets; large meshes may need a GPU path. | Depth-order unit test plus front/back/concave fixture screenshots and frame-time measurements at mesh-size tiers. |
| P1 | Mobile input and file workflow are incomplete | A browser `.oxb`/OBJ/STL/PLY picker is available alongside drag/drop. Pinch zoom and two-finger orbit are implemented; physical touch hardware, pressure, and touch-cancel behavior remain unverified. | Build-matched touch-device interaction matrix, pointer-cancel recovery, and mobile screenshots. |
| Resolved | Undo memory was unbounded | Undo and redo histories now cap at 32 entries and 32 MiB per history. | `undo_history_evicts_old_snapshots_by_count_and_bytes` and `mesh_undo_and_redo_restore_the_edited_state` pass. |
| Resolved | App input-size cap was inconsistent across formats | `import_drop` rejects all inputs over 32 MiB before taking an undo snapshot or invoking a codec. | `oversized_imports_are_rejected_before_changing_any_state` covers `.oxb`, OBJ, STL, and PLY. |
| Resolved | Interrupted sculpt and paint gestures lacked rollback | Pointer loss and touch cancellation now discard in-flight edits and do not add undo entries. | `cancelled_gesture_restores_sculpt_and_does_not_add_undo`, `cancelled_paint_discards_the_uncommitted_working_project`, and event classification tests pass. |
| P1 | Malformed-input checks are not a security fuzz campaign | All four import paths now have a deterministic short-input smoke corpus. This is regression coverage, not a substitute for fuzzing or valid boundary fixtures. | Run parser fuzzing with resource bounds and add valid files around the 32 MiB and decoded mesh limits; verify no panic, partial state, or unbounded allocation. |
| P1 | Export-size behavior lacks explicit limits and receipts | Imports have a consistent 32 MiB app cap and project/history are bounded, but generated OBJ/PLY/STL downloads lack independent parser receipts and a documented output budget. | Measure worst-case outputs under mesh caps; enforce a documented export budget or prove bounded output, then reopen exports in independent readers. |
| P2 | Native app is not a complete native workflow | Native builds compile, but open/export currently report that downloads are browser-only; there is no native file dialog or save path. | Either label the binary WASM-only or add native file open/save and verify platform behavior. |
| P2 | PWA polish is absent | The page has viewport metadata and full-window canvas, but no install manifest, icons, offline cache, or explicit recovery/update UX. | Decide whether installability/offline support is required; if yes, add manifest/service worker and test update behavior. |
| P2 | Accessibility and onboarding are unverified | Controls have no help/shortcut guide, and keyboard, screen-reader, contrast, focus, and reduced-motion behavior have no acceptance evidence. | Accessibility review plus keyboard and screen-reader interaction passes. |
| P2 | Accessibility, performance, and release evidence are incomplete | Eighteen deterministic app tests, a release WASM build, and a live Pages Chromium smoke pass are recorded. The latest Pages deployment succeeded; GitHub Actions build jobs remain blocked by the repository owner's account payment/spending limit. | Record touch-hardware, accessibility, performance, fixture-conformance, independent format-reader, and remote CI receipts after billing access is restored. |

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

The app now rejects source files over 32 MiB before decoding. OxyBrush additionally enforces decoded-data, vertex, and triangle limits on its `.oxb`/OBJ paths. The app still needs to surface those decoded limits and verify valid boundary files. The format list above is a roadmap inventory only. Each future format must pass independent fixture and round-trip checks before the UI advertises it.

### Phase 0 — keep the evidence ledger current

1. Keep exact source, Pages artifact, toolchain, browser, and test revisions current in this audit and the smoke report.
2. Refresh screenshots and browser receipts after changes to rendering, input, or layout.
3. Keep physical-device, independent-reader, and remote-CI evidence separate from local unit and Chromium evidence.

**Gate:** every recorded claim points to the exact tested build and evidence artifact.

### Phase 1 — define ownership and harden the core

1. Brush configuration disconnect fixed and covered by a passing regression test.
2. Decide whether SimpleSculpt3D remains a standalone companion with manual files or becomes native FireCraft content. Do not add a second document/undo authority.
3. If standalone, revise crate metadata to describe that scope and keep FireCraft integration as a safe launcher. If native, first specify the FireCraft document/session/undo boundary and a versioned mesh payload; then decide how the core crate is shared across repositories.
4. Eighteen tests cover brush configuration, project open/save, paint color export/buffering/cancellation, OBJ, STL/PLY round trip, invalid/oversized inputs, undo/redo history caps, rasterizer depth ordering, and touch gesture camera updates.
5. Remaining deterministic coverage: projection properties, larger valid mesh limits, export-size budgets, pointer loss through real egui frames, and deeper parser corpus coverage.

**Gate:** deterministic state and undo tests pass, and a malformed/oversized input cannot leave a partial document or unbounded history.

### Phase 2 — make the sculpting and painting usable

1. Browser file picker/open now supports `.oxb`, `.obj`, `.stl`, and `.ply`; add clear new/reset actions and preserve drag/drop as an additional desktop path.
2. Pinch zoom and two-finger orbit are implemented. Verify both on touch devices and add pressure-aware input where supported.
3. Improve the paint algorithm beyond projected vertex dots; stroke working data now avoids re-decoding and reopening the complete project for each pointer event.
4. Add selection, safe framing, and clear dirty/save status. Gesture cancellation now has deterministic rollback tests.

**Gate:** touch and mouse tasks have matching success criteria, paint is smooth on the supported topology range, and interrupted gestures leave undo consistent.

### Phase 3 — establish render and performance limits

1. Validate clipping, occlusion, normals, winding, colored surfaces, and imported mesh framing against a small fixture corpus.
2. Measure startup, memory, export time, brush latency, and frame time at agreed triangle counts on desktop and mobile devices.
3. Replace or optimize the CPU triangle painter if it cannot meet those budgets; preserve WebAssembly portability.

**Gate:** documented performance thresholds pass and visual output is stable across supported browsers.

### Phase 4 — implement an honest OxyBrush compatibility matrix

1. First validate the four advertised formats (`.oxb`, OBJ, STL, PLY) with OxyBrush-generated fixtures and independent readers.
2. Confirm the pinned-source inventory above against the supplied `OxyBrush-6.0.0-web-wasm.zip`; decide whether to reuse the package or continue compiling upstream Rust crates.
3. Prioritize additional formats and options by user need: glTF/GLB, FBX, ZBrush, and 3MF remain unsupported.
4. Preserve color, names, pieces, transforms, and supported mesh attributes with clear losses documented per format.
5. Test each added import/export using generated fixtures and independent parsers; include color, compression, and unit-scale checks.

**Gate:** every advertised format/option has an independent round-trip or conformance receipt. Do not promote a format based on compilation alone.

### Phase 5 — close FireCraft and release gates

1. Keep the extension disabled by default and keep all external navigation user initiated. Never execute VBA, SVG scripts, or community code.
2. If native integration was selected, complete canonical persistence, undo, recovery, migration, and cross-platform tests before enabling mesh objects.
3. Run security/fuzz checks for project and mesh parsers, keyboard/screen-reader checks, mobile visual review, and full build-matched release checks.
4. Record exact commit SHAs, CI jobs, screenshots, fixture hashes, supported browser/format matrix, and remaining limitations in the release note.

**Gate:** no unsupported format claim, no silent data loss, no unbounded input path, and every released capability has reproducible evidence.

## Immediate next action

OxyBrush 6 web accepted an app-generated `.oxb`, round-tripped it and exported OBJ; the Rust session also accepted an OxyBrush 6-generated `.oxb`. Next, independently parse the current OBJ, STL and colored PLY exports, then benchmark the renderer/paint path on representative meshes. Physical touch, accessibility, fuzzing, remote CI and wider format support remain explicit follow-up gates.

## Current evidence and exact heads

- SculptGL source: `work/simple-sculpt3d-rust-2026-12-27` at `bace4c0c347c4d72b260854dda5cb18e7c9efd67`.
- FireCraft extension and persistence: `work/simple-sculpt3d-extension-2026-12-27` at `c854fe9b` (pushed to `gitforge` and `origin`).
- Pages artifact: `gh-pages` at `2480c7b60316ebec6bb07245126c762c7cb1eed0`; GitHub Pages run [52223242999](https://github.com/aliasfoxkde/sculptgl/actions/runs/52223242999) reported success, and a cache-busted live browser check returned the new artifact at HTTP 200.
- Latest systematic-branch Pages artifact: `gh-pages` at `6b8e9549a6a63745626b00ceab791b97b8917b0c`; Pages run [52462291527](https://github.com/aliasfoxkde/sculptgl/actions/runs/52462291527) succeeded. The live index, JS and WASM returned HTTP 200 and Chromium rendered the 390×844 app without page errors or failed requests; see [systematic release receipt](evidence/SIMPLE-SCULPT3D-SYSTEMATIC-RELEASE-2026-12-29.md).
- SculptGL unit tests: `cargo test --offline --manifest-path rust-app/Cargo.toml`, 18 passed after the input and cancellation hardening pass.
- Browser build: `HOST_BUILD_LEASE_ACTIVE=1 RUSTUP_TOOLCHAIN=1.99.1 trunk build --release --dist ../public --public-url /sculptgl/`, passed at source `bace4c0c347c4d72b260854dda5cb18e7c9efd67`; the target is `wasm32-unknown-unknown`.
- FireCraft persistence test: `cargo test --offline --manifest-path app/Cargo.toml simple_sculpt3d_opt_in_preference_survives_workspace_restart`, 1 passed.
- Chromium browser screenshots plus OBJ, paint, and Undo smoke details: [browser evidence](evidence/SIMPLE-SCULPT3D-BROWSER-SMOKE-2026-12-28.md). The latest artifact imported the OBJ and updated status without another UI interaction.
- GitHub Actions checks at initial source commits `27527b8db6bf119f357663d23bfa75ad1bd5c2d7` and `51c8defff7c518f1e56bcd05bd5bae29b656760b` could not start. GitHub's check annotation says recent account payments failed or the spending limit needs to be increased. No successful remote CI receipt exists for the exact current source head. The exact local build and test receipts above are the current evidence.
- Systematic enhancement branch `work/sculptgl-systematic-enhancements-2026-12-29` at source `540f6d7c25733c634a36f4298887a1353dd080c0`: 18 tests, strict all-target Clippy, WASM check and formatting passed; the official OxyBrush 6 web interoperability result is in [its receipt](evidence/OXYBRUSH-6-INTEROP-2026-12-29.md). The exact-source remote checks and updated Pages artifact have not been run for this branch.
