<!-- markdownlint-disable MD013 MD060 -->

# Asset Inventory

The manifest is the authoritative inventory of every file under `assets/`.
It was reconciled on 2026-12-20 with the current shared game/sandbox asset
tree. Its schema is `tooling/asset-manifest.ts`; the contract is enforced by
`tests/unit/asset-manifest.test.ts`.

## Files

| File | Holds |
| --- | --- |
| `asset-manifest.json` | One record per file under `assets/`, including actual file size and review status |
| `asset-catalogue.md` | Category inventory and asset descriptions |
| `asset-usage-map.md` | How each group is loaded and used |
| `asset-gaps.md` | Missing, duplicate and placeholder assets |
| `asset-licensing.md` | Sources, licences, credits and owner actions |
| `style-asset-matrix.md` | What each style reuses and needs |
| `asset-generation-briefs.md` | Briefs for art a style still needs |
| `futuristic-art-direction.md` | The look and budget of Futuristic 3D |

Update the manifest in the same commit as any file added, removed, renamed or
modified under `assets/`. The test checks exact path coverage, unique IDs,
file sizes, data-named design sprites, recorded sounds, reference paths and
licence-review flags.

## Current inventory

<text omitted>

| Metric | Current value |
| --- | ---: |
| Files under `assets/` | 446 |
| Total size | 44.71 MiB |
| Retro style references | 174 |
| Modern style references | 252 |
| Futuristic style references | 255 |

Category counts:

| Category | Files |
| --- | ---: |
| Sound effects | 75 |
| Fonts | 9 |
| Menus and modals | 42 |
| Branding | 4 |
| HUD and gameplay UI | 43 |
| Bosses | 25 |
| Collectibles | 98 |
| Enemies | 58 |
| Player ship | 12 |
| Projectiles | 13 |
| Backgrounds and environments | 22 |
| Explosions and impacts | 14 |
| Enemy weapons | 23 |
| Player weapons | 7 |
| Shield and energy effects | 1 |

Usage status:

| Status | Files | Meaning |
| --- | ---: | --- |
| Active | 226 | Loaded or shown in the current runtime |
| Referenced | 98 | Referenced by code or style CSS; visual/runtime coverage still needs confirmation |
| Needs review | 119 | Not yet mapped, inspected or approved for runtime use |
| Unused | 2 | Retained files; see the manifest |
| Duplicate | 1 | Existing duplicate entry retained for review |

Licence status:

| Licence | Files |
| --- | ---: |
| Not recorded | 278 |
| CC BY 4.0 | 57 |
| Project-owned | 102 |
| OFL 1.1 | 9 |

The 278 assets without a recorded licence are flagged `needs-licence`.
This is a clearance status, not a finding of infringement. Confirm the
original source, licence and attribution before production approval.

## Style art

The style folders now contain different media suited to each renderer:

- `assets/images/styles/retro/`: pixel-art assets.
- `assets/images/styles/modern/`: SVG collectable icons, inline-SVG player
  and enemy art with sibling CSS path geometry, and style-local HUD icons.
- `assets/images/styles/futuristic/`: prepared WebP/PNG/JPEG ship, collectable,
  HUD, VFX and background art.

Modern currently contains 25 collectable SVGs (23 gameplay kinds plus
`present` and `nick_changer_token`), 11 player/enemy SVGs and 16 HUD icons.
There are no image or inline-SVG icons in the current modal markup.

Futuristic currently contains 135 image files: 22 background assets, 25
collectable sprites, 9 HUD atlas images and 79 ship/VFX assets. The six
background scene tiles are composed with four Stars, four Gasses and four
Galaxy objects layer variants. The per-level background composition uses all
six base tiles in a shuffled 3x2 grid; Stars are assigned to every tile, while
Gasses and Galaxy objects are independently assigned to a random subset of
one to six tiles.

The sandbox now reads the same player ship sheets and Modern preview art from
`assets/images/styles/`; the duplicate `sandbox/assets/` tree is removed
on the asset-integration branch.

The existing `tooling/sprite-art/` scripts still describe and render the
original project-generated sprite sets. They do not generate the new
user-supplied Modern SVGs or Futuristic prepared-image atlases.

## Review notes

The manifest deliberately distinguishes file presence from runtime approval.
Futuristic HUD atlases, collectables and most VFX still need runtime mapping
and visual verification. Modern player/enemy SVGs with class-only paths must
be inserted inline for their sibling CSS path geometry to apply. Modern
collectables have SVG files and mask CSS, but the canvas collectable renderer
still needs its separate Modern SVG/CSS implementation.

The SCSS files under the Modern style folders are authoring sources. The
current build has no Sass compiler step; matching CSS outputs are checked in.
The two older `image_*.jpg` background files and the two spawnable Galaxy
object atlases are inventoried separately from the six-tile level background.

Music is synthesised; no music file exists. The manifest contains no video,
3D model, shader or material files.

## Reference material

- `Futuristic3D.jpg` is not in the repository. Reference sheets supplied by
  the owner are kept under `references/` and are not game assets.
