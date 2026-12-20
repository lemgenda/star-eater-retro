<!-- markdownlint-disable MD013 MD060 -->

# Asset Gaps

Inventory snapshot: 2026-12-20 (446 files under `assets/`, 44.71 MiB).
The manifest currently matches the repository asset tree exactly: no missing
paths, stale paths or file-size mismatches.

## Provenance and clearance

- 278 assets have no recorded licence/provenance and are flagged
  `needs-licence`. This includes the existing 75 sound files and 32
  achievement badge icons, plus 171 new Modern/Futuristic art files whose
  original source and licence have not yet been recorded.
- The 16 Modern HUD icons copied from the branding set inherit the source
  entries' licence and attribution status.
- A missing licence record is a clearance blocker, not a finding of
  infringement. Confirm the original source, licence and attribution before
  production approval.

## Modern style

- 25 collectable SVGs are present: 23 current gameplay kinds plus
  `present` and `nick_changer_token`. The CSS mask catalogue references
  the SVG files directly, but the production collectable renderer still
  uses Canvas2D and does not yet consume the Modern SVG/CSS rendering path.
- 11 player/enemy SVGs are present. Nine enemy/boss SVGs use class-only paths
  whose geometry comes from sibling CSS; they must be inserted inline.
  The current production renderer does not yet use this inline-SVG art.
- 16 Modern HUD SVGs cover the 21 HUD image elements (15 static icon keys
  plus the dynamically toggled `sound-off` state). Style switching is wired
  through `StylePresenter`; mute state is wired through `settings-presenter`.
- No Modern-specific projectile SVGs or player-decal art are present. The
  three projectile logical sprites and decal layer must be implemented as
  inline SVG or pure CSS under the Modern rendering contract, not as raster
  images.
- The stats/profile dialog uses 32 shared achievement badge SVGs from
  `assets/images/badge-icons/`; other modal controls are text-labelled.
  No additional modal icon set is missing. Keep these shared assets out of
  the Modern folder to avoid style-specific duplicates.
- SCSS authoring files exist for collectables, player/enemies and HUD, with
  checked-in CSS outputs. Automated Sass compilation is not configured.

## Futuristic style

- The six base background tiles and four variants for each of Stars, Gasses
  and Galaxy objects are now used by a per-level composition generator.
  Stars are present on every tile; Gasses and Galaxy objects each appear on
  a random subset of one to six tiles. Browser visual verification is still
  required for the 3x2 crop, layer brightness, parallax and mobile view.
- Two older `image_*.jpg` background files remain unclassified.
- Two spawnable Galaxy object atlases are inventoried separately from the
  parallax Galaxy layer and are not yet integrated.
- The 23 gameplay Futuristic collectable sprites are mapped to the
  production collectable renderer. The additional `present` and
  `nick_changer_token` files are not current `CollectableKind`s and remain
  unused.
- The active Futuristic inventory is 12.62 MiB across 68 assets. The
  existing 1.5 MiB budget was applied to the 27 ship/boss/enemy sprites;
  those total 1.61 MiB and exceed it by 0.11 MiB. The 23 collectables add
  1.17 MiB and the 18 background tile/layer images add 9.83 MiB. Treat those
  as separate runtime payloads and establish a per-scene background transfer
  budget; do not compare the entire 12.62 MiB inventory to the ship-only cap.
- Nine Futuristic HUD atlas images are present, but atlas slice metadata and
  prepared-image integration for all HUD elements and controls remain open.
- Most of the 52 nested VFX sheets are not connected to production
  presenters. Frame counts, row geometry, alpha bounds, orientation,
  tileability and edge quality still require binary-level and visual review.
- Five boss and 16 enemy WebP sprites are now mapped to their gameplay
  logical IDs. Their prepared VFX sheets remain separate and unintegrated.

## Shared sandbox/game assets

- The sandbox's duplicate `sandbox/assets/` tree has been removed on the
  asset-integration branch.
- The sandbox now resolves player sheets from
  `assets/images/styles/futuristic/ships/` and its Santa preview from the
  shared Modern player/enemy folder.
- Production and sandbox therefore use the same source assets; no sandbox
  copy should be reintroduced.

## Remaining rendering-contract blockers

- Modern production rendering still uses Canvas2D for ship modules,
  projectiles, beams and effects. The required SVG/CSS-only path remains
  incomplete.
- Retro production HUD and sandbox telemetry are not yet canvas-first.
- Futuristic prepared-image coverage is incomplete for HUD, VFX,
  projectiles and collectables. The background work does not close those
  separate requirements.
- No full visual sign-off is claimed without production and sandbox
  screenshots across all three styles, ranks and encounter states.

## Owner actions

| Need | Current state | Remaining action |
| --- | --- | --- |
| New Modern/Futuristic art provenance | 171 assets unrecorded | Confirm original source, licence and attribution |
| Legacy background images | Two `image_*.jpg` files | Confirm intended role or mark obsolete |
| Spawnable Galaxy object atlases | Two PNGs present | Define frame/slice metadata and runtime use |
| Futuristic HUD | Nine atlases present | Define slices and integrate every HUD element/control |
| Futuristic VFX | 52 sheets present | Verify dimensions, frame geometry, alpha, orientation and edge quality; integrate |
| Futuristic collectables | 23 gameplay sprites mapped; two extra files unused | Keep the two non-gameplay assets out of the active registry unless a new kind is introduced |
| Modern collectables | 25 SVGs present | Replace Canvas2D collectable drawing with SVG/CSS presentation |
| Modern player/enemy art | 11 SVGs plus CSS | Inline the path-based SVGs and integrate them in the Modern renderer |
| SCSS build | Three authoring sources and CSS outputs | Add Sass compilation if automatic output generation is required |
| Visual verification | Source-level changes in progress | Capture and review production and sandbox screenshots |
