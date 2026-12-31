# Autopilot Readiness Plan

Documents how the development-only Autopilot (`F9`) transitions to a
model-driven pilot if enabled for testing or future modes. On the live site,
Autopilot remains disabled (`implementation-plan.md`, Phase 5).

## 1. Current State

- Triggered with `F9` on the local development server only.
- Excluded from production builds for players.
- Driven by fixed rules until a trained checkpoint beats the baseline.

## 2. Evaluation Bar (Against Fixed Rules)

| Metric             | Fixed Rules | Trained Model | Pass Bar         |
| ------------------ | ----------- | ------------- | ---------------- |
| Campaign level end | Baseline    | TBD           | >= baseline      |
| Survival time      | Baseline    | TBD           | >= baseline      |
| Hits taken / min   | Baseline    | TBD           | <= baseline      |
| Stall frames       | 0           | TBD           | 0                |

## 3. Shared Runtime & Fallback Contract

Autopilot shares the same lazy-loaded `onnxruntime-web` session and fallback
policy as Wingmen (`docs/architecture/wingmen-ai-readiness.md`):

- Never load the ONNX runtime in the initial page bundle.
- Fall back immediately to fixed rules on load failure or low-memory error.
- Keep `F9` and any model-eval controls dev- or staff-gated.
