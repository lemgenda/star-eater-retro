# Asset Inventory

Taken on 2026-12-13 at v0.38.2, and kept current since. The manifest below is
the current inventory snapshot (updated 2027-01-01).

## Files

| File                          | Holds                                     |
| ----------------------------- | ----------------------------------------- |
| `asset-manifest.json`         | One record per file under `assets/`       |
| `asset-catalogue.md`          | Every file by category, what code draws   |
| `asset-usage-map.md`          | How each group is loaded and used         |
| `asset-gaps.md`               | Missing, duplicate and placeholder assets |
| `asset-licensing.md`          | Sources, licences, credits, icon check    |
| `asset-provenance.json`       | Source claims, hashes, evidence status    |
| `futuristic-art-direction.md` | The look and budget of Futuristic 3D      |

The manifest's schema is `tooling/asset-manifest.ts` (zod).
`tests/unit/asset-manifest.test.ts` fails when the manifest and the
files drift apart:

- a file is missing from the manifest or listed twice;
- a listed file is gone, or its size has changed;
- a sprite or recorded sound named in `data/*.json` is not active;
- an asset with an unrecorded licence is not flagged for owner review;
- a badge icon has no author or licence.

Update the manifest in the same commit as any asset change.

Every image in the repository is an SVG or a WebP
(`tests/unit/image-formats.test.ts`).

## Totals

636 files, 37.22 MiB (files under `assets/`, which the game and the sandbox
share).

| Category | Files | Notes |
| --- | ---: | --- |
| Animation and Particle Definitions | 17 | |
| Backgrounds and Environments | 127 | |
| Bosses | 11 | |
| Branding | 10 | |
| Collectibles | 74 | |
| Enemies | 32 | |
| Enemy Weapons | 8 | |
| Explosions and Impacts | 2 | |
| Fonts | 9 | |
| HUD and Gameplay UI | 135 | |
| Menus and Modals | 164 | |
| Player Ship | 17 | |
| Player Weapons | 5 | |
| Projectiles | 24 | |
| Sound Effects | 1 | silence; every sound is computed |

| Usage status | Files | Note |
| --- | ---: | --- |
| active | 590 | |
| unused | 12 | |
| referenced | 33 | |
| duplicate | 1 | |

| Licence | Files | Note |
| --- | ---: | --- |
| Not recorded | 474 | |
| OFL-1.1 | 9 | |
| project-owned | 34 | |
| CC-BY-4.0 | 35 | |
| CC-BY-3.0 | 84 | |

The usage status is a manifest label. It answers only one of four separate
questions about a file:

- **Loaded:** does the game request the file? Read the code or
  `asset-usage-map.md`.
- **Integrated:** is it mapped to its intended place and state? `active` means
  yes.
  `referenced` means that a file names it.
- **Reviewed:** `needs_review` means that the file's use, metadata or quality is
  still to be checked.
- **Visually approved by the owner:** the manifest has no field for this and no
  status implies it. Recorded approvals are in
  `docs/architecture/style-contract.md`, Section 1, and in
  `docs/tracking/completion-report.md`.

The register covers the files it audited, not every file of a style folder: the
37 pictures moved into the Modern and Retro folders in v1.0.1 keep source and
licence in the manifest alone. It contains exactly 520 records: 33 badge SVGs, 292
Futuristic files, 152 Modern files (110 SVG, 42 WebP), 18 Retro space objects
and 25 films. It records a SHA-256 for each file and the exact evidence limits.
Thirteen Modern HUD SVGs, including the pause icon, have an embedded Font
Awesome Free 7.1.0 notice and are recorded as CC-BY-4.0 with attribution. The
five mission icons come from Game Icons, as SVG for Modern and rendered for
Futuristic; all ten files are recorded as CC-BY-3.0 with their authors. The 32
badge icons of Game Icons are CC-BY-3.0 as well, by Delapouite, and so are 19
files of five game mode icons, by Lorc and Delapouite, and the six pictures of
the pickups that call wingmen, by Lorc. The other 440 records retain `license:
null` and `needs-licence`, which says that no licence is recorded, not where a
file came from.

| Provenance status | Files | Groups |
| --- | ---: | --- |
| owner-confirmed | 340 | 24 films, rest style pictures |
| partially-verified | 148 | icons, start screen, logo, menu of the sandbox |
| verified | 32 | badge icons of Game Icons |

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
contract is Phase 3 of `docs/implementation-plan.md`.

`assets/images/styles/futuristic/` contains 292 files, including 44 single HUD
elements, five rank icons, four role icons, seven game-mode icons, five mission
icons, 25 hangar images, 18 space objects, backgrounds, boss/enemy art,
player/Xmas ship art, three wingmen, VFX and the eleven plates of the round menu
of the sandbox.
The registry maps 21 boss/enemy sprites, 29 collectables, four boss
projectile and four enemy shot sheets, eight enemy beams and two explosion
strips to logical IDs, and `js/modules/render/boss-attack-sprites.ts` maps the
13 boss effects; six player/Xmas chassis sheets are loaded by production and
sandbox. The HUD uses 39 HUD elements, five rank icons, two mode icons and the
mission icons through `css/components/hud-futuristic.css`,
`css/components/mission-futuristic.css` and `js/modules/ui/modern-hud-icons.ts`.
One popup and five mode icons wait for the new start screen. 96 files that
nothing loaded are deleted since v0.76.10; the git history keeps them. Any other
logical ID falls back to its base design SVG, tinted as in the other styles.

Every WebP in a style's `background/spawnable-objects/` folder joins the
random background pick (`js/modules/ui/parallax.ts`). The icon stylesheets
are `css/components/cockpit-futuristic-buttons.css` and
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

Achievement badges are UI, not sprites, and have no style sets. Modern puts
the same files on coloured medals with CSS.

## Reference Material

- `Futuristic3D.jpg` (the Futuristic style reference) is not in the
  repository. On 2026-12-13 the owner supplied two other reference
  sheets instead, kept in `references/` (see its README). They are
  references, not game assets, and are not in the `assets/` manifest.
- No image generation tool (Nano Banana 3 or other) was reachable from the
  environment where this inventory was taken. The original sprite sets were
  drawn by the project's own scripts; the origin of the current style art is
  recorded in `asset-provenance.json`.
