<!-- markdownlint-disable MD013 MD060 -->

# Asset Gaps

Canonical inventory snapshot: 2026-12-22. The manifest contains 404 files (36.57 MiB) and matches the current `assets/` tree exactly. This document tracks runtime and style-contract gaps, not missing inventory rows.

## Inventory integrity

- All 404 files under `assets/` have exactly one manifest entry; there are no missing paths, stale paths, duplicate IDs or file-size mismatches.
- The current `assets/images/` tree has 395 files and matches `main` byte-for-byte at the integration baseline.
- Modern contains 74 files: 16 HUD SVGs are active, one Santa SVG is referenced, and 57 files remain under review.
- Futuristic contains 161 files (35.50 MiB): 77 mapped to current runtime consumers and 84 still under review.
- 32 achievement badge icons are referenced by the statistics panel but have no recorded provenance/licence evidence.

## Runtime and style gaps

- **Retro HUD:** the approved canvas-first visual contract is implemented by `RetroHudLayer` in the production renderer. The semantic DOM remains as the accessible value/control mirror. Remaining work is visual review across responsive states and assistive-technology sign-off, not the initial canvas migration.
- **Modern 2D:** ship/game objects remain canvas-first; the generic sprite registry is intentionally `modern: {}`. A dedicated loader applies 16 Modern HUD SVGs, and the Santa SVG is used by production and sandbox. The other 57 Modern files need consumer review: this includes 16 WebP background tiles not loaded by the current Futuristic-only `Parallax` module, 25 collectable SVGs, 11 other enemy/player SVGs and six CSS/SCSS files. Do not delete these files without owner approval or mark them active without runtime evidence.
- **Futuristic 3D:** 21 enemy/boss hulls, 23 standard collectables, six player/Xmas chassis sheets, 25 tiled background layers and two spawnable-object atlases are mapped. The 84 remaining files comprise 75 WebP assets and nine HUD PNGs. Native dimensions and transparency flags are now recorded for all 75 WebPs. Regular sheet geometry is recorded for 38 six-frame sheets (3072 × 512 or 1536 × 256) and nine ten-row beam sheets (256 × 1280); frame timing/order, alpha bounds and runtime consumers remain unverified. The nine HUD PNGs have native dimensions recorded, but atlas crop boundaries remain provisional. Two seasonal collectables remain intentionally excluded pending event rules.
- **Futuristic HUD:** primary frames, topbar controls, dialog frame and live shield/hull/energy fill masks are wired behind semantic DOM. Cooldown rings, segmented cell fills, power/toggle artwork and general modal controls remain incomplete; source rectangles and nine-slice insets remain provisional.
- **Runtime parity:** production and sandbox share the ship-presentation contract and painter helpers, but exact desktop/tablet/mobile visual parity still requires browser evidence and screenshot review.

## Asset and licensing decisions

- Main's current image tree is canonical. No A1-only legacy backgrounds, extras or VFX files remain in the integrated image tree; main's newer image versions are preserved.
- The two seasonal-only Futuristic collectables remain excluded from the runtime allowlist pending event rules.
- The historical Futuristic 1.5 MiB budget is retired; the current folder is 35.50 MiB (77 mapped/runtime-active files account for 10.86 MiB). Owner approval or measured compression/remediation is required; do not silently delete or downsample assets.
- 267 files have no recorded licence (`license: null`) and are flagged `needs-licence`; 141 assets are additionally marked `needs_review` for runtime disposition (57 Modern, 84 Futuristic). This is a clearance blocker, not a finding of infringement.

## Remaining work

| Need | Current state | Remaining action |
| --- | --- | --- |
| Retro HUD | Canvas visual layer with semantic DOM mirror implemented | Responsive visual and accessibility sign-off |
| Modern assets | 16 HUD SVGs active, one Santa SVG referenced, 57 under review | Trace all 57 assets to runtime/sandbox consumers and confirm which are obsolete or planned |
| Futuristic VFX/extras | 84 assets under review | Trace consumers, frame layouts, dimensions, source and licence before integration |
| Futuristic HUD | Primary frame/topbar/dialog artwork wired | Map fills, cooldowns, powers and modal controls; run responsive visual review |
| Runtime parity | Shared contract and painter modules | Run browser parity checks and compare screenshots at desktop/tablet/mobile sizes |
| Provenance | 267 files have no recorded licence | Obtain owner source/licence evidence or replace affected assets |
| Asset budget | 35.50 MiB vs retired historical 1.5 MiB | Obtain owner-approved budget or measured remediation plan |
