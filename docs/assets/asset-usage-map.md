<!-- markdownlint-disable MD013 MD060 -->

# Asset Usage Map

Runtime loading and presentation were checked against the asset-integration
branch. `asset-manifest.json` is the file-level source of truth; this document
distinguishes assets that are actually rendered from assets that are merely
present in the repository.

## Base sprite registry

- Base design art is under `assets/images/design/*.svg`.
- `AssetRegistry` maps style assets by logical filename and
  `SpriteCache.load(style)` resolves the selected style with per-ID fallback
  to the base design art.
- The generic Vite style globs in `js/modules/render/asset-registry.ts`
  remain root-only (`styles/<style>/*`). Futuristic collectables are loaded
  through a separate explicit nested-folder alias map. The 21 nested
  Futuristic boss/enemy sprites are also mapped to gameplay logical IDs.
  Modern collectables, Modern player/enemy art, Futuristic HUD atlases and
  most VFX still require their own runtime integration; their presence does
  not mean they are loaded by SpriteCache.
- SpriteCache rasterizes loaded SVGs into Canvas2D. That path is not an
  acceptable final renderer for the Modern contract, which requires inline
  SVG or CSS for Modern game objects and ship components.

## Modern style

### HUD icons

- `index.html` marks the 21 HUD image elements with `data-style-icon`.
- `js/modules/app/style-presenter.ts` switches those images to
  `assets/images/styles/modern/hud/` when Modern is selected and restores
  the branding icons for other styles.
- `js/modules/app/settings-presenter.ts` keeps the mute on/off icon in sync
  with the selected style and mute state.
- The 16 style-local SVGs cover the 21 HUD image elements: 15 static icon
  keys plus the dynamically toggled `sound-off` state. They cover high score,
  pause, sound on/off, score, level, lives, shield, star count, ammo, nose beam,
  Star Power, radar, Ion Pulse, Endless and StarBlaster.
- The brand logo remains a branding asset. Dialog controls are text-labelled.
  The stats/profile dialog inserts achievement badge SVGs from the shared
  `assets/images/badge-icons/` folder (32 files); these are cross-style art,
  not Modern-specific assets.

### Collectables and player/enemy art

- `collectables/collectables-icons.css` is imported by
  `css/components/style-modern.css` and references the 25 SVG files in the
  same folder directly (23 gameplay kinds plus two additional assets).
- The SCSS source is `collectables/_collectables.scss`.
- The production collectable renderer still uses its Canvas2D painter; the
  Modern SVG mask classes are not yet the complete Modern runtime rendering
  path.
- `player-enemies/` contains the player/Santa art, four enemy archetypes,
  five boss shapes and nine per-entity CSS fill styles. `santa.svg` is used by
  the production player painter and sandbox preview. The nine enemy/boss SVGs
  now embed standard path data in their `d` attributes; sibling CSS supplies
  `fill: currentColor`. Insert them inline for sibling styling to apply; no
  nonstandard CSS `d: path(...)` declarations remain.
- No Modern-specific projectile SVGs or player-decal art are present;
  implement those as inline SVG or pure CSS under the Modern rendering contract.
- The player/enemy CSS is imported by `style-modern.css`. The shared wrapper
  source is `player-enemies/_player-enemies.scss`; the checked-in CSS output
  is `player-enemies/player-enemies.css`.

## Shared achievement badge icons

- `assets/images/badge-icons/` contains 32 SVG achievement badges.
- `js/modules/ui/stats-panel.ts` eagerly loads them for the stats/profile
  dialog's achievement list and badge showcase.
- These badges are shared across visual styles, so they remain in the shared
  folder rather than being duplicated under `styles/modern/`.

## Futuristic style

### Player ship

- Production loads the configured Futuristic player sheets from
  `assets/images/styles/futuristic/ships/player/` and the Santa sheet from
  `ships/xmas/` through `js/modules/render/futuristic-ship-sheets.ts`.
- The sandbox reads the same relative sheet names from
  `data/ship-appearance.json`, resolving them under
  `../assets/images/styles/futuristic/ships/`.
- The separate `sandbox/assets/` copy tree has been removed on this branch;
  the Santa preview uses `assets/images/styles/modern/player-enemies/santa.svg`.

### Per-level background

- `js/modules/ui/futuristic-background.ts` creates a seeded composition
  from all six `background-layer-extension-tile-*.jpg` base tiles.
- Every tile receives one of the four Stars variants. Gasses and Galaxy
  objects are independently assigned to a random subset of one to six tiles.
- `Parallax` rebuilds the scene on level changes and new runs without
  advancing the simulation RNG.
- `js/main.ts` creates `Parallax` on `#starfield` and updates it from the
  live world on each render frame.
- `css/components/starfield.css` lays the tiles out in a 3x2 grid and
  composites the black-backed Stars, Gasses and Galaxy plates with
  `mix-blend-mode: screen`. Their movement speeds reflect their depth:
  Stars slowest, Gasses intermediate, Galaxy objects fastest.

### Remaining prepared-image groups

- `assets/images/styles/futuristic/collectables/` contains 25 sprites.
  The 23 gameplay sprites are mapped to the `collectable-*` logical IDs in
  `AssetRegistry` and rendered by `CollectablePainter`; `SpriteCache` keeps
  their prepared colours intact. `present` and `nick_changer_token` are not
  current `CollectableKind`s and remain unused.
- `futuristic/hud/` contains nine prepared HUD atlases; slicing metadata and
  style-specific DOM integration for all HUD elements/controls remain open.
- Most of the 52 nested VFX sheets are not yet connected to production
  presenters. Their frame layout, orientation, edge quality and runtime
  mapping still need verification.
- Five boss and 16 enemy WebP sprites are explicitly mapped from their
  nested folders to the gameplay IDs consumed by the presenters. The
  remaining nested VFX sheets are not covered by this mapping.

## CSS and SCSS

The project currently builds CSS but has no Sass compiler step. The three
Modern folders have SCSS authoring sources and checked-in CSS outputs; the
SCSS files are not compiled automatically. The CSS outputs are imported by
`style-modern.css`.

## Verification boundary

The manifest records file presence, size, source/licence status and known
references. It does not certify that an asset has been visually reviewed,
that a sprite sheet's frame geometry is correct, or that a style meets its
full rendering contract. Those claims require runtime screenshots and
source-level verification.
