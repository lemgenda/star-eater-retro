# Asset Generation Briefs

Briefs for art the presentation styles still need (owner decision D-16:
briefs are written here; the owner supplies or licenses the art). Until
a file exists, the game keeps the placeholder named in each brief, so
nothing is ever missing on screen. When art arrives, put it in
`assets/images/styles/<style>/` under the logical id, add its manifest
entry and update `style-asset-matrix.md` in the same change.

Rules for every brief:

- Original art only; nothing copied from a reference game.
- Greyscale for sprites the game tints (enemies, bosses, the hull,
  projectiles, collectables): the game multiplies the gameplay colour on
  top, so the colour families still tell the enemy kind.
- Top-down, nose to the right (+x), centred on a square canvas with a
  transparent background, the silhouette filling about 90 % of it.
- Hitboxes come from `data/`, never from the art.

## Modern 2D (Stage 10)

Done in v0.49.0: the 31 sprites that were generic icons (player hull,
16 enemies, 5 bosses, 3 projectiles, 6 collectables) and the player
decal have Modern art made by `tooling/sprite-art/render.py` (flat cel
shading, three light bands, clean outline), and the UI uses Exo 2.

Still needed:

| Id                           | Placeholder today           | Brief |
| ---------------------------- | --------------------------- | ----- |
| `ship-layer-<layer>-<1..10>` | Code-drawn modules          | M-1   |
| `background-arena`           | CSS starfield and code grid | M-2   |
| `explosion-<small,large>`    | Code particles and rings    | M-3   |
| `collectable-*` (17 drawn)   | Today's drawn SVGs          | M-4   |
| `achievement-*` (10)         | Today's pixel badges        | M-5   |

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
