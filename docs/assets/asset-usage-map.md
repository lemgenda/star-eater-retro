<!-- markdownlint-disable MD013 MD060 -->

# Asset Usage Map

Current runtime mapping baseline: 2026-12-22. The file-level source of truth is `asset-manifest.json`; this document describes verified loading and drawing paths. Asset presence is not proof of runtime use.

## Base and style sprite registry

- Base SVG art under `assets/images/design/*.svg` is eagerly registered by `js/modules/render/asset-registry.ts`.
- `AssetRegistry.resolve(style)` loads style-owned URLs lazily and falls back by logical ID to base art.
- Retro registers its style-owned PNG/SVG sprite set.
- Modern intentionally registers no generic style-owned sprite pack (`modern: {}`). Modern HUD icons are a separate family loaded by `js/modules/ui/modern-hud-icons.ts` and synchronized on style changes by `js/modules/app/style-presenter.ts`. Sixteen HUD SVGs are active; `player-enemies/santa.svg` is referenced by production and sandbox. The other 57 files in the 74-file Modern directory remain under review.
- Futuristic registers 21 nested enemy/boss hulls and 23 standard collectables through logical-ID mappings. The two seasonal-only collectables remain excluded pending event rules.
- `SpriteCache` preserves the authored palette of Futuristic style-owned sprites. Base fallbacks continue through the shared tint path; do not apply a blanket tint skip to unrelated fallback art.

## Modern inventory notes

The current Modern directory contains 16 WebP background tiles, 52 SVG files, three CSS files and three SCSS files. The 16 HUD SVGs are consumed by the dedicated HUD loader; the Santa SVG is used by the production player presenter and sandbox. The 16 Modern background WebP tiles are not loaded by the current `js/modules/ui/parallax.ts` module, which is Futuristic-specific. The remaining Modern collectable/enemy/player SVGs and CSS/SCSS files need a complete consumer audit before they are classified as active or obsolete.

## Futuristic player sheets and background

- Six top-down player/Xmas chassis sheets are loaded through `js/modules/render/futuristic-ship-sheets.ts`; each is a uniform 2560 × 1536 px atlas of ten columns by six rows, with one centered 256 × 256 px sprite per cell. The production renderer uses fixed cell bounds and per-cell alpha bounds only for centering; it does not crop the full sheet to its outermost opaque pixels. The sandbox loads the same canonical files and preserves the same fixed grid.
- The shared ship-presentation contract defines six independent component ranks and the back-to-front sheet-row order. The beam and projectile weapon layers render above the hull; shields and engines remain behind it.
- The per-level background compositor uses 25 tiled layers. Two spawnable-object atlases supply the Galaxy Objects layer.
- The 21 enemy/boss hulls, 23 collectables, six chassis sheets, 25 background layers and two spawnable-object atlases account for 77 verified runtime mappings.

## Remaining Futuristic assets

The Futuristic folder contains 161 files. The remaining 84 are marked `needs_review` and are not claimed as production-integrated: 75 WebPs and nine HUD PNGs. Native dimensions and transparency flags are recorded for the 75 WebPs, and the three runtime-loaded HUD PNGs list their renderer and unit-test consumers. The 75 WebPs still need frame-count/order, alpha-bound, timing, intended-consumer and source/licence review; the HUD PNG crops remain provisional. The two seasonal collectables remain excluded pending event rules.

## Other style and UI paths

- Modern ship/game objects remain canvas-first; its semantic HUD uses the dedicated SVG icon loader.
- Retro HUD visuals are painted by `js/modules/render/retro-hud-layer.ts`; semantic DOM remains the accessible value/control mirror.
- Futuristic frame/topbar/dialog artwork and live shield/hull/energy fill masks are layered behind semantic DOM. Cooldown rings, segmented cell fills, power buttons and general modal controls remain open.
- The 32 achievement badge icons are loaded by `js/modules/ui/stats-panel.ts`; their provenance/licence remains unverified.
- Gameplay sound effects are synthesized from project-authored Web Audio recipes in `js/modules/audio/sfx/patches.ts` and `thrust-loop.ts`. The legacy sample bank, `data/sounds.json` and all 75 legacy recordings have been removed.

## Verification boundary

The manifest tests verify inventory consistency and selected data references. They do not prove browser rendering, screenshot parity, animation timing, visual quality or CDN deployment. Those require browser/runtime evidence.
