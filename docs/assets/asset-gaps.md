<!-- markdownlint-disable MD013 MD060 -->

# Asset Gaps

Canonical inventory snapshot: 2026-12-20. The manifest contains 479 files (37.07 MiB) and matches the current `assets/` tree exactly. This document tracks runtime and style-contract gaps, not missing inventory rows.

## Inventory integrity

- All 479 files under `assets/` have exactly one manifest entry; there are no missing paths, stale paths, duplicate IDs or file-size mismatches.
- The current `assets/images/` tree has 395 files and matches `main` byte-for-byte at the integration baseline.
- The Futuristic directory contains 161 files (32.63 MiB): 77 mapped to current runtime consumers and 84 still under review.
- 32 achievement badge icons are referenced by the statistics panel but have no recorded provenance/licence evidence.

## Runtime and style gaps

- **Retro HUD:** the approved contract is canvas-first, but the production HUD remains DOM-driven. Move canvas-capable presentation to canvas while preserving semantic controls, keyboard operation and accessibility.
- **Modern 2D:** the approved contract is Iconify SVG or pure CSS only, with no additional raster images and no gradients. The generic registry is intentionally `modern: {}`; 32 legacy Modern WebP files remain in the repository as non-registered inventory and require reference/obsolescence verification.
- **Futuristic 3D:** 21 enemy/boss hulls, 23 standard collectables, six player/Xmas chassis sheets, 25 tiled background layers and two spawnable-object atlases are mapped. 84 additional Futuristic files remain under review, including HUD atlases, VFX and extras. Do not claim those are integrated merely because they exist in the manifest.
- **Futuristic HUD:** primary frame, topbar controls and dialog frame artwork are wired behind semantic DOM. Fill masks, cooldown rings, power buttons and general modal controls remain incomplete and need state mapping plus responsive visual review.
- **Runtime parity:** production and sandbox share the ship-presentation contract and painter helpers, but exact desktop/tablet/mobile visual parity still requires browser evidence and screenshot review.

## Asset and licensing decisions

- Main's current image tree is canonical. No A1-only legacy background, extras or VFX files remain in the integrated image tree; main's newer image versions are preserved.
- The two seasonal-only Futuristic collectables remain excluded from the runtime allowlist pending event rules.
- The historical Futuristic 1.5 MiB budget is exceeded by the current 32.63 MiB folder. Owner approval or measured compression/remediation is required; do not silently delete or downsample assets.
- 342 files have unrecorded provenance/licence evidence and are flagged `needs-licence`. This is a clearance blocker, not a finding of infringement.

## Remaining work

| Need | Current state | Remaining action |
| --- | --- | --- |
| Retro HUD | DOM-driven | Complete canvas-first visual coverage without losing accessible controls |
| Modern assets | No style-owned raster registry | Verify all 32 legacy WebPs have no active runtime/sandbox consumers; retain or classify accordingly |
| Futuristic VFX/extras | 84 assets under review | Trace consumers, frame layouts, dimensions, source and licence before integration |
| Futuristic HUD | Primary frame/topbar/dialog artwork wired | Map fills, cooldowns, powers and modal controls; run responsive visual review |
| Runtime parity | Shared contract and painter modules | Run browser parity checks and compare screenshots at desktop/tablet/mobile sizes |
| Provenance | 342 files unrecorded | Obtain owner source/licence evidence or replace affected assets |
| Asset budget | 32.63 MiB vs historical 1.5 MiB | Obtain owner-approved budget or measured remediation plan |
