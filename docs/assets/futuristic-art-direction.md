# Futuristic 3D Art Direction

The look of the Futuristic style (prompt pack Stage 11), taken from the
owner's reference sheet `references/futuristic-style-sheet.jpg`. The
pack names `Futuristic3D.jpg`; that file is still not in the
repository, and the sheet stands in for it. Every Futuristic asset, made
by a tool or by an artist, follows this page; the briefs that use it are
in `asset-generation-briefs.md` (F-1 to F-6).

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

- **Pre-rendered, no 3D engine.** Sprites are 2D images rendered
  ahead of time. Today they come from `tooling/sprite-art/render.py`
  (`futuristic()`): height fields from the shapes in `designs.py`,
  lit as above, with grooves, rim and bloom. Art from a 3D package or
  an artist replaces a file one at a time under the same id.
- **Format.** Greyscale lossless WebP with alpha; animation as a
  horizontal sprite sheet of equal frames.
- **No 3D tool here.** No 3D package is installed in this project, so
  the parts that need one (F-1 to F-5) are briefs until the owner
  supplies art.

## Budget and Loading

- **Budget: 1.5 MiB** for `assets/images/styles/futuristic/`, agreed in
  the Stage 11 report. Today the 49 sprites take 672 KiB. A test fails
  above the budget.
- **Loading.** The files are fetched only when the Futuristic style is
  shown (`import.meta.glob` without `eager`), and only Ace players and
  above may show it (`stylesFor`). Tourists and Pilots never download
  them.

## Combat Readability

- **Enemy colour families stay.** Sprites are greyscale and the game
  multiplies the gameplay colour on top (`sprite-cache.ts`), so teal,
  silver, blue and pink still tell the enemy kind.
- **Projectiles stand out.** Every enemy projectile colour keeps 3:1 or
  more against the arena background.
- **No background detail at projectile brightness.** The Futuristic
  theme dims the starfield to 40 % (`css/components/style-futuristic.css`),
  so the whitest star at its brightest twinkle stays at least 1.5:1
  darker than the dimmest projectile. Both rules are tested.
- **Glows do not hide hits.** Bloom stays inside the sprite canvas and
  under 85 % opacity, so a projectile over a ship is still seen.
