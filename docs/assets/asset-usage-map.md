# Asset Usage Map

Runtime loading and presentation paths rechecked against the source on
2026-12-24 (v0.56.0). The file-level source of truth is `asset-manifest.json`;
this document describes how those files are loaded, selected and drawn.

## Sprite assets

### Base sprite set: `assets/images/design/*.svg`

- **Inventory:** 49 files, the shared logical sprite set.
- **Registry:** `js/modules/render/asset-registry.ts` eagerly registers the
  base SVG URLs and registers style-specific files through separate Vite
  globs.
- **Loading:** `SpriteCache.load(style)` resolves the active style's URLs
  through `AssetRegistry.resolve(style)`, clears old image and tint caches,
  then decodes the resolved sprite set. A style-specific file overrides the
  base file for the same logical ID; IDs without an override fall back to the
  base art.
- **Tinting:** `SpriteCache.get(name, colour, size)` creates and caches a canvas
  raster keyed by sprite, colour and pixel size. Base single-colour SVGs use
  source-in tinting; shaded greyscale art uses multiply plus destination-in.
  Futuristic's own WebP art is already colour-coded and is drawn without a
  second tint; a base SVG that Futuristic falls back to is tinted.
- **Runtime form:** the source file is an SVG or WebP, but the game never draws
  it directly. `get()` paints the decoded image on a small canvas, tints it
  where needed and returns that canvas, in all three styles. An SVG sprite is
  therefore a raster image by the time it is on screen, at the size it is drawn.
  The arena then copies it with `drawImage`.
- **References:** collectable, enemy and boss IDs come from the
  JSON data files; projectile and player sprite IDs are also used by render
  modules. See each manifest entry's `usageReferences` for the recorded
  code/data references.

### Style-specific sprite sets

The registry loads style-owned sprites only for the active visual style:

- **Retro: none.** Collectables, shots, enemies and bosses are bitmaps in the
  code (`retro-collectables.ts`, `retro-projectiles.ts`, `retro-units.ts`).
  `assets/images/styles/retro/` holds backgrounds only.
- **Modern: none.** Objects use the base SVG files, drawn through `SpriteCache`
  as canvas rasters, not as live SVG. The former 32-file WebP pack is no longer
  in the tree. The four outline SVGs in `modern/collectables/` are masks of the
  part buttons in the drawn hangars; the game loads the solid ones in
  `modern/collectables/solid/` and the shots in `modern/projectiles/`
  (`js/modules/render/modern-sprites.ts`).
- **Futuristic: 50.** Five boss, 16 enemy and 23 collectable WebP sprites are
  mapped from nested paths to the logical IDs in `data/*.json`, and four boss
  projectiles to projectile IDs. `futuristic-projectile-art.ts` lays the solid
  body of each projectile image on its hit circle. Two explosion strips are
  played by `blast-presenter.ts`. The 49 former top-level sprites were removed
  in commit `60775342`.

Enemy shots and beams have the colour of the ship that fires them
(`projectileArt` and `futuristic-beam-art.ts`). A projectile sheet alternates
two frames in flight; `blast-presenter.ts` plays its other four on a hit. Every
other logical ID falls back to the base SVG. That remains a gap against the
approved Futuristic WebP object-art contract.

### Other drawing paths

- **Modern hull:** `player-painter.ts` builds an SVG in code, loads it as an
  image and draws it on the arena canvas. The ship modules are canvas painters.
- **Retro ship:** pixels made in code from the parts of the Modern ship
  (`retro-ship-pixels.ts`), with no image file.
- **Futuristic player ships:** the WebP sheets are decoded to a canvas by
  `futuristic-ship-sheets.ts` and drawn one cell at a time.
- **Modern effects layer:** five effects are live SVG over the canvas in
  production. Four are SVG shapes. The boss wreck is an SVG `image` element that
  holds a raster copy of the boss sprite.
- **Backgrounds, menus and most HUD icons:** drawn by the browser as CSS or page
  images, not through `SpriteCache`.

## Style backgrounds

