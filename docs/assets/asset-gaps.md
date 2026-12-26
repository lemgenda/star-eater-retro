# Asset Gaps

Genuine gaps, duplicates and owner decisions, checked on 2026-12-26 against 652
files under `assets/`. The manifest is the file-level source of truth.

## Broken or Missing Today

- The manifest matches all 652 files exactly once, with exact sizes.
  `tests/unit/asset-manifest.test.ts` checks file presence, size, duplicate
  paths and ids, and references from game data. No referenced file is missing.
- The 32 achievement badge icons are present and loaded by the statistics panel.
  The owner confirmed the Game-icons.net Space group as their origin; no licence
  is recorded. This is a clearance blocker, not a missing file.
- The six player and Xmas chassis sheets are loaded from
  `assets/images/styles/futuristic/ships/{player,xmas}/` by production and
  sandbox.
- The Futuristic folder holds 283 files, 15.38 MiB:
  - 265 have the manifest status `active`: six chassis sheets, 21 boss and enemy
    sprites, 18 space objects, 25 collectables, 12 projectile sheets, eight
    enemy beams, four player beams, six ion bursts, two explosion strips, 13 boss
    effects, 25 background tiles, 53 HUD
    elements, 40 icon button images, two mode icons, five mission icons and 25
    hangar images. The game loads all of them.
  - 12 have the status `referenced`: the images of six icon buttons
    (`game-specs`, `hotseat-coop`, `network-coop`, `skynet`,
    `skynet-home-team`, `skynet-team`) that have rules in
    `css/components/icon-buttons-futuristic.css` but no control yet.
  - Six have the status `unused` and wait for the new start screen: five
    game-mode icons and `info-confirmation-popup.webp`.
- Modern keeps two older line icons of the present and the nickname token; Santa
  Adventure uses the solid ones.
- 96 files that nothing loaded, 5.71 MiB, were deleted on 2026-12-26 at the
  request of the owner.
- All active Futuristic files total 15.00 MiB, 2.8 KiB below the 15 MiB budget the
  owner set on 2026-12-24. The next Futuristic image needs room made first.
- The six films of the hangar are in `assets/video/hangar/`, 5.38 MiB (5.6 MB),
  with a budget of their own that the owner approved on 2026-12-25.
- Every raster image was audited on 2026-12-24, and 127 damaged ones were
  repaired: fringed or holed HUD parts, pickups and ships with missing pieces,
  black or white remains of a removed background, and Modern space objects with
  black streaks. The original files stay in the git history.
- In v0.66.0 the 18 Futuristic space objects were packed at 90 % quality and five
  boss sheets were reduced from 512 to 256 px per frame, because they are drawn
  smaller than that. The larger files stay in the git history.

## Duplicates and Near-Duplicates

- `assets/images/branding/hud-top-star.svg` is byte-identical to
  `assets/images/design/collectable-gold-star.svg`. The branding copy is
  referenced from `index.html`; the design copy is part of the sprite registry.
  They have separate runtime roles, so consolidation requires changing the HTML
  and sprite references together.
- The tree holds 27 groups of byte-identical files. Some are intended copies,
  such as the Modern mode icons in `hud-icons/` and `icon-buttons/`. Do not
  delete any without the owner's confirmation.
- The 16 base enemy SVGs represent four silhouettes in four colour families.
  `SpriteCache` tints sprites, but the colour families carry gameplay meaning in
  the data. A future consolidation must preserve those logical IDs and verify
  tinting and fallback behaviour across styles; do not remove the files based on
  byte similarity alone.

## Existing Fallbacks and Style Coverage

- `AssetRegistry` resolves style files by logical ID. Retro and Modern own no
  generic sprite; Futuristic owns 60 (five bosses, 16 enemies, 25 collectables,
  eight projectile sheets, eight enemy beams and two explosion strips).
  Every other ID falls back to the base SVG file in `assets/images/design/`.
  `SpriteCache` draws all of these as canvas rasters.
- The former Retro set (49 sprites) and Modern set (32 WebP files) are no longer
  in the tree.
- All three styles draw image backgrounds: tiles from `background/tiled/` and
  one space object per object cell from `background/spawnable-objects/`. No
  replacement Retro background is approved.
- Ship layers are assembled and varied from game state in code. The Futuristic
  player sheets provide fixed ship artwork with ten tiers and six modular rows;
  Retro and Modern use code-drawn layers.

## Remaining Art Work

The open work is in `docs/implementation-plan.md`: Phase 2 for Futuristic, Phase
3 for Modern, Phase 4 for the sandbox and Phase 10 for licences. No raster art is
made for Modern; its contract forbids it.

## Blockers and Owner Decisions

- **Licences:** 496 files are marked `needs-licence`: 75 audio files, 278
  Futuristic files, 117 Modern files, 18 Retro space objects, six hangar films
  and the two base pictures of the Santa Adventure items. This is an unresolved
  clearance status, not a finding of infringement.
  See `asset-licensing.md`.
- **Origin:** the 14 game mode icons of Modern name an Iconify icon but are
  different drawings; who drew them is not recorded. The owner keeps them as they
  are (2026-12-26).
- **Reference material:** `Futuristic3D.jpg` is no longer needed (owner,
  2026-12-26). Existing
  owner reference sheets in `references/` guide visual direction but have no
  recorded licence. Confirm whether these references remain approved for
  internal art direction.
- **Art production:** final replacement art requires owner-supplied,
  commissioned or appropriately licensed assets. Do not treat generated
  placeholders or reference images as production-cleared art.
