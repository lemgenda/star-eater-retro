<!-- markdownlint-disable MD013 MD060 -->

# Asset Usage Map

Runtime map snapshot: 2026-12-20. The file-level source of truth is
`asset-manifest.json`; this document describes what is actually loaded,
what is only inventoried and what remains unverified.

## Sprite Assets

### Base sprite set: `assets/images/design/*.svg`

- **Inventory:** 59 files, including the ten project-owned achievement
  emblems and the shared logical sprite set.
- **Registry:** `js/modules/render/asset-registry.ts` eagerly registers the
  base SVG URLs and registers direct-child style files through separate
  Vite globs.
- **Loading:** `SpriteCache.load(style)` resolves the active style's URLs
  through `AssetRegistry.resolve(style)`, clears old image and tint caches,
  then decodes the resolved sprite set. A style-specific file overrides the
  base file for the same logical ID; IDs without an override fall back to
  the base art.
- **Tinting:** `SpriteCache.get(name, colour, size)` creates and caches a
  canvas raster keyed by sprite, colour and pixel size. Base single-colour
  SVGs use source-in tinting; style-owned shaded artwork uses multiply plus
  destination-in, preserving its light and shadow.
- **References:** collectable, enemy, boss and achievement IDs come from the
  JSON data files; projectile and player sprite IDs are also used by render
  modules. See each manifest entry's `usageReferences` for recorded
  code/data references.

### Generic style-specific sprite sets

| Style | Runtime-specific IDs | Runtime source |
| --- | ---: | --- |
| Retro | 49 | `assets/images/styles/retro/` |
| Modern | 32 | `assets/images/styles/modern/` |
| Futuristic | 44 | Nested enemy/boss and standard collectable artwork |

Modern's 32 WebP files are still loaded today, but they are legacy raster
assets and conflict with the approved Modern SVG/CSS-only contract. They
must be replaced by Iconify SVG or pure CSS and removed from the active
registry. Futuristic maps 21 enemy/boss sprites and 23 standard collectables
from explicit nested paths to their stable logical IDs. SpriteCache keeps
those pre-coloured style-owned sprites on their authored palettes; other
Futuristic logical IDs, including projectiles, still fall back to base art.

## Nested Futuristic Asset Collection

- **Inventory:** 155 files, 67.57 MiB, under
  `assets/images/styles/futuristic/`: 42 backgrounds/environment assets,
  23 standard collectables, eight extras, nine HUD atlases and 73 ship,
  enemy, boss and effect assets.
- **Player sheets:** six top-down WebP sheets (Comet, Hunter, Shadow,
  Striker, Thunder and Santa) are loaded by production and sandbox from the
  same canonical directory. `data/ship-appearance.json` stores paths under
  `ships/player/` and `ships/xmas/`.
- **Enemy and boss hulls:** 16 enemy variants and five boss sprites are
  mapped to stable logical IDs in `js/modules/render/asset-registry.ts`.
  `EntityPresenter` applies the top-down Futuristic orientation offset;
  style-owned Futuristic artwork keeps its authored colour palette.
- **Collectables:** the 23 standard gameplay collectables in
  `data/game.json` map to `collectables/*.webp` through an explicit
  allowlist. The two seasonal-only files are intentionally excluded pending
  the event rules.
- **Backgrounds:** `js/modules/ui/parallax.ts` composes six unique base
  tiles on each level. The Stars layer covers every tile; Gas and Galaxy
  Objects are independently assigned to one through six tiles. Two
  spawnable-object atlases supply the Galaxy Objects layer.
- **Production and sandbox ships:** `js/modules/render/futuristic-ship-sheets.ts`
  and `sandbox/starship-sandbox.html` resolve the same configured chassis
  paths. The sheet layout is ten columns by six rows.