`js/modules/ui/parallax.ts` loads the tiles in `background/tiled/` and picks one
random space object from `background/spawnable-objects/` for each object cell.
All three styles use it, each with its own files, as CSS background images. The
page fills all three sets for each level and CSS shows only the active style.
The Modern tiles and objects are WebP files, an approved exception to the
SVG/CSS-only rule (`docs/architecture/style-contract.md`, Section 1).

The existing Retro background has 24 tiles (12 base, four star, four gas and
four galaxy tiles) and 18 space objects. These facts about it are separate:

- **Runtime use:** all 42 files are available to the game, and it picks some at
  random for each level.
- **Manifest status:** all 42 are `active`.
- **Origin:** the manifest records the tiles as project-generated; they have no
  record in the provenance register. The space objects are `unverified`.
- **Licence:** the manifest records the tiles as `project-owned`; the space
  objects have no recorded licence. Neither entry is legal clearance.
- **Visual review:** none is recorded.
- **Owner approval:** the approved Retro contract does not mention background
  images, and no approval of a redesign or of replacement tiles is recorded. The
  existing background stays until the owner supplies or approves a replacement.

## Futuristic images that the game does not show

`assets/images/styles/futuristic/` holds 299 files. The game loads the six
chassis sheets, the 21 boss and enemy sprites, the 18 space objects, the 25
background tiles, 25 collectables, 12 projectile sheets, eight enemy beams, four
player beams, six ion bursts, two explosion strips, 13 boss effects, 48 HUD
elements, two mode icons, five mission icons, 25 hangar images, the 40 pictures
of the cockpit (the background, 37 button images and two switches), the two shapes
of the logo and the popup frame: 263 files. The other 36 are not shown:

- all 26 icon button images in `hud/icon-buttons/`: the console of the cockpit has
  buttons of its own (v0.82.0), and the green windows have words on their
  buttons (v0.85.0);
- five pieces of the old windows in `hud/hud-elements/`: `important-hover`,
  `main-modal-window`, `main-modal-window-close`, `slider` and `textbox`
  (v0.85.0);
- five icons of later game modes.

In `modern/hud/icon-buttons/`, seven drawings are unused since v0.85.0:
`continue`, `finish-game`, `load-game`, `replay`, `reset`, `resume` and
`save-game`. The owner decides about all of these files.

Files that nothing used were deleted on 2026-12-26 at the request of the owner,
who has a copy. The git history keeps them too.

### Boss effects

`js/modules/render/futuristic-boss-art.ts` plays them, and they are loaded when
a boss that uses them appears. A sheet has six frames: warning, attack, and one
frame that fades out in 0.4 s after the attack. The frames of the attack last as
long as the attack itself.

| Effect | Warning | Attack | Use |
| --- | --- | --- | --- |
| `vfx_orbital_strike` | 1-2 | 3-5 | Orbital strike, one per width of the lane |
| `vfx_machine_laser_grid` | 1 | 2-5 | Laser grid lanes |
| `vfx_biohazard_toxic_cloud` | 1-2 | 3-5 | Toxic clouds |
| `vfx_biohazard_acid_puddle` | 1 | 2-4 | Acid rain |
| `vfx_cosmic_void_blast` | 1-3 | 4-5 | Void blast |
| `vfx_cosmic_black_hole` | 1 | 2-5 | Black hole |
| `vfx_reaper_sweep_beam` | none | strip | Both sides of the reaper sweep |
| `vfx_cosmic_ray` | none | strip | Cosmic ray |
| `vfx_machine_rotating_lasers` | none | arm of frame 4 | Rotating lasers |
| `vfx_death_spiral` | none | 5, turning | Behind the boss in the death spiral |
| `vfx_biohazard_summon_pod` | 1-5 | none | Arrival of a summoned enemy |
| `vfx_cosmic_reality_warp` | none | 1-6 in 0.9 s | Around the ship at a warp |
| `vfx_cosmic_eye` | none | single | The eyes of the black hole |

The tentacle whip has no prepared art and keeps its drawn shape.

