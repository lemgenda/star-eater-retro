# Asset Inventory

Stage 0 of `docs/modular-ship-prompt-pack.md`, taken on 2026-12-13 at
v0.38.2, and kept current since. The manifest below is the current
inventory snapshot (updated 2026-12-24).

## Files

| File                          | Holds                                     |
| ----------------------------- | ----------------------------------------- |
| `asset-manifest.json`         | One record per file under `assets/`       |
| `asset-catalogue.md`          | Every file by category, what code draws   |
| `asset-usage-map.md`          | How each group is loaded and used         |
| `asset-gaps.md`               | Missing, duplicate and placeholder assets |
| `asset-licensing.md`          | Sources, licences, credits, icon check    |
| `asset-provenance.json`       | Source claims, hashes, evidence status    |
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

710 files, 33.42 MiB (files under `assets/`, which the game and the sandbox
share).

| Category | Files | Notes |
| --- | ---: | --- |
| Animation and Particle Definitions | 19 | |
| Backgrounds and Environments | 127 | |
| Bosses | 13 | |
| Branding | 4 | |
| Collectibles | 94 | |
| Enemies | 32 | |
| Enemy Weapons | 15 | |
| Explosions and Impacts | 6 | |
| Fonts | 9 | |
| HUD and Gameplay UI | 210 | |
| Menus and Modals | 42 | |
| Player Ship | 21 | |
| Player Weapons | 13 | |
| Projectiles | 29 | |
| Sound Effects | 75 | |

| Usage status | Files | Note |
| --- | ---: | --- |
| active | 466 | |
| unused | 15 | |
| referenced | 53 | |
| duplicate | 1 | |
| needs_review | 175 | |

| Licence | Files | Note |
| --- | ---: | --- |
| Not recorded | 580 | |
| OFL-1.1 | 9 | |
| project-owned | 59 | |
| CC-BY-4.0 | 57 | |
| CC-BY-3.0 | 5 | |

The usage status is a manifest label. It answers only one of four separate
questions about a file:

- **Loaded:** does the game request the file? Read the code or
  `asset-usage-map.md`. A file with the status `needs_review` can be loaded: 24
  Modern and 25 Futuristic background tiles are.
- **Integrated:** is it mapped to its intended place and state? `active` means
  yes; the 49 loaded tiles above are integrated too, without that status.
  `referenced` means that a file names it; the 14 Futuristic button images with
  that status belong to seven icons that no control uses yet.
- **Reviewed:** `needs_review` means that the file's use, metadata or quality is
  still to be checked.
- **Visually approved by the owner:** the manifest has no field for this and no
  status implies it. Recorded approvals are in
  `docs/SHIP-ARCHITECTURE-HANDOVER.md`, Section 2, and in the completion
  checklist.

The provenance register contains exactly 598 records: 75 audio files,
32 badge SVGs, 312 Futuristic files, 161 Modern files (117 SVG, 42 WebP,
1 CSS, 1 SCSS) and 18 Retro space objects. It records a SHA-256 for each
file and the exact evidence limits. Thirteen Modern HUD SVGs, including the
pause icon, have an embedded Font Awesome Free 7.1.0 notice and are recorded
as CC-BY-4.0 with attribution. Five Futuristic mission icons are rendered from
Game Icons and recorded as CC-BY-3.0 with their authors. The other 580 records
retain `license: null` and `needs-licence`, which says that no licence is
recorded, not where a file came from.

| Provenance status | Files | Groups |
| --- | ---: | --- |
| owner-confirmed | 353 | 75 audio, 32 badges, 168 Futuristic, 78 Modern |
| partially-verified | 64 | 13 HUD SVGs, 51 Iconify icons |
| unverified | 181 | 179 images of 2026-12-23 and 24, 2 Modern stylesheets |
| verified | 0 | |

A provenance status describes origin only. It does not establish copyright
ownership, a licence or legal clearance. The definitions are in
`asset-licensing.md` and `asset-provenance.json`.

## Style Art

`assets/images/styles/retro/` contains its authored 8-bit background tile
set, four star layers, four gas layers, four galaxy-object layers and 18
transparent space objects. This is the existing background; no replacement is
approved. Retro ships, objects and effects remain governed by the canvas-drawn
pixel-art renderer.

`assets/images/styles/modern/` contains HUD and action SVGs, ship SVGs,
black-background parallax tiles and 18 transparent space objects. The background
tiles and space objects are WebP, an approved exception to the vector-only rule
that covers no other Modern artwork. The full SVG/CSS-only world-renderer
contract remains an open A1 task.

`assets/images/styles/futuristic/` contains 312 files, including 54 icon
button WebPs (27 normal and hover pairs), 73 single HUD elements, seven
game-mode icons, five mission icons, 18 space objects, backgrounds, boss/enemy
art, player/Xmas ship art and VFX. The registry maps 21 boss/enemy sprites, 23
collectables, four boss projectile and four enemy shot sheets, eight enemy beams
and two explosion strips to logical IDs; six player/Xmas chassis sheets are
loaded by production and sandbox. The HUD uses 44 HUD elements, two mode icons
and the mission icons through `css/components/hud-futuristic.css`,
`css/components/mission-futuristic.css` and `js/modules/ui/modern-hud-icons.ts`.
The other HUD elements, five mode icons and 43 VFX files are not integrated yet,
12 single-frame projectiles are replaced by the sheets, and no control uses the
icon button classes. The five sheets in `hud/uncut/` are source art that no code
loads. Any other logical ID falls back to its base design SVG, tinted as in the
other styles.

Every WebP in a style's `background/spawnable-objects/` folder joins the
random background pick (`js/modules/ui/parallax.ts`). The icon stylesheets
are `css/components/icon-buttons-futuristic.css` and
`css/components/icons-modern.css`; asset folders hold no icon stylesheets.

The six chassis sheets are loaded from
`assets/images/styles/futuristic/ships/player/` and
`assets/images/styles/futuristic/ships/xmas/` by the game and the sandbox.
The sandbox keeps no assets of its own; `tests/unit/shared-assets.test.ts`
checks this.

The original Retro and Modern sprite sets, no longer in the tree, were made for
this project by `tooling/sprite-art/`:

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
- No image generation tool (Nano Banana 3 or other) was reachable from the
  environment where this inventory was taken. The original sprite sets were
  drawn by the project's own scripts; the origin of the current style art is
  recorded in `asset-provenance.json`.