- **HUD:** `FuturisticHudAtlasRenderer` currently paints the primary
  in-game frames, topbar controls and dialog frame artwork behind semantic
  DOM. Fill masks, cooldown rings, power buttons and general modal controls
  remain unintegrated; visual crop/layout validation is still in progress.
- **Not yet mapped:** 58 Futuristic files remain marked `needs_review`.
  They include extras, HUD sheets and nested VFX. Fifteen legacy non-WebP backgrounds and five superseded VFX paths have
  no current runtime references and are retained as `unused`. Their presence in the manifest does not imply production loading.
- **Budget:** the current folder is 67.57 MiB, exceeding the legacy 1.5 MiB
  budget. Owner approval or a measured compression plan is required.

## Achievement Badge Icons

- The ten in-game achievement emblems under
  `assets/images/design/achievement-*.svg` are part of the sprite registry
  and are project-owned.
- The separate 32-file set under `assets/images/badge-icons/` is loaded by
  the eager Vite glob in `js/modules/ui/stats-panel.ts`. The stats panel
  maps an achievement icon ID to its SVG URL and displays it as an image.
- The provenance/licence for those 32 badge icons is not recorded. They are
  marked `needs-licence` in the manifest and require owner confirmation or
  replacement. This is separate from the ten project-owned in-game emblems.

## HUD, Controls and Branding

- Production gameplay HUD is DOM-driven in `js/modules/ui/hud.ts`, with
  HTML elements and SVG file icons supplied by `index.html`.
- Retro's approved contract is canvas-first; the current DOM HUD is a
  documented implementation gap, not a completed canvas HUD.
- Modern's approved HUD is HTML/CSS with Iconify SVG icons; no raster art
  should be introduced.
- Futuristic requires prepared image elements for every HUD component,
  including buttons, meters, counters, panels and modal controls. The primary
  frame atlas, topbar controls and dialog frame are wired; fills, cooldowns,
  power buttons and general modal controls remain open.
- Branding files are referenced by document metadata, app UI and supporting
  account/legal surfaces. Their individual references are listed in the
  manifest. Decorative HUD images must retain accessible text labels.

## Fonts

- Press Start 2P is used for the Retro/pixel presentation and documentation
  surfaces; its latin and latin-ext WOFF2 files are declared in the CSS.
- Exo 2 is the UI family for Modern and Futuristic. Its weights and subsets
  are declared in `css/components/font-exo-2.css`.
- The readable-font preference switches applicable UI text to the system
  readable face through the `--font-readable` token.

## Recorded Sound Effects

- **Inventory:** 25 sound stems, each in Opus, AAC/M4A and MP3 (75 files).
- **Map:** `data/sounds.json` defines supported sound IDs, file stems,
  gain/voice limits and the format ladder.
- **Loader:** `js/modules/audio/sfx/sample-bank.ts` bundles all formats with
  a Vite glob, chooses the first browser-supported format in the configured
  ladder (Opus, M4A, MP3), fetches and decodes that format.
- **Fallback:** `js/modules/audio/sfx/patches.ts` defines synthesised patches
  for every sound ID. A missing, loading or failed recording uses its patch.
- The recorded files have no licence/provenance evidence; all 75 remain an
  owner review item. This is a provenance issue, not a determination of
  infringement.

## Synthesised Music and Effects

- Music is generated by the Web Audio music engine from `data/music.json`
  and the modules under `js/modules/audio/music/`; it does not depend on
  recorded music files.
- Synthesised sound-effect patches are in
  `js/modules/audio/sfx/patches.ts`.
- Thrust-loop synthesis and audio routing are implemented in the SFX audio
  modules. See the source modules for scheduling and playback details.

## Code-Drawn Gameplay Presentation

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

## By Game Mode

Campaign and Endless share the core sprite, ship, enemy, boss, projectile,
HUD, badge, branding and audio systems. Endless additionally exposes its
progression-dependent collectables and modular ship upgrades; availability
is driven by game configuration and progression logic, not by whether an
asset file is bundled.
