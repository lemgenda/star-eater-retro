# Asset Generation Briefs

Historical and active briefs for presentation-style art and implementation
gaps. Raster art is supplied or licensed by the owner; Modern is governed by
the newer Iconify-SVG-or-pure-CSS contract below. Do not create raster assets
for Modern. For an active raster brief, use the style-specific asset path,
add its manifest entry and update `style-asset-matrix.md` in the same change.

Rules for active raster-art briefs (Retro/Futuristic where applicable):

- Original art only; nothing copied from a reference game.
- Greyscale for sprites the game tints (enemies, bosses, the hull,
  projectiles, collectables): the game multiplies the gameplay colour on
  top, so the colour families still tell the enemy kind.
- Top-down, nose to the right (+x), centred on a square canvas with a
  transparent background, the silhouette filling about 90 % of it.
- Hitboxes come from `data/`, never from the art.

## Modern 2D — current contract and legacy assets

The 32 WebP files under `assets/images/styles/modern/` are a legacy Stage 10
raster pack and are still mapped by the generic registry. They are not
compliant with the current owner-approved Modern contract: all ship
components and game objects must use Iconify SVG or pure CSS, with no
additional raster images. The custom hull SVG, canvas module painters and
canvas-drawn effects also need review against that contract. Replacing these
paths is an open A1 task; do not add or commission more Modern raster art.

### Superseded Stage 10 raster briefs — historical only

The following M-1 to M-5 briefs are retained for traceability. They are
superseded by the current Iconify SVG/CSS-only contract and must not be
executed as raster-art requests.

Historical briefs:

<!-- markdownlint-disable MD013 -->
|Id|Placeholder today|Brief|
|---|---|---|
|`ship-layer-<layer>-<1..10>`|Code-drawn modules|M-1|
|`background-arena`|CSS starfield and code grid|M-2|
|`explosion-<small,large>`|Code particles and rings|M-3|
|`collectable-*` (17 drawn)|Today's drawn SVGs|M-4|
|`achievement-*` (10)|Today's pixel badges|M-5|

- **M-1, ship layers.** Five layers (engine, beam weapon, projectile
  weapon, shield emitter, decal) in ten variations each, drawn on the
  Modern hull at the mount points of `MOUNT_TABLES.modern`
  (`js/modules/render/ship-mounts.ts`, drawn in
  `docs/architecture/modular-ship-mounts.svg`). Each variation reads as
  a step up from the last: bigger housing, more barrels, brighter
  emitters. Greyscale, 128 x 128, same scale and camera as the hull.
- **M-2, background.** A deep-space backdrop, 1280 x 720 and a 2560 x
  1440 version, dark enough that every HUD graphic keeps 3:1 contrast
  and every enemy colour family stays distinct on it. No bright stars
  where enemies spawn most (the edges). A still image; any motion comes
  from the existing starfield and honours Reduce motion.
- **M-3, explosions.** Two flipbooks, 8 frames each at 12 frames a
  second: a small one for enemies (128 x 128 per frame) and a large one
  for bosses (256 x 256). White-hot core to transparent smoke, with no
  frame brighter than the one before after frame 2, so no flash
  sequence exceeds 3 flashes a second.
- **M-4, drawn collectables.** The 17 collectables drawn in this
  repository (Alien Laser to Welding Set) restyled to match the Modern
  sprites: flat cel shading, clean outline. Greyscale, 128 x 128.
- **M-5, badges.** The 10 achievement badges as flat Modern emblems,
  128 x 128, in full colour (badges are not tinted), each readable at
  32 x 32 in the hangar.

## Futuristic 3D (Stage 11)

The current Futuristic player chassis implementation uses five standard
designs (Comet, Hunter, Shadow, Striker and Thunder) plus seasonal Santa.
Each is a single top-down WebP sheet with ten upgrade columns and six
modular rows. Production and sandbox load them from
`assets/images/styles/futuristic/ships/player/` and `ships/xmas/`.
Byte-identical copies remain under `sandbox/assets/`.
The 49 former top-level generic Futuristic sprites were removed in commit
`60775342`, so generic entities now fall back to base SVGs. A separate
108-file nested inventory was added under `assets/images/styles/futuristic/`
(65.76 MiB: PNG/JPEG/WebP backgrounds, HUD, extras, ship art and VFX).
The six player/Xmas chassis sheets are now used by production and sandbox.
The other 81 nested images have no discovered gameplay references. Their
source, licence, dimensions, transparency, animation metadata and intended
mappings remain under review. The previous 1.5 MiB art-pack budget is still
recorded, and the new inventory exceeds it by approximately 43.8×. Do not
mark the new art integrated or F-3/F-4/F-5/F-6 complete based on file presence
alone.

|Id|Placeholder today|Brief|
|---|---|---|
|Player hull and fixed design|Five standard plus Santa 10×6 WebP sheets in `assets/images/styles/futuristic/ships/`|F-1 integrated; verify owner-approved visual output|
|Modular ship layers|Six rows, ten tiers per design|F-2 integrated; verify mounts and all ranks|
|`enemy-*`, `boss-*`|21 nested WebP sprites mapped to game-data logical IDs|F-3 integrated in source; browser visual review and colour-family validation remain open|
|Explosions|Six nested WebP files exist; frame metadata unknown|F-4 not integrated; inspect frame layout, timing and reduce-motion behavior|
|Skill effects|Nested boss/enemy/player VFX files exist; not referenced|F-5 not integrated; classify major vs small transient effects and wire with tests|
|Background|17 nested background images exist; not referenced|F-6 not integrated; inspect atlas layouts, compression, contrast and loading budget|
<!-- markdownlint-enable MD013 -->

- **F-1, hull.** Implemented as five standard designs plus seasonal Santa
  in single top-down WebP sheets loaded by `FuturisticShipSheets` and
  `PlayerPainter`. The production renderer selects the account's fixed
  design; it does not recolour the sheets.
- **F-2, ship layers.** Implemented by the six sheet rows (hull, shield,
  engine, projectile weapon, beam weapon and ion core), each with ten
  visual tiers. The renderer maps the run's component/mastery state to
  the row and column. The ship mount table remains a shared anchor model;
  final visual alignment still requires owner review against approved art.
- **F-3, enemies and bosses.** The new nested inventory contains enemy and
  boss WebP art, but the current generic registry does not load it and no
  runtime references were found. Map file names to actual `data/` entity
  IDs, preserve colour-family semantics and wire each asset to the production
  and sandbox presenters before marking this brief integrated.
- **F-4, explosions.** Six explosion WebP files now exist under
  `ships/vfx/explosions/`, but their frame count, dimensions and animation
  timing are unverified. Inspect the files before assuming they are flipbooks;
  then implement the correct frame extraction, 83 ms timing and Reduce Motion
  behavior only if their actual layout supports it.
- **F-5, skill effects.** New nested boss/enemy/player VFX assets are present,
  but their actual frame layouts and effect mappings are unverified. Major or
  complex effects must use prepared WebP sheets; small transient effects may
  remain CSS/code-generated. Preserve projectile readability and test the
  complete effect lifecycle.
- **F-6, background.** A dark deep-space plate, 1280 x 720 and 2560 x
  1440, whose brightest point stays darker than the brightest star of
  the dimmed starfield, so nothing reaches projectile brightness.
