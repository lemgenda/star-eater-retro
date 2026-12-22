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
| `asset-provenance.json`       | File-level source claims, hashes and evidence status for the 400-file A1 audit |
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

514 files, 41.74 MiB (files under `assets/`; the sandbox ship sheets are
maintained separately).

| Category | Files | Notes |
| --- | ---: | --- |
| Animation and Particle Definitions | 19 | |
| Backgrounds and Environments | 79 | |
| Bosses | 13 | |
| Branding | 4 | |
| Collectibles | 75 | |
| Enemies | 32 | |
| Enemy Weapons | 15 | |
| Explosions and Impacts | 6 | |
| Fonts | 9 | |
| HUD and Gameplay UI | 91 | |
| Menus and Modals | 42 | |
| Player Ship | 21 | |
| Player Weapons | 13 | |
| Projectiles | 20 | |
| Sound Effects | 75 | |

| Usage status | Files | Note |
| --- | ---: | --- |
| active | 213 | |
| unused | 2 | |
| referenced | 79 | |
| duplicate | 1 | |
| needs_review | 219 | |

| Licence | Files | Note |
| --- | ---: | --- |
| Not recorded | 387 | |
| OFL-1.1 | 9 | |
| project-owned | 61 | |
| CC-BY-4.0 | 57 | |

The A1 provenance register contains exactly 400 records: 75 audio files,
32 badge SVGs, 192 Futuristic files, and 101 Modern files (67 SVG, 26
WebP, 4 CSS, 4 SCSS). It records a SHA-256 for each file and the exact
evidence limits. Thirteen Modern HUD SVGs, including the pause icon, have
an embedded Font Awesome Free 7.1.0 notice and are recorded as CC-BY-4.0 with
attribution. The other 387 records retain `license: null` and
`needs-licence`.

| Provenance status | Files | Groups |
| --- | ---: | --- |
| owner-confirmed | 379 | 75 audio, 32 badges, 192 Futuristic, 80 Modern |
| partially-verified | 13 | Modern HUD SVGs with a Font Awesome notice |
| unverified | 8 | Modern stylesheets with undocumented authorship |
| verified | 0 | |

A provenance status describes origin only. It does not establish copyright
ownership, a licence or legal clearance. The definitions are in
`asset-licensing.md` and `asset-provenance.json`.

## Style Art

`assets/images/styles/retro/` now contains its authored 8-bit background tile set, four parallax star layers, four gas layers, four galaxy-object layers and two 3×3 spawnable-object atlases. Retro ships, objects and effects remain governed by the canvas-drawn pixel-art renderer.\n\n`assets/images/styles/modern/` now contains dedicated HUD action SVGs, ship SVGs, CSS/SCSS icon definitions, black-background parallax tiles and two galaxy-object atlases. The Modern compositor consumes its authored background assets through the six-cell parallax renderer. The full SVG/CSS-only world-renderer contract remains an open A1 task.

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
