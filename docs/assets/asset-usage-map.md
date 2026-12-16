<!-- markdownlint-disable MD013 MD060 -->

# Asset Usage Map

Runtime loading and presentation paths verified against the branch source on
2026-12-16. The file-level source of truth is `asset-manifest.json`; this
document describes how those files are loaded, selected and drawn.

## Sprite assets

### Base sprite set: `assets/images/design/*.svg`

- **Inventory:** 59 files, including the ten project-owned achievement
  emblems and the shared logical sprite set.
- **Registry:** `js/modules/render/asset-registry.ts` eagerly registers the
  base SVG URLs and registers style-specific files through separate Vite
  globs.
- **Loading:** `SpriteCache.load(style)` resolves the active style's URLs
  through `AssetRegistry.resolve(style)`, clears old image and tint caches,
  then decodes the resolved sprite set. A style-specific file overrides the
  base file for the same logical ID; IDs without an override fall back to the
  base art.
- **Tinting:** `SpriteCache.get(name, colour, size)` creates and caches a
  canvas raster keyed by sprite, colour and pixel size. Base single-colour
  SVGs use source-in tinting; style-owned shaded artwork uses multiply plus
  destination-in, preserving its light and shadow.
- **References:** collectable, enemy, boss and achievement IDs come from the
  JSON data files; projectile and player sprite IDs are also used by render
  modules. See each manifest entry's `usageReferences` for the recorded
  code/data references.

### Style-specific sprite sets

The registry resolves these folders only for the active visual style:

| Style | Files | Runtime folder |
| --- | ---: | --- |
| Retro | 49 | `assets/images/styles/retro/` |
| Modern | 32 | `assets/images/styles/modern/` |
| Futuristic | 49 | `assets/images/styles/futuristic/` |

The sets contain style-specific enemies, bosses, projectiles, collectables,
player-ship art and enemy-weapon artwork as recorded in the manifest. The
registry uses the logical filename (without extension) to replace the base
sprite one asset at a time. Missing style-specific IDs fall back to the base
set, so an incomplete style pack does not create missing sprites.

## Achievement badge icons

- The ten in-game achievement emblems under
  `assets/images/design/achievement-*.svg` are part of the sprite registry
  and are project-owned.
- The separate 32-file set under `assets/images/badge-icons/` is loaded by
  the eager Vite glob in `js/modules/ui/stats-panel.ts`. The stats panel
  maps an achievement icon ID to its SVG URL and displays it as an image.
- The provenance/licence for those 32 badge icons is not recorded. They are
  marked `needs-licence` in the manifest and require owner confirmation or
  replacement. This is separate from the ten project-owned in-game emblems.

## Futuristic player ship sheets

- Production loads the PNG files in `sandbox/assets/*.png` through
  `js/modules/render/futuristic-ship-sheets.ts`; this separate sandbox
  directory is not included in the 325-file `assets/` manifest total.
- Four fixed designs are supported: White/Gunmetal, Black/Gold,
  Blue/Orange and Cherry/Chrome.
- Each design has top-down, left-bank and right-bank views (12 production
  sheets total). A sheet contains ten columns (visual upgrade tiers) and six
  rows: hull, shield, engine, projectile weapon, beam weapon and ion core.
- The loader decodes a selected design's three views, removes transparent
  background pixels, calculates the occupied grid and per-cell centres, then
  draws the selected row/column through `drawFuturisticSheetLayer`.
- Sheet orientation is applied to the hull element; the Black shield's
  separate 180-degree correction is handled independently.

## HUD, controls and branding

- HUD and control SVGs are referenced by HTML image elements in
  `index.html`; the sound toggle swaps its on/off image in
  `js/modules/app/settings-presenter.ts`.
- Branding files are referenced by the document metadata, app UI and
  supporting account/legal surfaces. Their individual references are listed
  in the manifest.
- Decorative HUD images use text labels for their meaning; they do not
  replace the accessible text.

## Fonts

- Press Start 2P is used for the Retro/pixel presentation and documentation
  surfaces; its latin and latin-ext WOFF2 files are declared in the CSS.
- Exo 2 is the UI family for Modern and Futuristic. Its weights and subsets
  are declared in `css/components/font-exo-2.css`.
- The readable-font preference switches applicable UI text to the system
  readable face through the `--font-readable` token.

## Recorded sound effects

- **Inventory:** 25 sound stems, each in Opus, AAC/M4A and MP3 (75 files).
- **Map:** `data/sounds.json` defines the supported sound IDs, file stems,
  gain/voice limits and format ladder.
- **Loader:** `js/modules/audio/sfx/sample-bank.ts` bundles all formats with
  a Vite glob, chooses the first browser-supported format in the configured
  ladder (Opus, M4A, MP3), fetches and decodes that format.
- **Fallback:** `js/modules/audio/sfx/patches.ts` defines synthesised patches
  for every sound ID. A missing, loading or failed recording uses its patch.
- The recorded files have no licence/provenance evidence in the manifest;
  all 75 remain an owner review item. This is a provenance issue, not a
  determination of infringement.

## Synthesised music and effects

- Music is generated by the Web Audio music engine from `data/music.json`
  and the modules under `js/modules/audio/music/`; it does not depend on
  recorded music files.
- Synthesised sound-effect patches are in
  `js/modules/audio/sfx/patches.ts`.
- Thrust-loop synthesis and audio routing are implemented in the SFX audio
  modules. See the source modules for scheduling and playback details.

## Code-drawn gameplay presentation

These elements are produced by render code rather than individual image
files. Their style treatment is implemented by the renderer and painter
modules:

| Presentation | Main implementation |
| --- | --- |
| Arena background, hatching, beams, hazards and radar | `js/modules/render/renderer.ts` |
| Player shots and Nose Beam | `js/modules/render/renderer.ts` |
| Modular ship layers and their variations | `js/modules/render/ship-layers.ts`, `ship-module-painter.ts` |
| Ship mount locations | `js/modules/render/ship-mounts.ts` |
| Shield, aura and afterimages | `js/modules/render/player-painter.ts` |
| Exhaust flame | `js/modules/render/exhaust.ts` |
| Explosions, bursts, screen shake and pickup flight | `js/modules/render/effects.ts` |
| Collectable blink and glow | `js/modules/render/collectable-painter.ts` |
| Rare markers and Endless fallback cues | `js/modules/render/arena-cues.ts` |
| HUD, menus and dialogs | `index.html`, `css/components/` |

## By game mode

Campaign and Endless share the core sprite, ship, enemy, boss, projectile,
HUD, badge, branding and audio systems. Endless additionally exposes its
progression-dependent collectables and modular ship upgrades; the actual
availability of an item is driven by game configuration and progression
logic, not by whether its asset file is bundled.
