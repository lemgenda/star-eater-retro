---
name: whitepaper-charts
description: >
  Regenerate training curve charts for whitepapers from metrics.csv. Use when
  asked to rebuild, update, or regenerate performance charts, training curves,
  or metric plots in lemgendary-docs.
---

# Whitepaper Chart Regeneration

Use this skill when regenerating training curve charts for a whitepaper.

## Rendering Requirements

- Call `matplotlib.use('Agg')` before any `import matplotlib.pyplot`.
- Apply the standard dark theme consistently across every chart in the set.
- Plot 100% of completed epochs from `metrics.csv`; never sample, downsample,
truncate, or skip rows.
- Read `metrics.csv` fresh from disk on every run; never modify or write to
`metrics.csv`.

## Filename Versioning

Regenerated chart filenames must increment a `_vN` suffix (e.g.
`training_curves_v2.png`) to bust IDE and renderer webview image caches.
Determine `N` by the highest existing version in the target directory plus one;
do not overwrite prior versions.

## Validation After Regeneration

Before reporting completion, verify:

- Every plotted value matches the corresponding row in `metrics.csv`.
- Every numeric metric quoted in the Abstract, Section 4.1.4, Section 4.1.7, and
Section 7 matches the latest physical checkpoint (`.pth`) and `metrics.csv`.
- If any prose value disagrees with `metrics.csv`, fix the prose in the same
turn. Never change `metrics.csv` to match prose.
- The generated files pass the surrounding whitepaper build or markdownlint
checks if those are part of the project.

## Failure Handling

If `metrics.csv` is missing, unreadable, or has fewer completed epochs than the
surrounding prose claims, stop and report the discrepancy rather than generating
a partial chart. Do not fabricate or interpolate missing values.
