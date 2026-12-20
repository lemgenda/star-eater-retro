<!-- markdownlint-disable MD013 MD060 -->

# Asset Gaps

Current inventory snapshot: 2026-12-20 (432 files under `assets/`, 71.76 MiB).
The manifest is the file-level source of truth; this document records runtime
and style-contract gaps rather than repeating every asset row.

## Inventory Integrity

- Every tracked file under `assets/` has exactly one manifest entry; the
  432 paths and byte sizes match the Git tree.
- The nested Futuristic collection contains 155 files (67.57 MiB): 42
  backgrounds/environment assets, 23 standard collectables, eight extras,
  nine HUD atlases and 73 ship, enemy, boss and effect assets.
- Six player top-down sheets are loaded by production and sandbox. Runtime
  mapping also covers 16 enemy hull variants, five boss hulls, 23 standard
  collectables, 25 tiled background layers and two spawnable-object atlases.
  Of the 155 Futuristic files, 77 are active and 78 remain `needs_review`.
  Their presence in the manifest is not evidence that all are loaded.
- The 32 achievement badge icons are present and referenced by the statistics
  panel, but their provenance/licence evidence is not recorded. This is a
  clearance blocker, not a missing-file issue.

## Duplicates and Reuse

- `assets/images/branding/hud-top-star.svg` is byte-identical to
  `assets/images/design/collectable-gold-star.svg`. The branding copy is
  referenced from `index.html`; the design copy is part of the sprite
  registry. They currently have separate runtime roles, so consolidation
  requires changing the HTML and sprite references together.
- The duplicate `assets/images/branding/hud-top-star.svg` is byte-identical
  to `assets/images/design/collectable-gold-star.svg`; the two files retain
  separate runtime roles pending an owner-approved consolidation.
- The exact duplicate Futuristic Cosmic Reality Warp copy was removed and
  its manifest record deleted. Other byte-identical payloads across colour
  families retain separate logical paths pending runtime/owner review; do
  not consolidate by hash alone.
- The 16 base enemy SVGs represent four silhouettes in four colour families.
  `SpriteCache` tints sprites, but the colour families carry gameplay
  meaning in the data. A future consolidation must preserve those logical
  IDs and verify tinting and fallback behaviour across styles.

## Generic Registry and Nested Futuristic Assets

- The generic style registry maps 49 Retro IDs and 32 Modern IDs from their
  style folders. Futuristic maps 44 logical IDs: 21 enemy/boss sprites and
  23 standard collectables from explicit nested paths.
- The six player top-down sheets are a separate shared loader path;
  production and sandbox both use the canonical files under
  `assets/images/styles/futuristic/ships/{player,xmas}`.
- Futuristic projectiles and most VFX, extras and HUD components remain
  unintegrated. The manifest distinguishes those 78 pending assets from the
  77 files with verified runtime mappings.

## Style-Contract Gaps

- **Retro HUD:** the approved contract is canvas-first, but the production HUD
  remains DOM-driven. Move HUD presentation to canvas where practical while
  retaining HTML/CSS for accessibility and input functionality.
- **Modern 2D:** the approved contract is Iconify SVG or pure CSS only, with
  no additional raster images. The 32 legacy Modern WebP files remain active
  in the generic registry and must be replaced/removed from runtime use.
- **Futuristic 3D HUD:** the primary HUD frame atlas, topbar controls and
  dialog frame artwork are wired behind semantic DOM. Fill masks, cooldown
  rings, power buttons and general modal controls remain incomplete and need
  a full asset/state mapping plus responsive visual review.
- **Futuristic game art:** six player sheets, 16 enemy hulls, five boss hulls,
  23 standard collectables and the randomized tiled background compositor
  are mapped. Projectile VFX, major effects, remaining extras and untiled
  background art still need consumer mapping and visual review.
- The two seasonal-only Futuristic collectables are intentionally excluded
  until their event rules are supplied.

## Remaining Work

| Need | Current state | Remaining action |
| --- | --- | --- |
| Retro sprite set | 49 direct style assets | Visual review and verify fallbacks |
| Retro HUD | DOM-driven production HUD | Move canvas-capable presentation to canvas; preserve accessible HTML controls |
| Modern sprite set | 32 legacy WebP files still active | Replace with Iconify SVG/CSS; do not commission raster assets |
| Futuristic asset pack | 155 files, 67.57 MiB; 77 active; 78 needs review | Trace remaining VFX/HUD/extras, review budget and provenance |
| Futuristic HUD | Primary frame/topbar/dialog atlases wired; fills, cooldowns and general controls pending | Complete meter, cooldown, power-button and modal-control mapping |
| Futuristic enemies/bosses/effects | 21 enemy/boss hulls mapped; projectile and major VFX sheets pending | Integrate only after source, frame layout and ownership review |
| Modern background/effects | Existing CSS/code paths | Keep CSS/code; no additional raster art |
| Sound recordings | 25 stems in three formats | Establish provenance/licence or replace the 75 files |
| Achievement badge icons | 32 referenced SVGs | Establish provenance/licence or replace the icons |

The six additional collectables (Structural Element, Armour Plate,
Shield Generator, Engine Parts, Star Energy and Alien Laser) are represented
in the current inventory; they are not missing-file work.

## Blockers and Owner Decisions

- **Asset provenance and licences:** 263 files are marked `needs-licence`:
  75 recorded sound files, 32 achievement badge icons, 155 Futuristic files
  and the referenced Modern Santa icon. Their original source/licence evidence is not recorded. This is an
  unresolved clearance status, not a finding of infringement.
- **Futuristic asset budget:** the former 1.5 MiB budget was based on the
  previous 49-file pack. The current nested collection is 67.57 MiB. Confirm
  a new budget or approve a compression/remediation plan; do not delete or
  silently downsample owner-supplied assets.
- **Reference material:** `Futuristic3D.jpg` has not been supplied.
  Existing owner reference sheets in `references/` guide visual direction
  but have no recorded licence. Confirm whether these references remain
  approved for internal art direction.
- **Art production:** final replacement art requires owner-supplied,
  commissioned or appropriately licensed assets. Do not treat generated
  placeholders or reference images as production-cleared art.
