# Futuristic 3D Art Direction

The look of the Futuristic style, taken from the owner's reference sheet
`references/futuristic-style-sheet.webp`. The owner also named
`Futuristic3D.jpg`; that file is still not in the repository, and the sheet
stands in for it. Every Futuristic asset, made by a tool or by an artist,
follows this page.

## Look

- **Materials.** Painted gunmetal plates with panel seams, a satin
  sheen from top to bottom, darker recessed vents, and a few polished
  edges that catch a specular highlight. No rust, no dirt.
- **Light.** One key light from the upper left (direction -0.55, -0.65,
  0.52 in sprite space, as `LIGHT` in `tooling/sprite-art/render.py`),
  soft and warm-neutral, plus a dark rim where the silhouette meets
  space. No light comes from the lower right.
- **Emissive accents.** Cockpits, vents, engine cores and weapon tips
  glow, with a short bloom past the hull. On the sheet they are cyan,
  green and violet; in the game they are white-hot in the greyscale
  sprite, so the gameplay colour tints them (see Combat readability).
- **Camera.** Straight top-down orthographic, nose to the right (+x).
  No perspective and no tilt, so a sprite can rotate to any facing.
- **Scale.** One sprite pixel is 0.1875 arena units for the hull (256 px
  for the 48-unit ship); enemies and collectables share that density,
  bosses use 384 px. The silhouette fills about 90 % of the canvas;
  the rest is room for bloom.
- **Silhouettes.** Player ships are sleek fighters with swept wings and
  twin engine pods; enemies are angular alien craft; bosses are heavy
  warships. The sheet's insect-like enemies and its boss names are not
  adopted: each sprite keeps its id, its shape in `designs.py` and its
  name in `data/`.

## Ship Parts

Every part (engine, weapons, shield emitter, decal) is rendered with the
same camera, light and scale as the hull, on the same 256 px canvas,
and lines up with the mount table in
`js/modules/render/ship-mounts.ts` (`docs/architecture/modular-ship.md`,
Section 2). Since v0.50.0 that table is fitted to the hull design every
style draws, and `tests/unit/futuristic-style.test.ts` checks that each
mount point lies on the hull.

## How It Is Made

- **Pre-rendered, no 3D engine.** Every sprite is a prepared WebP image. The owner
  supplies the art; the first set, made by `tooling/sprite-art/render.py`, is no
  longer in use.
- **Full colour.** Enemies, bosses and collectables carry their own colours and
  are not tinted. Only the base SVG files that stand in for a missing image are.
- **Animation** is a sheet of equal frames. Small transient effects may be drawn
  by CSS or code under the style contract
  (`docs/architecture/style-contract.md`).
- **New files** go to the matching folder under
  `assets/images/styles/futuristic/`, with a manifest entry in the same change.

## Budget and Loading

- **Budget: 15 MiB** for the Futuristic files the game uses, set by the owner on
  2026-12-24. `tests/unit/futuristic-style.test.ts` fails above it. Current
  totals are in `README.md` here.
- **Hangar films: 5.7 MB** for the six files in `assets/video/hangar/`, from the
  owner's approval of 2026-12-25. A film is 960 x 540, H.264, 24 frames per
  second, without sound, one loop of 10 seconds with a single keyframe: more
  keyframes show as a pulse.
- **Films of the cut scenes: 8.5 MB** for the 18 files in
  `assets/video/scenes/`: 1280 x 720, H.264, 24 frames per second, without
  sound, 5.2 seconds. Each is fetched only when its scene is near. The owner
  chose the smallest of three qualities on 2026-12-26: x264 at CRF 32.
- **Film before the start screen: 1.25 MB** for `assets/video/opening.mp4`:
  1280 x 720, H.264 at CRF 32, 24 frames per second, without sound, 8 seconds.
- **Loading.** Which file is loaded where is in `asset-usage-map.md`.

## Combat Readability

- **Enemy colour families stay.** The Futuristic enemy
  variants are baked-colour WebP sprites; `sprite-cache.ts` preserves their
  source colours rather than applying a second gameplay tint. Base fallback
  art remains tinted. Teal, silver, blue and pink must remain distinct and
  continue to communicate the enemy kind.
- **Projectiles stand out.** Every enemy projectile colour keeps 3:1 or
  more against the arena background.
- **No background detail at projectile brightness.** The Futuristic
  style shows the still pictures at 44 % and the moving layers at 24 % or
  less (`js/modules/ui/tile-background.ts`), so the whitest pixel of a picture
  stays at least 1.5:1 darker than the dimmest projectile. Until v0.75.0 a
  second dimming to 40 % made the pictures nearly black on a phone.
- **Glows do not hide hits.** Bloom stays inside the sprite canvas and
  under 85 % opacity, so a projectile over a ship is still seen. New
  effect sheets need this check before use.
