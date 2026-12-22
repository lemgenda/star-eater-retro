<!-- markdownlint-disable MD013 MD060 -->

# Asset Inventory

Stage 0 of `docs/modular-ship-prompt-pack.md`, taken on 2026-12-13 at
v0.38.2, and kept current since. The manifest below is the current
inventory snapshot (updated 2026-12-22).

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

537 files, 37.76 MiB (files under `assets/`; the sandbox ship sheets are
maintained separately).

| Category | Files | Notes |

| Category | Files | Notes |
| --- | ---: | --- |
| Sound effects | 75 | |
| HUD and gameplay UI | 91 | Includes the new icon-button sets |
| Collectibles | 98 | |
| Menus and modals | 42 | |
| Enemies | 48 | |
| Backgrounds and environments | 53 | Includes Modern and Futuristic tiles |
| Bosses | 18 | |
| Player ship | 23 | |
| Animation and particle definitions | 19 | |
| Enemy weapons | 18 | |
| Projectiles | 20 | |
| Player weapons | 13 | |
| Fonts | 9 | |
| Explosions and impacts | 6 | |
| Branding | 4 | |

| Usage status | Files | Note |

| Usage status | Files | Note |
| --- | ---: | --- |
| active | 236 | Loaded and shown or played |
| referenced | 79 | Named by a stylesheet or other asset |
| needs_review | 219 | Runtime use or metadata requires verification |
| unused | 2 | See the manifest |
| duplicate | 1 | Exact duplicate content; retained pending owner review |

| Licence | Files | Note |

| Licence | Files | Note |
| --- | ---: | --- |
| Not recorded | 400 | Owner verification required |
| project-owned | 84 | See the manifest |
| CC-BY-4.0 | 44 | See the manifest |
| OFL-1.1 | 9 | See the manifest |

The manifest marks all files with unrecorded provenance/licensing
as `needs-licence`. This is a clearance status, not a finding that the
files infringe anyone's rights. See `asset-licensing.md` for the
separate owner actions.

## Style Art

`assets/images/styles/retro/` still contains a legacy project-generated PNG
pixel-art sprite set. The current Retro contract is canvas-drawn pixel art for
ships, objects and effects, with the HUD drawn on canvas as much as possible;
remaining runtime references to this raster pack must be audited.

`assets/images/styles/modern/` now contains dedicated HUD action SVGs, ship SVGs, CSS/SCSS icon definitions, black-background parallax tiles and two galaxy-object atlases. The Modern compositor does not yet consume its new background assets; the existing generic registry intentionally does not load the legacy raster pack. The full SVG/CSS-only world-renderer contract remains an open A1 task.

`assets/images/styles/futuristic/` now contains 192 files, including 30
prepared icon-button WebPs and their stylesheet, backgrounds, HUD atlases,
boss/enemy art, player/Xmas ship art and VFX. Twenty-one boss/enemy sprites
(five bosses and 16 enemy variants) are mapped to game-data logical IDs; six
player/Xmas chassis sheets are loaded by production and sandbox. The new
icon-button CSS maps all 15 normal/hover pairs, including Sandbox, but the
actual UI control wiring and browser visual review remain separate checks.
Many VFX and atlas assets are still not integrated. The old 49 top-level
Futuristic logical-ID sprites were removed by the asset update, so other
generic IDs (including projectiles and collectables) still fall back to base
design SVGs. This is a known presentation gap, not evidence that the full
nested inventory is in use.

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
