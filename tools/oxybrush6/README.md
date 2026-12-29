# OxyBrush 6 interoperability harness

`../oxybrush6-interop.html` checks that the official OxyBrush 6.0.0 web package can open a SimpleSculpt3D `.oxb`, save it, reopen that save, and export OBJ.

1. Download `OxyBrush-6.0.0-web-wasm.zip` and `SHA256SUMS.txt` from the [official v6.0.0 release](https://github.com/crisprintsstuff/OxyBrush/releases/tag/v6.0.0). Verify the archive against the published checksum before extracting it.
2. Copy the archive's `pkg/oxy_web.js` and `pkg/oxy_web_bg.wasm` to this directory's `pkg/`. Do not commit the third-party package.
3. Generate an app-owned fixture with `cargo run --offline --manifest-path rust-app/Cargo.toml --example write_interop_fixture`; copy `/tmp/simple-sculpt3d-interop.oxb` to `tools/simple-sculpt3d-interop.oxb`.
4. Serve the repository root over HTTP and open `tools/oxybrush6-interop.html`. A successful page reports `result: PASS` with nonzero input, round-trip, OBJ and triangle values.

This harness exercises only SimpleSculpt3D-to-OxyBrush 6 web compatibility. It does not test files produced by OxyBrush 6, desktop-only formats, or parity with every editor option.
