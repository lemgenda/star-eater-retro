<!-- markdownlint-disable MD013 MD060 -->

# Asset Inventory

Inventory documentation snapshot: 2026-12-20. The manifest is the file-level
inventory, but four Futuristic ion-burst byte sizes remain mismatched against
the Git tree pending PR #174. The catalogue total is therefore provisional.

## Files

| File                          | Holds                                     |
| ----------------------------- | ----------------------------------------- |
| `asset-manifest.json`         | One record per file under `assets/`       |
| `asset-catalogue.md`          | Every file by category, what code draws   |
| `asset-usage-map.md`          | How each group is loaded and used         |
| `style-asset-matrix.md`       | Owner-approved style contracts and runtime coverage |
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

479 files under `assets/`. The current Git tree totals approximately 37.07 MiB.
The manifest still understates the total by 532,466 bytes because four
Futuristic ion-burst WebP entries have stale byte sizes; see PR #174. The
catalogue total is generated from the manifest and remains provisional until
that correction is merged and regenerated.

| Category | Files | Notes |
| --- | ---: | --- |
| Sound effects | 75 | |
| Enemies | 64 | |
| Collectibles | 52 | |
| Menus and modals | 42 | |
| HUD and gameplay UI | 25 | |
| Bosses | 23 | |
| Enemy weapons | 21 | |
| Player weapons | 13 | |
| Animation and particle definitions | 14 | |
| Player ship | 12 | |
| Backgrounds and environments | 11 | |
| Fonts | 9 | |
| Explosions and impacts | 6 | |
| Branding | 4 | |
| Projectiles | 4 | |

| Usage status | Files | Note |
| --- | ---: | --- |
| active | 236 | Loaded and shown or played |
| needs_review | 104 | Runtime use not yet verified, including the legacy Modern WebP pack |
| referenced | 32 | See the manifest |
| unused | 2 | See the manifest |
| duplicate | 1 | Exact duplicate content; retained pending owner review |

| Licence | Files | Note |
| --- | ---: | --- |
| Not recorded | 206 | Owner verification required |
| project-owned | 116 | See the manifest |
| CC-BY-4.0 | 44 | See the manifest |
| OFL-1.1 | 9 | See the manifest |

The manifest marks all 325 files with unrecorded provenance/licensing
as `needs-licence`. This is a clearance status, not a finding that the
files infringe anyone's rights. See `asset-licensing.md` for the
separate owner actions.

## Style Art

`assets/images/styles/retro/` still contains a legacy project-generated PNG
pixel-art sprite set. The current Retro contract is canvas-drawn pixel art for
ships, objects and effects, with the HUD drawn on canvas as much as possible;
remaining runtime references to this raster pack must be audited.

`assets/images/styles/modern/` contains 32 legacy WebP sprites still mapped by
the generic registry. The current Modern contract permits Iconify SVG or pure
CSS only, with no additional raster images. Replacing these runtime references
is an open A1 style-contract task.

`assets/images/styles/futuristic/` now contains 108 nested images: 17
backgrounds, 8 extras, 9 HUD images, boss and enemy art, player/Xmas ship
art, and VFX. Twenty-one boss/enemy sprites (five bosses and 16 enemy
variants) are mapped to game-data logical IDs; six player/Xmas chassis
sheets are loaded by production and sandbox. The remaining 81 nested images
are not yet integrated. The old 49 top-level Futuristic logical-ID sprites
were removed by the asset update, so other generic IDs (including projectiles
and collectables) still fall back to base design SVGs. This is a known
presentation gap, not evidence that the full nested inventory is in use.

The six chassis sheets are loaded from
`assets/images/styles/futuristic/ships/player/` and
`assets/images/styles/futuristic/ships/xmas/`. Byte-identical copies remain
under `sandbox/assets/` pending cleanup.

The original Retro and Modern sprite sets were made for this project by
`tooling/sprite-art/`:

- `designs.py` describes each sprite once, as shapes in a 100-unit box.
- `render.py` renders Retro as pixel art and Modern with flat cel shading.
- `sheet.py` draws a tinted preview sheet of the generated sets.

Run them with Python 3 and `numpy`, `scipy` and `Pillow`:
`python tooling/sprite-art/render.py <out-dir>`, then copy the
appropriate Retro or Modern style folder into `assets/images/styles/`
and update the manifest.

Achievement badges are UI, not sprites, and have no style sets.

## Reference Material

- `Futuristic3D.jpg` (the Futuristic style reference) is not in the
  repository. On 2026-12-13 the owner supplied two other reference
  sheets instead, kept in `references/` (see its README). They are
  references, not game assets, and are not in the `assets/` manifest.
- No image generation tool (Nano Banana 3 or other) was reachable from
  the environment where this inventory was taken. The style art above
  was drawn by the project's own scripts.
