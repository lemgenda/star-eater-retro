<!-- markdownlint-disable MD013 MD060 -->

# Asset Usage Map

Runtime map snapshot: 2026-12-19. The file-level source of truth is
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

| Style | Direct files | Runtime folder |
| --- | ---: | --- |
| Retro | 49 | `assets/images/styles/retro/` |
| Modern | 32 | `assets/images/styles/modern/` |
| Futuristic | 0 | `assets/images/styles/futuristic/` |

The registry's Vite glob is direct-child only, not recursive. Modern's 32
WebP files are still loaded today, but they are legacy raster assets and
conflict with the approved Modern SVG/CSS-only contract. They must be
replaced by Iconify SVG or pure CSS and removed from the active registry.
Futuristic's zero direct files means generic Futuristic IDs currently fall
back to the base sprite set; the nested Futuristic collection is not loaded
by this registry.

## Nested Futuristic Asset Collection

- **Inventory:** 108 files, 65.76 MiB, under
  `assets/images/styles/futuristic/`: 17 backgrounds, 17 HUD/radar and
  supporting-extra files, and 74 ship/enemy/boss/projectile/effect files.
- **Player sheets:** six top-down WebP sheets (Comet, Hunter, Shadow,
  Striker, Thunder and seasonal Santa) are loaded by production and sandbox
  from the same canonical directory. `data/ship-appearance.json` stores
  paths under `ships/player/` and `ships/xmas/`.
- **Production:** `js/modules/render/futuristic-ship-sheets.ts` resolves
  `assets/images/styles/futuristic/ships/player/*.webp` and
  `ships/xmas/*.webp`; the sheet layout is ten columns by six rows.
- **Sandbox:** `sandbox/starship-sandbox.html` resolves the same configured
  paths through `../assets/images/styles/futuristic/`. It retains a separate
  processed-image cache and fallback path.
- **Not yet mapped:** the remaining 102 files comprise 101 entries marked
  `needs_review` and one exact duplicate. Background, HUD, extras,
  enemy/boss, projectile and effect assets must each be traced to a real
  consumer or explicitly classified as unused. The manifest does not imply
  that they are loaded.
- **Budget:** the current folder is 65.76 MiB, exceeding the legacy 1.5 MiB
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
  including buttons, meters, counters, panels and modal controls. The nested
  Futuristic HUD assets are catalogued but not yet wired into the production
  HUD.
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
