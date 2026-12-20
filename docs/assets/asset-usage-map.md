<!-- markdownlint-disable MD013 MD060 -->

# Asset Usage Map

Runtime loading and presentation paths rechecked against main on
2026-12-20. The manifest and complete Git tree were compared; four byte-size
mismatches remain in the ion-burst WebP entries and are tracked separately. The file-level source of truth is `asset-manifest.json`; this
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
  SVGs use source-in tinting; Retro/Modern shaded art uses multiply plus
  destination-in. Futuristic boss/enemy WebP art is already colour-coded and
  is drawn without a second tint.
- **References:** collectable, enemy, boss and achievement IDs come from the
  JSON data files; projectile and player sprite IDs are also used by render
  modules. See each manifest entry's `usageReferences` for the recorded
  code/data references.

### Style-specific sprite sets

The registry resolves these folders only for the active visual style:

| Style | Generic registry files | Runtime folder / status |
| --- | ---: | --- |
| Retro | 49 | `assets/images/styles/retro/` |
| Modern | 0 | Vector base SVGs; legacy 32-WebP pack retained for review only |
| Futuristic | 21 | 5 boss and 16 enemy WebP sprites are mapped from nested paths to logical IDs; other IDs fall back |

The generic registry uses logical IDs to replace base sprites one asset at a
time. Retro uses top-level files. Modern deliberately loads no style-owned raster files; its 32 legacy WebPs are inventory-only and fall back to vector base SVGs. The 49 former top-level Futuristic
logical-ID sprites were removed in commit `60775342`; 5 nested boss images and
16 nested enemy images are now mapped explicitly to their `data/*.json` sprite
IDs. Other Futuristic logical IDs (including projectiles and collectables)
still fall back to base SVG art. This remains a gap against the approved
Futuristic WebP object-art contract.

## Nested Futuristic image inventory — partially integrated

The current recursive inventory contains 161 files under
`assets/images/styles/futuristic/`. Six player/Xmas chassis sheets and 21
boss/enemy sprites are loaded by production and sandbox through shared
Futuristic asset paths. The remaining 134 files are not yet integrated into
runtime presentation. Their groups are:

- 27 background/environment images;
- 25 collectable images;
- 9 HUD sheets/images;
- 73 VFX, projectile, weapon and effect images across boss, enemy, player,
  explosion, beam and seasonal families.

The generic asset registry maps the 21 nested boss/enemy sprites onto the
logical IDs used by game data. Other generic IDs still fall back to base SVGs,
including projectiles and collectables. The dedicated player chassis loader
reads the six chassis sheets from the nested style directory, and the sandbox
points at those same files. The remaining 134 images require individual
metadata, source-integrity, runtime-use and provenance/licence review before
they can be considered production-ready. The manifest currently records
unknown dimensions for 144 files, unknown frame counts for all 161 files,
unknown transparency for 152 files, and unverified licensing for all 161 files.
Known corrupted or striped source sheets must be repaired and re-inspected
before slicing or integration. Exact duplicates remain flagged pending owner
confirmation.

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

- Production loads the six WebP files matched by
  `assets/images/styles/futuristic/ships/player/*.webp` and
  `assets/images/styles/futuristic/ships/xmas/*.webp` through
  `js/modules/render/futuristic-ship-sheets.ts`.
- Five standard designs are supported (Comet, Hunter, Shadow, Striker and
  Thunder), plus the seasonal Santa design.
- Each design is a single top-down 10-column by 6-row sheet. The rows are
  hull, shield, engine, projectile weapon, beam weapon and Ion Core; each
  column is one visual upgrade tier.
- Production and sandbox now load the same six files from the nested style
  directory. The old byte-identical copies under `sandbox/assets/player/`
  and `sandbox/assets/xmas/` remain in the repository but are no longer the
  built-in source for this chassis loader.
- The other nested ship, boss, enemy and VFX images are not consumed by this
  chassis loader; see the inventory-only section above.
- If a preset does not provide a sprite shield, both production and sandbox
  now call the shared canvas `shield()` painter; the former CSS-ring fallback
  has been removed.

## HUD, controls and branding

- HUD and control SVGs are referenced by HTML image elements in
  `index.html`; the sound toggle swaps its on/off image in
  `js/modules/app/settings-presenter.ts`.
- The nine nested Futuristic HUD PNGs are currently inventory-only; the
  shared production HUD and sandbox telemetry do not load them. All nine have
  alpha channels and total 16.71 MiB.
- `hud-elements-game-empty.png` is the gameplay HUD frame atlas for radar,
  sound and shield toggles, pause/play, shield/hull HP, ammo/missile storage,
  laser energy, cooldown rings, lives/stars, score, high score, level and stage.
  `hud-elements-game-fillings.png` supplies the separate bar/ring fills.
- `hud-elements-game-labeled.png` is the matching labeled reference sheet and
  must not be rendered as runtime art.
- `hud-dialogs.png` contains wide and compact dialog/panel frames;
  `hud-dialogs-labeled.png` is its labeled reference sheet.
- `hud-frames.png` is a four-variant frame strip: standard, cyan highlight,
  gold important and red critical.
- `hud-elements-general-labeled.png` maps general UI rank tags, form inputs,
  sliders, checkboxes, button backgrounds and tactical/menu icons. The
  unlabeled `image_1eecbf96.png` corresponds to this general UI family.
  `hud-elements-game.png` is another overlapping unlabeled controls/menu
  atlas; its exact primary/alternate relationship to the general atlas still
  needs coordinate-level verification.
- Dimensions are recorded in the manifest (mostly 1024×1024; two general UI
  atlases are 864×1152 and the frame strip is 1024×250). Atlas coordinates,
  slice definitions, CSS placement and production HUD integration remain open.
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
