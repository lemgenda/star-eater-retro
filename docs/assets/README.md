<!-- markdownlint-disable MD013 MD060 -->

# Asset Inventory

Current canonical inventory for the repository's `assets/` tree, reconciled against the current `main` image source on 2026-12-20. The repository's `assets/images/` directory is the image SSOT; A1 preserves the current main image blobs.

## Files

| File | Holds |
| --- | --- |
| `asset-manifest.json` | One record per file under `assets/` |
| `asset-catalogue.md` | Every file by category, size, measured dimensions and status |
| `asset-usage-map.md` | How asset groups are loaded and drawn |
| `asset-gaps.md` | Runtime and style-contract gaps |
| `asset-licensing.md` | Sources, licences and clearance actions |
| `style-asset-matrix.md` | Owner-approved style contracts and implementation state |
| `asset-generation-briefs.md` | Historical and active art briefs |
| `futuristic-art-direction.md` | Futuristic art direction and budget |

The manifest schema is `tooling/asset-manifest.ts`; `tests/unit/asset-manifest.test.ts` checks exact path coverage, unique IDs, current byte sizes, Futuristic HUD PNG dimensions, data sprite activation, sound activation, valid usage references and licence flags.

## Canonical totals

- **479 files** under `assets/`, **37.07 MiB** total.
- **395 image files** under `assets/images/`; the current main and A1 image trees are identical.
- **161 Futuristic files**, **32.63 MiB**; 77 have verified runtime mappings and 84 remain under review.
- **32 achievement badge icons** remain present and require provenance/licence confirmation.

| Usage status | Files |
| --- | ---: |
| active | 286 |
| referenced | 33 |
| unused | 2 |
| duplicate | 1 |
| needs_review | 157 |

| Licence | Files |
| --- | ---: |
| Not recorded | 342 |
| Project-owned | 84 |
| CC-BY-4.0 | 44 |
| OFL-1.1 | 9 |

The 342 assets with unrecorded licence evidence are flagged `needs-licence`. This is a clearance status, not a finding of infringement. See `asset-licensing.md` for the owner actions.

## Runtime mapping baseline

- **Retro:** 49 style-owned generic sprite files are registered; canvas-native ship components and effects are shared with the sandbox. The canvas-first HUD remains incomplete.
- **Modern:** `modern: {}` is deliberate. The 32 legacy Modern WebP files are not registered; the style contract remains Iconify SVG or pure CSS, with no additional raster art and no gradients.
- **Futuristic:** 44 generic logical sprites are registered: 21 nested enemy/boss hulls and 23 standard collectables. The separate ship-sheet loader covers six player/Xmas chassis. The background compositor uses 25 tiled layers and two spawnable-object atlases. These 77 mapped assets are active; 84 other Futuristic files remain under review and are not assumed to be runtime-integrated.

Two seasonal-only Futuristic collectables remain excluded until the event rules are approved. Do not infer runtime coverage from file presence or manifest status alone.

## Licensing and budget

All 161 Futuristic assets have unrecorded source/licence evidence and remain owner-clearance items. The Futuristic folder is 32.63 MiB, above the historical 1.5 MiB budget. Do not silently change the budget, delete owner-supplied assets or downsample artwork; obtain owner approval or a measured remediation plan.
