<!-- markdownlint-disable MD013 MD060 -->

# Asset Inventory

Stage 0 of `docs/modular-ship-prompt-pack.md`, taken on 2026-12-13 at
v0.38.2, and kept current since. The manifest below is the current
inventory snapshot (generated 2026-12-19).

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

433 files, 70.47 MiB (files under `assets/`; the sandbox ship sheets are maintained separately).

| Category            | Files | Of which                                      |
| ------------------- | ----- | --------------------------------------------- |
| Sound effects       | 75    | 25 sounds x Opus, AAC, MP3                    |
| Collectibles        | 75    | Base and style-specific collectable artwork   |
| Enemies             | 64    | Four kinds x four colours across four sets    |
| Menus and modals    | 42    | 32 badge icons and 10 achievement badges     |
| Bosses              | 20    | Five bosses across four sets                  |
| HUD and gameplay UI | 16    | 13 Font Awesome, 3 drawn here                 |
| Fonts               | 9     | Press Start 2P, Exo 2 and licence files       |
| Enemy weapons       | 9     | Weapon artwork                                |
| Player ship         | 8     | Hull and decal artwork                        |
| Projectiles         | 3     | Projectile artwork                            |
| Branding            | 4     | Logo, favicon, touch and app icons            |
| Backgrounds and environments |    17 | Futuristic background layers and spawnable objects |
| Other media           |     7 | Futuristic extras and supporting sheets |
| Explosions and impacts |     6 | Futuristic explosion sprite sheets |
| Shield and energy effects |     1 | Futuristic Ion Core effect |
| Player weapons        |     6 | Player, seasonal and weapon effects |
| Enemy weapons         |    26 | Boss and enemy attack/effect sheets |
| Player ship           |     6 | Futuristic player and seasonal hull sheets |
| Enemies               |    16 | Futuristic enemy hull variants |
| Bosses                |     5 | Futuristic boss hull sheets |
| HUD and gameplay UI   |    10 | Prepared HUD and radar/UI sheets |

| Usage status | Files | Note                                      |
| ------------ | ----- | ----------------------------------------- |
| active       | 290   | Loaded and shown or played                |
| referenced   | 32    | Achievement badge icons                   |
| duplicate   | 2     | `hud-top-star.svg` and one exact duplicate Futuristic VFX sheet |
| unused       | 2     | Retained files; see the manifest          |

| Licence       | Files | Note                                                   |
| ------------- | ----- | ------------------------------------------------------ |
| Not recorded  | 215   | 75 sound files, 32 badge icons and 108 Futuristic files; owner verification  |
| CC BY 4.0     | 44    | Font Awesome Free 7.1.0                                |
| Project-owned | 165   | Drawn in this repository                               |
| OFL 1.1       | 9     | Press Start 2P and Exo 2 font files and licence texts  |

The manifest marks all 215 files with unrecorded provenance/licensing
as `needs-licence`. This is a clearance status, not a finding that the
files infringe anyone's rights. See `asset-licensing.md` for the
separate owner actions.

The `assets/` manifest has no video, 3D model, shader or material files.
The nested Futuristic style directory now inventories its background, HUD,
ship, enemy, boss and effect sheets. Their runtime wiring and visual metadata
remain under review; the manifest does not imply that every sheet is loaded
by production. Music is synthesised; no music file exists.

## Style Art

`assets/images/styles/retro/` (PNG pixel art),
`assets/images/styles/modern/` (lossless WebP renders) and
`assets/images/styles/futuristic/` (lossless WebP renders) hold style
art under the same logical ids. Retro and Futuristic have dedicated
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
