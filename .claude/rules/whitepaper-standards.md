---
description: "Whitepaper structure, required LaTeX formulations, and metric
consistency. Apply when writing or editing technical whitepapers in lemgendary-
docs."
paths:

  - "lemgendary-docs/**/*.md"

  - "lemgendary-docs/**/*.tex"

  - "lemgendary-docs/**/*.html"

---

# Technical Whitepaper Rigor Standards

All technical whitepapers must meet scientific research standards. Section 1
must strictly be titled `1. Abstract` (never `Executive Summary`).

## Domain-Specific Architecture & Ordering

### 1. Vision & Restoration Models

- **Structure:** 1. Abstract | 2. Visual Taxonomy | 3. Shared Foundations |
  4. Model Deep-Dives | 5. Challenges & Resilience Architecture |
  6. Deployment Strategy | 7. SOTA Architectural Performance Matrix |
  8. Conclusion

- **Mathematical Formulations:** Must include explicit LaTeX equations for
  architectural operators (CSFF, SAM, SimpleGate, SCA), progressive loss
  functions (Charbonnier edge supervision), structural metrics (PSNR, SSIM,
  LPIPS, FID), and the Scalar Restoration Quality Score:
  $$\text{Quality Score} = \text{PSNR} + (\text{SSIM} \times 20) -
  (\text{LPIPS} \times 20)$$

- **Memory Bounds:** Document explicit VRAM scaling constraints:

  $$\text{Mem}_{\text{total}} = \mathcal{O}(N \cdot H \cdot W \cdot C) \quad
  \text{vs} \quad \text{Mem}_{\text{peak}} = \mathcal{O}(b_{\text{chunk}}
  \cdot H \cdot W \cdot C)$$

- **Training Analysis:** Section 4.1.8 must include an analysis of the
  dynamic spatial ladder progression
  (`256px -> 384px -> 512px -> 640px`).

### 2. Financial Time-Series & Forex Predictors

- **Structure:** 1. Abstract | 2. Visual Taxonomy: Multi-Asset & Temporal
  Manifolds | 3. Shared Foundations | 4. Model Deep-Dive | 5. Challenges &
  Resilience Architecture | 6. Deployment Strategy (MetaTrader 5 EA Bridge)
  | 7. SOTA Architectural Performance Matrix | 8. Conclusion

- **Mathematical Formulations:** Explicit LaTeX for temporal convolutions,
  multi-head attention over timeframes, and directional cross-entropy loss.

- **Validation:** Section 4.1.8 must cover Walk-Forward validation matrices
  and temporal progression convergence metrics. Spatial ladder progression
  does not apply.

### 3. Dataset Compilers & Frameworks

- **Structure:** 1. Abstract | 2. High-Velocity Optimizations |
  3. Hybrid Cloud & Registry Integration | 4. Multi-Modal & Format
  Resilience | 5. Comparative Analysis / Benchmarks | 6. Synthesis Flow &
  Topology | 7. Unified Models Registry | 8. Conclusion

- **Mathematical Formulations:** Explicit LaTeX for algorithmic time
  complexities ($\mathcal{O}$) and space recovery equations / filtering
  thresholds. Spatial ladder progression does not apply.

## Metric Consistency Invariant

Performance metrics across the Abstract, Section 4.1.4, Section 4.1.7, and
Section 7 must match the latest physical checkpoint (`.pth`) and
`metrics.csv` exactly. When prose disagrees with `metrics.csv`, fix the
prose in the same turn; never edit `metrics.csv` to match prose.
