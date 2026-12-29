# OxyBrush 6 interoperability harness

`../oxybrush6-interop.html` checks the SimpleSculpt3D-to-OxyBrush 6.0.0 web direction: the official package opens an app `.oxb`, saves and reopens it, exports OBJ, and creates an OxyBrush-owned `.oxb` fixture. The second direction feeds that generated file into the Rust session.

1. Download `OxyBrush-6.0.0-web-wasm.zip` and `SHA256SUMS.txt` from the [official v6.0.0 release](https://github.com/crisprintsstuff/OxyBrush/releases/tag/v6.0.0). Verify the archive against the published checksum before extracting it.
2. Copy the archive's `pkg/oxy_web.js` and `pkg/oxy_web_bg.wasm` to this directory's `pkg/`. Do not commit the third-party package.
3. Generate an app-owned fixture with `cargo run --offline --manifest-path rust-app/Cargo.toml --example write_interop_fixture`; copy `/tmp/simple-sculpt3d-interop.oxb` to `tools/simple-sculpt3d-interop.oxb`.
4. Serve the repository root over HTTP and open `tools/oxybrush6-interop.html`. A successful page reports `result: PASS` and exposes `window.oxybrush6GeneratedProject` for the reverse check.
5. With Python Playwright installed, capture the exposed bytes and pass the file to the Rust reader:

   ```sh
   python3 - <<'PY'
   from pathlib import Path
   from playwright.sync_api import sync_playwright

   with sync_playwright() as p:
       browser = p.chromium.launch(headless=True)
       page = browser.new_page()
       page.goto('http://127.0.0.1:8874/tools/oxybrush6-interop.html')
       page.wait_for_function('document.documentElement.dataset.result')
       project = page.evaluate('window.oxybrush6GeneratedProject')
       Path('/tmp/oxybrush6-generated.oxb').write_bytes(bytes(project))
       browser.close()
   PY
   cargo run --offline --manifest-path rust-app/Cargo.toml --example verify_oxybrush6_project -- /tmp/oxybrush6-generated.oxb
   ```

   The Rust session must report a nonzero triangle count.

This check validates `.oxb` in both directions and OBJ export from the web package. It does not test desktop-only formats, other settings/options, or parity with the full OxyBrush editor.
