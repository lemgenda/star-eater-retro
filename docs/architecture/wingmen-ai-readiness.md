# Wingmen AI Readiness Plan

Prepares the three friendly wingmen roles in Survival (`7` Berserker,
`8` Sentinel, `9` Pirate) for model-driven flight once training finishes.
Fixed rules remain active on the live site until every gate below passes.

## 1. Benchmark Bar (Against Fixed Rules)

Each trained role is compared against the fixed-rules wingman over the same
set of seeded Survival runs:

| Metric              | Berserker (7)    | Sentinel (8)     | Pirate (9)       |
| ------------------- | ---------------- | ---------------- | ---------------- |
| Damage dealt / min  | Above rules      | >= 80 % of rules | Above rules      |
| Uptime (time alive) | >= rules         | Above rules      | >= rules         |
| Player shield saved | Neutral / better | Above rules      | Neutral / better |
| Friendly pickups    | Neutral / better | Neutral / better | Above rules      |
| Stall frames        | 0                | 0                | 0                |

## 2. Lazy ONNX Runtime Loading

The `onnxruntime-web` runtime (~29 MB) must **not** enter the initial page
bundle:

1. Load it only when a player spawns a wingman with AI flight enabled (or
   opens the relevant staff/test toggle).
2. Keep the WebAssembly binary in a dedicated chunk fetched on demand.
3. Cache the compiled session once per tab so later wingmen reuse it.

## 3. Content Security Policy Delta (Not Enabled Yet)

Enabling WebAssembly inference on the live site requires adding
`'wasm-unsafe-eval'` to `script-src` in `deploy/htaccess` and `index.html`.
Do **not** add this directive until the trained models are approved for
production rollout.

## 4. Fallback Contract

If the ONNX runtime fails to load, WebAssembly is unavailable, or a mobile
browser runs low on memory:

- Log one warning event (`wingman.aiFallback`).
- Immediately hand control of the wingman back to the fixed rules without
  pausing or aborting the Survival run.
