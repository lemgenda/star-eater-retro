---
description: "Enforces SOTA training invariants for Python work (monotonic
ratchet, FID micro-chunking, Pareto model soup)."
---

# Universal SOTA Training & Governance Invariants

1. **Monotonic Ratchet Invariant:** AI agents and training routines are strictly
forbidden from writing code or scripts that step dataset sample fraction or
spatial resolution backwards during training. Fractions must progress
monotonically (e.g. 20% increments). When turbulence or regressions occur, the
governor must cool the learning rate, apply thermal clamps, or hold spatial
locks, never retreat resolution or sample fraction.
2. **Publication-Grade FID Invariant:** Fréchet Inception Distance (FID) must be
evaluated using the 2048-dimensional final pooling layer (feature=2048). To
guarantee zero OOM across GPUs, images must be evaluated in micro-chunks of at
most 2 samples per forward step.
3. **Pareto Model Soup Standards:** Model release generation must support
Stochastic Weight Averaging (SWA) and Pareto Model Soup blending across vault
checkpoints (e.g. vault_psnr + vault_lpips) to achieve optimal generalization
with zero additional inference latency.
