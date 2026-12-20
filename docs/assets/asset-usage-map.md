<!-- markdownlint-disable MD013 MD060 -->

# Asset Usage Map

Current runtime mapping baseline: 2026-12-20. The file-level source of truth is `asset-manifest.json`; this document describes verified loading and drawing paths. Asset presence is not proof of runtime use.

## Base and style sprite registry

- Base SVG art under `assets/images/design/*.svg` is eagerly registered by `js/modules/render/asset-registry.ts`.
- `AssetRegistry.resolve(style)` loads style-owned URLs lazily and falls back by logical ID to base art.
- Retro registers its style-owned PNG/SVG sprite set.
- Modern intentionally registers no style-owned raster sprite pack (`modern: {}`). The 32 legacy Modern WebP files are not registered.
- Futuristic registers 21 nested enemy/boss hulls and 23 standard collectables through explicit logical-ID mappings. The two seasonal-only collectables remain excluded pending event rules.
- `SpriteCache` preserves the authored palette of Futuristic style-owned sprites. Base fallbacks continue through the shared tint path; do not apply a blanket tint skip to unrelated fallback art.

## Futuristic player sheets and background

- Six top-down player/Xmas chassis sheets are loaded through `js/modules/render/futuristic-ship-sheets.ts`; the sandbox loads the same canonical files from `assets/images/styles/futuristic/ships/{player,xmas}/`.
- The shared ship-presentation contract defines six independent component ranks and the back-to-front sheet-row order. The beam and projectile weapon layers render above the hull; shields and engines remain behind it.
- The per-level background compositor uses 25 tiled layers. Two spawnable-object atlases supply the Galaxy Objects layer.
- The 21 enemy/boss hulls, 23 collectables, six chassis sheets, 25 background layers and two spawnable-object atlases account for 77 verified runtime mappings.

## Remaining Futuristic assets

The Futuristic folder contains 161 files. The remaining 84 are marked `needs_review` and are not claimed as production-integrated. They include VFX, HUD atlases and extras. Their dimensions, frame layouts, timing, source/licence and runtime consumers must be checked before mapping them into the game.

## Other style and UI paths

- Modern presentation follows the Iconify SVG/CSS-only contract; no additional raster image is registered.
- HUD values and controls remain semantic DOM. Futuristic frame/topbar/dialog artwork is layered behind those controls; fill masks, cooldown rings, power buttons and general modal controls remain open.
- The 32 achievement badge icons are loaded by `js/modules/ui/stats-panel.ts`; their provenance/licence remains unverified.
- Sound files are selected through `data/sounds.json` and the audio sample bank's configured format ladder; 75 recordings remain owner-clearance items.

## Verification boundary

The manifest tests verify inventory consistency and selected data references. They do not prove browser rendering, screenshot parity, animation timing, visual quality or CDN deployment. Those require browser/runtime evidence.
