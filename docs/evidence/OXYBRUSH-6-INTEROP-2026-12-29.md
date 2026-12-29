# OxyBrush 6.0.0 interoperability receipt

## Exact source and inputs

- SculptGL source SHA: `540f6d7c25733c634a36f4298887a1353dd080c0`
- OxyBrush web package: official `OxyBrush-6.0.0-web-wasm.zip`; SHA-256 `0d2ceb484d426ad4d9746795e5bf3d7a4f7b8cc41c6533043228881888a269a8`; matched the release's `SHA256SUMS.txt`.
- App-generated `.oxb` fixture SHA-256: `00fc0a127c7145321b14bb79226c2dfd6d0cf243f3cccfa9215a2c142f2b5c6c`.
- OxyBrush-generated `.oxb` fixture SHA-256: `ee4f57aedd612b190870272872bf189957ef160f47d1a1373fe332d58cd806fd`.
- Browser: Chromium 154.0.8037.92 on Linux, driven by the installed Playwright Python package.

## Result

The harness loaded the official OxyBrush web WASM package, opened the app-generated project, saved and reopened it, and exported OBJ:

```json
{
  "result": "PASS",
  "inputBytes": 325671,
  "roundTripBytes": 325671,
  "objBytes": 1645540,
  "triangles": 27648,
  "officialProjectBytes": 351337,
  "officialProjectTriangles": 27648
}
```

The OxyBrush-generated project was then opened by the Rust `SculptSession`: `opened 351337 bytes and 27648 triangles`.

At source SHA `540f6d7c25733c634a36f4298887a1353dd080c0`, the Rust app suite passed (18 tests), strict all-target Clippy passed, the `wasm32-unknown-unknown` check passed, and `cargo fmt --manifest-path rust-app/Cargo.toml --check` passed. The committed harness and verifier example reproduce the interop check without adding either fixture or the third-party package to the repository.

## Limits

This validates `.oxb` open/save in both directions and OBJ export from the OxyBrush 6 web package. It does not validate desktop-only formats, other settings/options, physical touch hardware, accessibility, performance budgets, fuzzing, or full SculptGL parity. The official package and generated fixtures stayed outside the repository; the committed harness and fixture generators reproduce the check.
