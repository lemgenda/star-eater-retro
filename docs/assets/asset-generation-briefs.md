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
raster pack retained for review. The current generic registry deliberately
registers no Modern raster sprite pack; Modern game objects resolve to the
base SVG art. The custom hull SVG, canvas module painters and canvas-drawn
effects still need review against the owner-approved Modern contract. Do not
add or commission more Modern raster art.

### Superseded Stage 10 raster briefs — historical only

The following M-1 to M-5 briefs are retained for traceability. They are
superseded by the current Iconify SVG/CSS-only contract and must not be
executed as raster-art requests.

Historical briefs:

<!-- markdownlint-disable MD013 -->
<!-- markdownlint-disable MD013 MD060 -->
|Id|Placeholder today|Brief|
|---|---|---|
|`ship-layer-<layer>-<1..10>`|Code-drawn modules|M-1|
|`background-arena`|CSS starfield and code grid|M-2|
|`explosion-<small,large>`|Code particles and rings|M-3|
|`collectable-*` (17 drawn)|Today's drawn SVGs|M-4|
|`achievement-*` (10)|Today's pixel badges|M-5|
<!-- markdownlint-enable MD013 MD060 -->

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
The former 49 top-level generic Futuristic sprites were removed in commit
`60775342`. The current nested inventory contains 161 files under
`assets/images/styles/futuristic/` (approximately 32.63 MiB in the Git tree).
Six player/Xmas chassis sheets and 21 boss/enemy sprites are marked active;
the other 134 images remain outside runtime presentation. The 1.5 MiB art-pack
budget remains the recorded owner
decision and the full inventory exceeds it substantially. Do not mark an
asset integrated or a brief complete based on file presence alone.

<!-- markdownlint-disable MD013 MD060 -->
|Id|Placeholder today|Brief|
|---|---|---|
|Player hull and fixed design|Five standard plus Santa 10×6 WebP sheets in `assets/images/styles/futuristic/ships/`|F-1 integrated; verify owner-approved visual output|
|Modular ship layers|Six rows, ten tiers per design|F-2 integrated; verify mounts and all ranks|
|`enemy-*`, `boss-*`|21 nested WebP sprites mapped to game-data logical IDs|F-3 integrated in source; browser visual review and colour-family validation remain open|
|Explosions|Explosion/VFX WebP files exist in the nested inventory; frame metadata needs verification|F-4 not integrated; inspect frame layout, timing and reduced-motion behavior|
|Skill effects|Nested boss/enemy/player VFX files exist; the 73 VFX/weapon/effect files are not integrated|F-5 not integrated; classify major vs small transient effects and wire with tests|
|Background and spawnable objects|27 nested background/environment images exist; not integrated|F-6 not integrated; inspect layouts, compression, contrast and loading budget|
<!-- markdownlint-enable MD013 MD060 -->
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
- **F-3, enemies and bosses.** Five boss and 16 enemy WebP sprites from the
  nested inventory are mapped to logical IDs by the generic Futuristic
  registry. Source integration is present; browser review of facing, scale,
  colour-family semantics and production/sandbox parity remains required.
- **F-4, explosions.** Explosion WebP files are present in the nested VFX
  inventory but are not integrated. Inspect actual dimensions, frame count,
  frame order and transparency before implementing extraction or timing;
  preserve reduced-motion behavior and do not assume a flipbook layout.
- **F-5, skill effects.** The 73 nested boss/enemy/player VFX, projectile and
  weapon-effect files remain
  outside runtime presentation. Verify their actual frame layouts and effect
  mappings. Major or complex effects must use prepared WebP sheets; small
  transient effects may remain CSS/code-generated. Preserve projectile
  readability and test the complete effect lifecycle.
- **F-6, background.** The 27 background/environment images remain outside
  runtime presentation. Inspect their layouts, transparency, composition,
  contrast and loading cost before selecting any for integration.
