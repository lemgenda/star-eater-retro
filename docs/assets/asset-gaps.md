# Asset Gaps

Genuine gaps, duplicates and owner decisions, checked on 2026-12-24 against 710
files under `assets/`. The manifest is the file-level source of truth.

## Broken or Missing Today

- The manifest matches all 710 files exactly once, with exact sizes.
  `tests/unit/asset-manifest.test.ts` checks file presence, size, duplicate
  paths and ids, and references from game data. No referenced file is missing.
- The 32 achievement badge icons are present and loaded by the statistics panel.
  The owner confirmed the Game-icons.net Space group as their origin; no licence
  is recorded. This is a clearance blocker, not a missing file.
- The six player and Xmas chassis sheets are loaded from
  `assets/images/styles/futuristic/ships/{player,xmas}/` by production and
  sandbox.
- The Futuristic folder holds 312 files, 26.71 MiB:
  - 195 have the manifest status `active`: six chassis sheets, 21 boss and enemy
    sprites, 18 space objects, 23 collectables, 12 projectile sheets, eight
    enemy beams, four player beams, six ion bursts, two explosion strips, 48 HUD
    elements, 40 icon button images, two mode icons and five mission icons. The
    game loads all of them.
  - 14 have the status `referenced`: the images of seven icon buttons
    (`game-specs`, `hotseat-coop`, `network-coop`, `sandbox`, `skynet`,
    `skynet-home-team`, `skynet-team`) that have rules in
    `css/components/icon-buttons-futuristic.css` but no control yet.
  - 12 have the status `unused`: single-frame projectiles in the boss and enemy
    folders, replaced by the sheets in `ships/vfx/projectiles/`.
  - 91 have the status `needs_review`: 29 VFX files, 25 HUD elements, 25
    background tiles, five game-mode icons, five uncut HUD sheets and two
    collectables (`nick_changer_token` and `present`) that no game data names.
- `needs_review` does not mean "not loaded". The 25 Futuristic background tiles
  are loaded and shown by `js/modules/ui/parallax.ts` but still have that
  status, as do the 24 Modern tiles. The other 66 Futuristic files under review
  have no runtime path. Correcting a status is a manifest change.
- All active Futuristic files total 14.03 MiB, within the 15 MiB budget the owner
  set on 2026-12-24.
- Every raster image was audited on 2026-12-24, and 127 damaged ones were
  repaired: fringed or holed HUD parts, pickups and ships with missing pieces,
  black or white remains of a removed background, and Modern space objects with
  black streaks. The original files stay in the git history.

## Duplicates and Near-Duplicates

- `assets/images/branding/hud-top-star.svg` is byte-identical to
  `assets/images/design/collectable-gold-star.svg`. The branding copy is
  referenced from `index.html`; the design copy is part of the sprite registry.
  They have separate runtime roles, so consolidation requires changing the HTML
  and sprite references together.
- The tree holds 37 groups of byte-identical files. Some are intended copies,
  such as the Modern mode icons in `hud-icons/` and `icon-buttons/`. Do not
  delete any without the owner's confirmation.
- The 16 base enemy SVGs represent four silhouettes in four colour families.
  `SpriteCache` tints sprites, but the colour families carry gameplay meaning in
  the data. A future consolidation must preserve those logical IDs and verify
  tinting and fallback behaviour across styles; do not remove the files based on
  byte similarity alone.

## Existing Fallbacks and Style Coverage

- `AssetRegistry` resolves style files by logical ID. Retro and Modern own no
  generic sprite; Futuristic owns 58 (five bosses, 16 enemies, 23 collectables,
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

- **Licences:** 580 files are marked `needs-licence`: 75 audio files, 32 badge
  icons, 312 Futuristic files, 161 Modern files and 18 Retro space objects. This
  is an unresolved clearance status, not a finding of infringement. See
  `asset-licensing.md`.
- **Origin:** 162 images added on 2026-12-23 have no origin statement. 54 of
  them, the space objects, are shown in the game.
- **Reference material:** `Futuristic3D.jpg` has not been supplied. Existing
  owner reference sheets in `references/` guide visual direction but have no
  recorded licence. Confirm whether these references remain approved for
  internal art direction.
- **Art production:** final replacement art requires owner-supplied,
  commissioned or appropriately licensed assets. Do not treat generated
  placeholders or reference images as production-cleared art.
