# Asset Gaps

Genuine gaps, duplicates and owner decisions, checked on 2026-12-24 against 658
files under `assets/`. The manifest is the file-level source of truth. The
report of 2026-12-19 is kept in `docs/archive/asset-gaps-2026-12-19.md`.

## Broken or Missing Today

- The manifest matches all 658 files exactly once, with exact sizes.
  `tests/unit/asset-manifest.test.ts` checks file presence, size, duplicate
  paths and ids, and references from game data. No referenced file is missing.
- The 32 achievement badge icons are present and loaded by the statistics panel.
  The owner confirmed the Game-icons.net Space group as their origin; no licence
  is recorded. This is a clearance blocker, not a missing file.
- The six player and Xmas chassis sheets are loaded from
  `assets/images/styles/futuristic/ships/{player,xmas}/` by production and
  sandbox.
- The Futuristic folder holds 296 files, 27.72 MiB:
  - 110 have the manifest status `active`: six chassis sheets, 21 boss and enemy
    sprites, 18 space objects, 23 collectables, four boss projectiles, two
    explosion strips, 35 HUD elements and one mode icon. The game loads all of
    them.
  - 44 have the status `referenced`: icon button images named only in
    `css/components/icon-buttons-futuristic.css`, whose classes no control uses,
    so the game does not show them.
  - 142 have the status `needs_review`: 67 VFX files, 37 HUD elements, 25
    background tiles, six game-mode icons, five uncut HUD sheets and two
    collectables (`nick_changer_token` and `present`) that no game data names.
- `needs_review` does not mean "not loaded". The 25 Futuristic background tiles
  are loaded and shown by `js/modules/ui/parallax.ts` but still have that
  status, as do the 24 Modern tiles. The other 117 Futuristic files under review
  have no runtime path. Correcting a status is a manifest change.
- The 27 ship, boss and enemy images total 4.49 MiB, about 3 MiB above the
  recorded 1.5 MiB budget. All active files total 10.11 MiB;
  the 65 files connected on 2026-12-24 added 2.52 MiB of that.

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
  generic sprite; Futuristic owns 50 (five bosses, 16 enemies, 23 collectables,
  four boss projectiles and two explosion strips). Every other ID falls back to
  the base SVG file in `assets/images/design/`, including the burst shot in
  Futuristic. `SpriteCache` draws all of these as canvas rasters.
- The former Retro set (49 sprites) and Modern set (32 WebP files) are no longer
  in the tree.
- All three styles draw image backgrounds: tiles from `background/tiled/` and
  one space object per object cell from `background/spawnable-objects/`. No
  replacement Retro background is approved.
- Ship layers are assembled and varied from game state in code. The Futuristic
  player sheets provide fixed ship artwork with ten tiers and six modular rows;
  Retro and Modern use code-drawn layers.

## Remaining Art Work

- Need: Retro ship layers and objects
  - Current state: Drawn in code on the pixel grid; objects start from base SVGs
  - Remaining action: Complete the pixel-art layers on canvas and review the
    output
- Need: Modern ship, objects and effects
  - Current state: Hull from an SVG drawn on canvas; five effects in SVG, two of
    them approved; modules, shots, enemies and collectables on canvas
  - Remaining action: Move the canvas paths to SVG or CSS; settle the ion ring,
    transition ring, wrecks and the raster wreck image
- Need: Futuristic projectiles and collectables
  - Current state: 23 collectables and four boss projectiles mapped; the burst
    shot and the player and enemy shots do not use prepared art
  - Remaining action: The owner decides which colour file belongs to which enemy
    shot, then map them
- Need: Futuristic VFX
  - Current state: 67 of 73 files are not loaded; explosions play the fire and
    plasma strips
  - Remaining action: Integrate beams, ion bursts and boss effects with tests
- Need: Futuristic HUD
  - Current state: Prepared images on the panels, counters, meters, dials,
    buttons, form controls and dialogs of the game
  - Remaining action: Owner review; sandbox HUD; new exports of the hover
    buttons (ragged white edges) and of the main dialog window (it has a painted
    close button)
- Need: Futuristic player ships
  - Current state: Five standard designs and Santa, 10×6 WebP sheets
  - Remaining action: Verify layers, mounts and animation in production and
    sandbox
- Need: Futuristic colour visibility
  - Current state: Collectables now use full-colour art; enemies were hard to
    see in sampled screenshots
  - Remaining action: Review against the dark background
- Need: Sound recordings
  - Current state: 25 stems in three formats; origin confirmed by the owner
  - Remaining action: Establish the licence or replace the 75 files
- Need: Achievement badge icons
  - Current state: 32 referenced SVGs; source group confirmed by the owner
  - Remaining action: Establish licence and credit, or replace

The older requests for Modern raster art (background, explosion flipbooks,
collectables and badges) are superseded; see `asset-generation-briefs.md`.

## Blockers and Owner Decisions

- **Licences:** 533 files are marked `needs-licence`: 75 audio files, 32 badge
  icons, 296 Futuristic files, 112 Modern files and 18 Retro space objects. This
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