Each needs a provenance and licence review before it can be considered
production-ready. The manifest records the
measured dimensions and transparency of all 283 files, and the frame counts of
the VFX files, but no licence for any of them. The VFX sheets were inspected
at source resolution on 2026-12-24: strips have six square frames, beam sheets
ten rows of 128 px, and no sheet has an opaque background. Exact duplicates stay
in place pending owner confirmation.

## Achievement badge icons

- The 32-file set under `assets/images/badge-icons/` is loaded by
  the eager Vite glob in `js/modules/ui/stats-panel.ts`. The stats panel
  maps an achievement icon ID to its SVG URL and displays it as an image.
- They are icons by Delapouite from Game-icons.net (CC BY 3.0), compared with
  the originals on 2026-12-26 and credited in the game.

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
  directory. The old copies under `sandbox/` have been removed.
- The other nested ship, boss, enemy and VFX images are not consumed by this
  chassis loader; see the section above.
- If a preset does not provide a sprite shield, both production and sandbox
  now call the shared canvas `shield()` painter; the former CSS-ring fallback
  has been removed.

## HUD, controls and branding

- HUD and control SVGs are referenced by HTML image elements in
  `index.html`; the sound toggle swaps its on/off image in
  `js/modules/app/settings-presenter.ts`.
- `futuristic/hud/hud-elements/` holds the HUD as single WebP files: bars and
  fills, pips, slots, rank tags, form controls, popups and toggles.
  `futuristic/hud/hud-icons/` and `modern/hud/hud-icons/` hold the game-mode
  icons and the Survival mission icons, and the Futuristic one also the rank icons
  (`css/components/rank-tag.css`); `css/components/hud-modern.css` uses the Modern
  ones as masks. `css/components/hud-futuristic.css` puts 34 of the
  elements on the panels, counters, meters, dials and buttons of the Futuristic
  style; `js/modules/ui/modern-hud-icons.ts` swaps the
  HUD icons per style.
- The icons of the console are mapped by `css/components/icons-modern.css` in
  Modern and `css/components/cockpit-futuristic-buttons.css` in Futuristic.
- The logo of the start screen comes from
  `js/modules/ui/cockpit/cockpit-logo.ts`: two files each for Modern and
  Futuristic in `logo/`; `js/modules/render/retro-logo.ts` draws the one of Retro.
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
- The owner confirmed that ChatGPT generated the recordings. No generation
  record or licence is recorded; all 75 remain an owner review item. This is not
  a determination of infringement.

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

- Presentation: Arena background, hatching, beams, hazards and radar
  - Main implementation: `js/modules/render/renderer.ts`
- Presentation: Player shots and Nose Beam
  - Main implementation: `js/modules/render/renderer.ts`
- Presentation: Modular ship layers and their variations
  - Main implementation: `js/modules/render/ship-layers.ts`,
    `ship-module-painter.ts`
- Presentation: Ship mount locations
  - Main implementation: `js/modules/render/ship-mounts.ts`
- Presentation: Shield, aura and afterimages
  - Main implementation: `js/modules/render/player-painter.ts`,
    `ship-light-painter.ts`
- Presentation: Exhaust flame
  - Main implementation: `js/modules/render/exhaust.ts`
- Presentation: Explosions, bursts, screen shake and pickup flight
  - Main implementation: `js/modules/render/effects.ts`
- Presentation: Collectable blink and glow
  - Main implementation: `js/modules/render/collectable-painter.ts`; in Modern
    `js/modules/render/modern-glow-views.ts`
- Presentation: Rare markers and the survival mission ring
  - Main implementation: `js/modules/render/arena-cues.ts`
- Presentation: HUD, menus and dialogs
  - Main implementation: `index.html`, `css/components/`
- Presentation: Retro HUD values on canvas
  - Main implementation: `js/modules/render/retro-hud-layer.ts`
- Presentation: Modern purple wave, ion ring, boss glow, transition ring, wrecks
  - Main implementation: `js/modules/render/modern-effects-layer.ts`

## By game mode

Campaign and Survival share the core sprite, ship, enemy, boss, projectile,
HUD, badge, branding and audio systems. Survival additionally exposes its
progression-dependent collectables and modular ship upgrades; the actual
availability of an item is driven by game configuration and progression
logic, not by whether its asset file is bundled.
