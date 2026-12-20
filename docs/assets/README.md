<!-- markdownlint-disable MD013 MD060 -->

# Asset Inventory

Stage 0 of `docs/modular-ship-prompt-pack.md`, taken on 2026-12-13 at
v0.38.2, and kept current since. The manifest below is the current
inventory snapshot (generated 2026-12-20).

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

432 files, 71.76 MiB (files under `assets/`; sandbox support files outside this directory are excluded).

| Category                      | Files | Of which                                      |
| ----------------------------- | ----- | --------------------------------------------- |
| Sound effects                 |    75 | 25 sounds x Opus, AAC, MP3 |
| Collectibles                  |    75 | Base and style-specific collectable artwork; 23 standard Futuristic pickups mapped |
| Enemies                       |    65 | Four kinds x four colours across four sets |
| Menus and modals              |    42 | 32 badge icons and 10 achievement badges |
| Bosses                        |    20 | Five bosses across four sets |
| HUD and gameplay UI           |    26 | 13 Font Awesome, 3 drawn here; 10 Futuristic HUD/radar assets |
| Fonts                         |     9 | Press Start 2P, Exo 2 and licence files |
| Enemy weapons                 |    31 | Existing weapon art and Futuristic attack/effect assets |
| Player ship                   |    12 | Existing hull/decal and six Futuristic hulls |
| Projectiles                   |    11 | Existing projectiles and Futuristic projectile assets |
| Backgrounds and environments  |    42 | Futuristic background layers and spawnable objects |
| Other media                   |     7 | Futuristic extras and supporting assets |
| Explosions and impacts        |     6 | Futuristic explosion assets; frame metadata pending |
| Shield and energy effects     |     1 | Futuristic Ion Core effect |
| Player weapons                |     6 | Player and seasonal weapon/effect assets |

| Usage status | Files | Note                                      |
| ------------ | ----- | ----------------------------------------- |
| active       | 318   | Loaded and shown or played                |
| referenced   | 33    | Referenced assets not yet runtime-rendered |
| duplicate    | 1     | `hud-top-star.svg` |
| unused       | 22    | Two existing unused assets, 15 legacy Futuristic backgrounds and five superseded Futuristic VFX paths |
| needs_review | 58    | Remaining Futuristic assets pending runtime mapping |

| Licence       | Files | Note                                                   |
| ------------- | ----- | ------------------------------------------------------ |
| Not recorded  | 263   | 75 sound files, 32 badge icons, 155 Futuristic files and one Modern Santa icon; owner verification |
| CC BY 4.0     | 44    | Font Awesome Free 7.1.0                                |
| Project-owned | 116   | Drawn in this repository                               |
| OFL 1.1       | 9     | Press Start 2P and Exo 2 font files and licence texts  |

The manifest marks all 263 files with unrecorded provenance/licensing
as `needs-licence`. This is a clearance status, not a finding that the
files infringe anyone's rights. See `asset-licensing.md` for the
separate owner actions.

The `assets/` manifest has no video, 3D model, shader or material files.
The nested Futuristic style directory inventories 155 files (67.57 MiB):
42 backgrounds/environment assets, 23 standard collectables, 8 extras,
9 HUD atlases and 73 ship/enemy/boss/effect assets. Runtime mappings now
cover the six player top-down sheets, 16 enemy hull variants, five boss hulls,
23 standard collectables, 25 tiled background layers and two spawnable-object
atlases. The two seasonal-only collectables are intentionally excluded until
their event rules are approved. The remaining 78 assets stay under runtime
review; their presence does not imply production loading. This exceeds the
legacy 1.5 MiB art-pack budget; owner review is required before treating that
budget as current or removing assets.
Music is synthesised; no music file exists.

## Style Art

`assets/images/styles/retro/` (PNG pixel art) and
`assets/images/styles/modern/` (legacy lossless WebP renders) contain generic
per-sprite art loaded by the style asset registry under the base logical
sprite IDs. The Futuristic directory is a separate, nested asset collection:
42 background/environment assets, 23 standard collectables, 8 supporting
extras, 9 HUD atlases and 73 ship/enemy/boss/effect assets. Production and
sandbox load the six player top-down sheets; production also maps the 16
enemy hull variants, five boss hulls, 23 standard collectables, 25 tiled
background layers and two spawnable-object atlases. The remaining 78 files
are inventoried separately and pending runtime review. Their frame counts
and timing are not assumed. All 155 still require owner confirmation of
source/licensing. The two seasonal-only collectables remain outside this
runtime mapping pending the event specification.

`tooling/sprite-art/` generates the generic Retro and Modern sprite sets:

- `designs.py` describes each sprite once, as shapes in a 100-unit box
  (ships point along +x, bosses face down, pickups stand upright).
- `render.py` renders Retro as pixel art on a 24, 32 or 48 pixel grid
  with five grey levels and a dark outline, and Modern with flat cel
  shading, three light bands and a clean outline.
- `sheet.py` draws a tinted preview sheet of the generated sets.

Run them with Python 3 and `numpy`, `scipy` and `Pillow`:
`python tooling/sprite-art/render.py <out-dir>`, then copy the
appropriate Retro or Modern style folder into `assets/images/styles/`
and update the manifest.

The generated generic sprite art is greyscale where gameplay tinting is
used. `SpriteCache` multiplies gameplay colour onto those sprites, so
enemy colour families and pickup colours keep their meaning (spec 9).

The 32 Modern WebP files are legacy raster output and remain active in the
generic registry, but the approved Modern contract requires Iconify SVG or
pure CSS only. Replace their runtime consumers and remove them from the
Modern registry; do not generate new Modern raster files.
Achievement badges are UI, not sprites, and have no style sets.

## Reference Material

- `Futuristic3D.jpg` (the Futuristic style reference) is not in the
  repository. On 2026-12-13 the owner supplied two other reference
  sheets instead, kept in `references/` (see its README). They are
  references, not game assets, and are not in the `assets/` manifest.
- No image generation tool (Nano Banana 3 or other) was reachable from
  the environment where this inventory was taken. The style art above
  was drawn by the project's own scripts.
