<!-- markdownlint-disable MD013 MD060 -->

# Asset Inventory

Stage 0 of `docs/modular-ship-prompt-pack.md`, taken on 2026-12-13 at
v0.38.2, and kept current since. The manifest below is the current
inventory snapshot (generated 2026-12-15).

## Files

| File                          | Holds                                     |
| ----------------------------- | ----------------------------------------- |
| `asset-manifest.json`         | One record per file under `assets/`       |
| `asset-catalogue.md`          | Every file by category, what code draws   |
| `asset-usage-map.md`          | How each group is loaded and used         |
| `asset-gaps.md`               | Missing, duplicate and placeholder assets |
| `asset-licensing.md`          | Sources, licences, credits, icon check    |
| `style-asset-matrix.md`       | What each style reuses and needs          |
| `asset-generation-briefs.md`  | Briefs for art a style still needs        |
| `futuristic-art-direction.md` | The look and budget of Futuristic 3D      |

The manifest's schema is `tooling/asset-manifest.ts` (zod).
`tests/unit/asset-manifest.test.ts` fails when the manifest and the
files drift apart:

- a file is missing from the manifest or listed twice;
- a listed file is gone, or its size has changed;
- a sprite or recorded sound named in `data/*.json` is not active;
- an asset with an unrecorded licence is not flagged for owner review;
- the 32 badge icons with unknown provenance are not flagged for review.

Update the manifest in the same commit as any asset change.

## Totals

433 files, 70.47 MiB (files under `assets/`; the sandbox ship sheets are
maintained separately).

| Category | Files | Notes |
| --- | ---: | --- |
| Enemies | 80 | |
| Sound effects | 75 | |
| Collectibles | 75 | |
| Menus and modals | 42 | |
| HUD and gameplay UI | 25 | |
| Bosses | 25 | |
| Enemy weapons | 25 | |
| Animation and particle definitions | 18 | |
| Backgrounds and environments | 17 | |
| Player ship | 14 | |
| Fonts | 9 | |
| Other media | 8 | |
| Player weapons | 7 | |
| Explosions and impacts | 6 | |
| Branding | 4 | |
| Projectiles | 3 | |

| Usage status | Files | Note |
| --- | ---: | --- |
| active | 290 | Loaded and shown or played |
| needs_review | 108 | Runtime use not yet verified |
| referenced | 32 | See the manifest |
| unused | 2 | See the manifest |
| duplicate | 1 | See the manifest |

| Licence | Files | Note |
| --- | ---: | --- |
| Not recorded | 215 | Owner verification required |
| project-owned | 165 | See the manifest |
| CC-BY-4.0 | 44 | See the manifest |
| OFL-1.1 | 9 | See the manifest |

The manifest marks all 215 files with unrecorded provenance/licensing
as `needs-licence`. This is a clearance status, not a finding that the
files infringe anyone's rights. See `asset-licensing.md` for the
separate owner actions.

The `assets/` manifest now includes the Futuristic image inventory, including background, HUD, extra, ship and effect artwork. File paths and sizes are recorded; dimensions, transparency, animation metadata, runtime usage and provenance for the newly added files remain unverified. The configured Futuristic player chassis sheets remain separately maintained under `sandbox/assets/`. Music is synthesised; no music file exists.

## Style Art

`assets/images/styles/retro/` (PNG pixel art),
`assets/images/styles/modern/` (lossless WebP renders) and
`assets/images/styles/futuristic/` holds the new Futuristic image inventory (WebP, PNG and JPEG), including nested backgrounds, HUD, extras, ship art and effects. The original top-level logical-id sprite set remains separate. Retro and Futuristic have dedicated
player hull and decal, 16 enemies, 5 bosses, 3 projectiles and 23
collectables each. Modern has its own hull and decal, 16 enemies, 5 bosses,
3 projectiles and 6 collectables.

The original Retro and Futuristic sprite sets and the Modern set were
made for this project by `tooling/sprite-art/`:

- `designs.py` describes each sprite once, as shapes in a 100-unit box
  (ships point along +x, bosses face down, pickups stand upright).
- `render.py` renders Retro as pixel art on a 24, 32 or 48 pixel grid
  with five grey levels and a dark outline; Futuristic as bevelled, lit
  metal with panel grooves and glowing lights; and Modern with flat cel
  shading, three light bands and a clean outline.
- `sheet.py` draws a tinted preview sheet of the generated sets.

Run them with Python 3 and `numpy`, `scipy` and `Pillow`:
`python tooling/sprite-art/render.py <out-dir>`, then copy the
appropriate style folder into `assets/images/styles/` and update the
manifest.

The art is greyscale on purpose where gameplay tinting is used.
`SpriteCache` multiplies the gameplay colour onto it, so enemy colour
families and pickup colours keep their meaning in every style (spec 9).
Achievement badges are UI, not sprites, and have no style sets.

## Reference Material

- `Futuristic3D.jpg` (the Futuristic style reference) is not in the
  repository. On 2026-12-13 the owner supplied two other reference
  sheets instead, kept in `references/` (see its README). They are
  references, not game assets, and are not in the `assets/` manifest.
- No image generation tool (Nano Banana 3 or other) was reachable from
  the environment where this inventory was taken. The style art above
  was drawn by the project's own scripts.
