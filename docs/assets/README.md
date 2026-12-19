<!-- markdownlint-disable MD013 MD060 -->

# Asset Inventory

Stage 0 of `docs/modular-ship-prompt-pack.md`, originally taken at v0.38.2 and maintained as the repository asset set changes. The manifest below is the current inventory snapshot (generated 2026-12-19).

## Files

| File | Holds |
| --- | --- |
| `asset-manifest.json` | One record per file under `assets/` |
| `asset-catalogue.md` | Every file by category, exact byte size and recorded metadata |
| `asset-usage-map.md` | How each group is loaded and used, including assets not yet connected to runtime |
| `asset-gaps.md` | Missing, duplicate and placeholder assets |
| `asset-licensing.md` | Sources, licences, credits and owner review actions |
| `style-asset-matrix.md` | What each style reuses and needs |
| `asset-generation-briefs.md` | Briefs for art a style still needs |
| `futuristic-art-direction.md` | The look and budget of Futuristic 3D |

The manifest schema is `tooling/asset-manifest.ts` (zod). `tests/unit/asset-manifest.test.ts` fails when the manifest and files drift apart: missing or duplicate files, deleted files, incorrect sizes, inactive data-named sprites or sounds, and assets with unrecorded licences not flagged for owner review.

Update the manifest in the same commit as any asset change. Unknown metadata is intentionally null or unassigned; do not infer dimensions, frame layout, runtime use or provenance from filenames.

## Totals

384 files, 69.93 MiB (files under `assets/`; the separate ship workbench source sheets under `sandbox/assets/` are maintained separately).

| Category | Files |
| --- | ---: |
| Sound Effects | 75 |
| Enemies | 64 |
| Collectibles | 52 |
| Menus and Modals | 44 |
| Bosses | 38 |
| HUD and Gameplay UI | 26 |
| Backgrounds and Environments | 17 |
| Enemy Weapons | 14 |
| Player Ship | 12 |
| Projectiles | 12 |
| Fonts | 9 |
| Explosions and Impacts | 7 |
| Other Media | 5 |
| Player Weapons | 5 |
| Branding | 4 |

| Usage status | Files | Note |
| --- | ---: | --- |
| active | 241 | Loaded and shown or played |
| duplicate | 1 | Recorded duplicate |
| referenced | 32 | Referenced but not used as gameplay sprite art |
| unknown | 108 | Nested Futuristic pack; runtime use not yet verified |
| unused | 2 | Retained files |

| Licence | Files | Note |
| --- | ---: | --- |
| CC-BY-4.0 | 44 | Font Awesome Free 7.1.0 |
| Not recorded | 215 | Provenance/licence owner review |
| OFL-1.1 | 9 | OFL 1.1 font files |
| Project-owned | 116 | Recorded project-created assets |

The 215 files with unrecorded licences comprise 75 recorded sound files, 32 badge icons and 108 newly added nested Futuristic assets. The new pack's source and licence are not recorded in the repository, so it is conservatively flagged `needs-licence` pending owner confirmation. This is a clearance status, not a finding of infringement.

The manifest contains no video, 3D model, shader or material files. The nested Futuristic pack consists of raster images; its runtime use is not yet established. Music is synthesised; no music file exists.

## Style Art

- `assets/images/styles/retro/`: 49 top-level PNG sprite overrides, registered by the flat logical sprite registry.
- `assets/images/styles/modern/`: 32 top-level WebP sprite overrides, registered by the flat logical sprite registry.
- `assets/images/styles/futuristic/`: 108 newly added nested PNG, JPEG and WebP assets across backgrounds, extras, HUD, ships and effects. There are currently no top-level files for the flat logical sprite registry. The nested pack is inventoried but not yet shown to be loaded by production or sandbox runtime code.

The production Futuristic modular ship-sheet loader remains configured to load sheets from `sandbox/assets/player/*.webp` and `sandbox/assets/xmas/*.webp`. Those workbench source sheets are separate from the 108 nested assets under `assets/images/styles/futuristic/` and are not included in this manifest.

Retro and Modern sprite sets continue to use their existing style-specific rendering paths. Do not treat the nested Futuristic inventory as proof of integration; trace each asset family to a runtime loader and rendered state during P1-A.

## Reference Material

- `Futuristic3D.jpg` (the original Futuristic style reference) is not in the repository. Owner-supplied reference sheets are kept in `references/` (see its README); they are references, not game assets, and are not in the `assets/` manifest.
- No third-party art or image-model provenance is recorded for the new nested Futuristic pack. Confirm ownership and licence before marking those files cleared.
