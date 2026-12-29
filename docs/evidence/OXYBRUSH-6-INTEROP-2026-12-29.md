# OxyBrush 6.0.0 interoperability receipt

## Exact source and inputs

- SculptGL source SHA: `e9f2b6ae785d26cf07a5b59409666fea7174e6e9`
- OxyBrush web package: official `OxyBrush-6.0.0-web-wasm.zip`; SHA-256 `0d2ceb484d426ad4d9746795e5bf3d7a4f7b8cc41c6533043228881888a269a8`; matched the release's `SHA256SUMS.txt`.
- App-generated `.oxb` fixture SHA-256: `00fc0a127c7145321b14bb79226c2dfd6d0cf243f3cccfa9215a2c142f2b5c6c`.
- Browser: Chromium 154.0.8037.92 on Linux, driven by the installed Playwright Python package.

## Result

The harness loaded the official OxyBrush web WASM package, opened the app-generated project, saved and reopened it, and exported OBJ:

```json
{
  "result": "PASS",
  "inputBytes": 325671,
  "roundTripBytes": 325671,
  "objBytes": 1645540,
  "triangles": 27648
}
```

At the same source SHA, the Rust app suite passed (18 tests), strict all-target Clippy passed, the `wasm32-unknown-unknown` check passed, and `cargo fmt --manifest-path rust-app/Cargo.toml --check` passed.

## Limits

This validates SimpleSculpt3D-to-OxyBrush 6 web `.oxb` open/save and OBJ export. It does not validate OxyBrush 6-generated projects, desktop-only formats, other settings/options, physical touch hardware, accessibility, performance budgets, fuzzing, or full SculptGL parity. The official package and generated fixture stayed outside the repository; the committed harness and fixture generator reproduce the check.
