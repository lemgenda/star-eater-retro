<!-- markdownlint-disable MD013 MD060 -->

# Asset Gaps

Current inventory snapshot: 2026-12-19 (384 files under `assets/`, 69.93 MiB).
The manifest is the file-level source of truth; this document records runtime
and style-contract gaps rather than repeating every asset row.

## Inventory Integrity

- Every tracked file under `assets/` has exactly one manifest entry; paths
  and byte sizes match the Git tree.
- The nested Futuristic collection contains 108 files (65.76 MiB): 17
  backgrounds, 17 HUD/radar and supporting-extra files, and 74 ship, enemy,
  boss, projectile and effect files.
- Six player top-down sheets are loaded by production and sandbox from the
  canonical shared directory. Of the 108 new files, 101 remain
  `needs_review` and one exact duplicate is marked separately. Their
  presence in the manifest is not evidence that they are all loaded.
- The 32 achievement badge icons are present and referenced by the statistics
  panel, but their provenance/licence evidence is not recorded. This is a
  clearance blocker, not a missing-file issue.

## Duplicates and Reuse

- `assets/images/branding/hud-top-star.svg` is byte-identical to
  `assets/images/design/collectable-gold-star.svg`. The branding copy is
  referenced from `index.html`; the design copy is part of the sprite
  registry. They currently have separate runtime roles, so consolidation
  requires changing the HTML and sprite references together.
- `assets/images/styles/futuristic/ships/bosses/cosmic-horror/vfx/vfx_cosmic_reality_warp (1).webp`
  is an exact duplicate of the same folder's `vfx_cosmic_reality_warp.webp`;
  the suffixed copy is marked duplicate in the manifest.
- Other byte-identical payloads occur across Modern colour-family IDs and
  Futuristic per-enemy VFX paths. Their logical paths are retained pending
  runtime/owner review; do not consolidate by hash alone.
- The 16 base enemy SVGs represent four silhouettes in four colour families.
  `SpriteCache` tints sprites, but the colour families carry gameplay
  meaning in the data. A future consolidation must preserve those logical
  IDs and verify tinting and fallback behaviour across styles.

## Generic Registry and Nested Futuristic Assets

- The generic style registry loads direct children of each style folder; it
  does not recursively register nested directories. The current direct-file
  counts are Retro 49, Modern 32 and Futuristic 0.
- Futuristic generic sprite IDs therefore fall back to the base sprite set.
  The six player top-down sheets are a separate specialized loader path;
  production and sandbox both use the canonical files under
  `assets/images/styles/futuristic/ships/{player,xmas}`.
- The other nested Futuristic backgrounds, HUD, extras, enemy/boss hulls,
  projectiles and effects have not yet been individually traced to runtime
  consumers. They remain an A1 audit item, not assumed production coverage.

## Style-Contract Gaps

- **Retro HUD:** the approved contract is canvas-first, but the production HUD
  remains DOM-driven. Move HUD presentation to canvas where practical while
  retaining HTML/CSS for accessibility and input functionality.
- **Modern 2D:** the approved contract is Iconify SVG or pure CSS only, with
  no additional raster images. The 32 legacy Modern WebP files remain active
  in the generic registry and must be replaced/removed from runtime use.
- **Futuristic 3D:** prepared images are required for every HUD element.
  The nested HUD assets are present but are not yet integrated into the
  production HUD; buttons, meters, counters, panels and modal controls need
  a complete asset/state mapping.
- **Futuristic game art:** the six player sheets are integrated. The remaining
  nested backgrounds, enemy/boss hulls, projectile and effect assets need
  consumer mapping, loading/fallback tests and visual review.
- The arena still has no dedicated production static background image; the
  current renderer uses generated background/hatching and the CSS starfield.
  The new Futuristic background assets are not yet wired to that path.

## Remaining Work

| Need | Current state | Remaining action |
| --- | --- | --- |
| Retro sprite set | 49 direct style assets | Visual review and verify fallbacks |
| Retro HUD | DOM-driven production HUD | Move canvas-capable presentation to canvas; preserve accessible HTML controls |
| Modern sprite set | 32 legacy WebP files still active | Replace with Iconify SVG/CSS; do not commission raster assets |
| Futuristic asset pack | 108 files, 65.76 MiB; six player sheets active; 101 needs review; one duplicate | Trace every remaining group, review budget and provenance |
| Futuristic HUD | Nine files in the nested HUD folder plus radar/support assets | Map prepared imagery to every HUD element and modal control |
| Futuristic enemies/bosses/effects | Nested assets present; generic registry has no Futuristic direct files | Add specialized loaders and production/sandbox visual coverage |
| Modern background/effects | Existing CSS/code paths | Keep CSS/code; no additional raster art |
| Sound recordings | 25 stems in three formats | Establish provenance/licence or replace the 75 files |
| Achievement badge icons | 32 referenced SVGs | Establish provenance/licence or replace the icons |

The six additional collectables (Structural Element, Armour Plate,
Shield Generator, Engine Parts, Star Energy and Alien Laser) are represented
in the current inventory; they are not missing-file work.

## Blockers and Owner Decisions

- **Asset provenance and licences:** 215 files are marked `needs-licence`:
  75 recorded sound files, 32 achievement badge icons and 108 Futuristic
  files. Their original source/licence evidence is not recorded. This is an
  unresolved clearance status, not a finding of infringement.
- **Futuristic asset budget:** the former 1.5 MiB budget was based on the
  previous 49-file pack. The current nested collection is 65.76 MiB. Confirm
  a new budget or approve a compression/remediation plan; do not delete or
  silently downsample owner-supplied assets.
- **Reference material:** `Futuristic3D.jpg` has not been supplied.
  Existing owner reference sheets in `references/` guide visual direction
  but have no recorded licence. Confirm whether these references remain
  approved for internal art direction.
- **Art production:** final replacement art requires owner-supplied,
  commissioned or appropriately licensed assets. Do not treat generated
  placeholders or reference images as production-cleared art.
