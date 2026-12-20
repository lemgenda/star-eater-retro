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
- **Target format.** Greyscale lossless WebP with alpha for game sprites;
  animation as a horizontal sprite sheet of equal frames. Small transient
  effects may be CSS/code-generated under the approved style contract.
- **Current nested inventory differs from this target.** The 161 files recorded
  in the 2026-12-20 inventory are PNG and WebP assets. Their dimensions, atlas
  layouts, transparency, animation metadata, provenance and licence have
  not yet been verified. They are inventoried but not integrated into the
  game or sandbox rendering paths.

## Budget and Loading

- **Budget: 1.5 MiB** for `assets/images/styles/futuristic/`, agreed in
  the Stage 11 report. The 161 nested images occupy approximately 32.63 MiB in the Git tree,
  approximately 21.8 times the 1.5 MiB budget. The 27 images marked active
  for player chassis, bosses and enemies total approximately 1.61 MiB,
  about 0.11 MiB above the recorded cap; the remaining 134 images account
  for approximately 31.02 MiB and are not integrated into the current
  runtime presentation paths. The former 49 top-level logical-ID sprites (556 KiB) were
  removed in commit `60775342`. The 1.5 MiB budget remains the recorded
  owner decision until explicitly changed.
- **Loading.** The generic style registry maps five nested boss and 16
  enemy WebP files to their logical IDs. Other generic IDs still fall back
  to base SVGs. The six player/Xmas chassis sheets load from
  `assets/images/styles/futuristic/ships/player/` and
  `assets/images/styles/futuristic/ships/xmas/` through
  `futuristic-ship-sheets.ts`; the sandbox uses the same files. The other
  134 nested images are not integrated into the current gameplay paths. Verify access gating and
  lazy-loading behavior before wiring any of the large files into production.

## Combat Readability

- **Enemy colour families stay.** The newly integrated Futuristic enemy
  variants are baked-colour WebP sprites; `sprite-cache.ts` preserves their
  source colours rather than applying a second gameplay tint. Base fallback
  art remains tinted. Teal, silver, blue and pink must remain distinct and
  continue to communicate the enemy kind.
- **Projectiles stand out.** Every enemy projectile colour keeps 3:1 or
  more against the arena background.
- **No background detail at projectile brightness.** The Futuristic
  theme dims the starfield to 40 % (`css/components/style-futuristic.css`),
  so the whitest star at its brightest twinkle stays at least 1.5:1
  darker than the dimmest projectile. Existing rules are tested for the
  previous generated sprite set; the new nested background and projectile
  images have not been assessed against them.
- **Glows do not hide hits.** Bloom stays inside the sprite canvas and
  under 85 % opacity, so a projectile over a ship is still seen. The new
  VFX sheets need frame-by-frame contrast and overlap review before use.
