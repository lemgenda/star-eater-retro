<!-- markdownlint-disable MD013 -->

# A1 asset reconciliation — 2026-12-20

## Source-of-truth rule

The authoritative image source is the repository's `assets/images/` directory. `main:assets/images/` is the canonical image source for this reconciliation; the compared `main` ref below is the current integration baseline at the time of this snapshot. A1 must not introduce branch-only images into the canonical image set unless a verified current consumer or explicit asset requirement justifies retaining them.

## Compared refs

- Canonical source baseline: `main` at `3e49c240e95f746a92d6a93b812a04b049e37ca1`.
- A1 working branch comparison snapshot: `audit/a1-runtime-completion` at `94b2473b03e043ed1e82f44c03418216f005238d`.
- Comparison is against the full tracked `assets/images/` tree and the committed asset manifests at those exact refs.

## Inventory delta

| Measure | main | A1 |
| --- | ---: | ---: |
| Manifest entries under `assets/` | 479 | 432 |
| Tracked files under `assets/images/` | 395 | 348 |

The image-tree comparison reports 107 paths present only on main, 60 paths present only on A1, and 62 shared paths whose blob contents differ. The net manifest difference is 47 entries. These are different measures: the manifest includes non-image assets too.

## Reconciliation decisions

1. **Preserve main-only files.** They are part of the current canonical source tree and must not be dropped during A1 integration. This includes the new Modern SVG/CSS artwork, Modern tiled background assets, and the current Futuristic VFX/projectile assets.
2. **Do not bulk-delete A1-only files.** Their absence from main is not sufficient evidence that they are obsolete. They are split into legacy Futuristic backgrounds, Futuristic extras atlases, five branch-only VFX files, and legacy Modern WebP sprites. Each group needs consumer/reference verification before removal or retention.
3. **Use main's version for shared changed paths as the default merge result, not an unconditional replacement rule.** All 62 changed image paths are under Futuristic. Confirm dimensions, frame layout, visual content, and runtime consumer expectations before deciding whether any A1 version contains required frames or orientation data.
4. **Preserve the five newer main ion-burst files.** The current main tree has these paths in `ships/vfx/ion-burst/`; they are not interchangeable with older branch-only/top-level VFX naming.
5. **Do not treat manifest counts as runtime coverage.** The manifest is a file inventory; active/referenced/unused classifications and actual runtime loading must be validated independently.

## A1-only image paths

### Futuristic legacy backgrounds (15)

- `assets/images/styles/futuristic/background/tiled/background-layer-central-tile.jpg`
- `assets/images/styles/futuristic/background/tiled/background-layer-extension-tile1.jpg`
- `assets/images/styles/futuristic/background/tiled/background-layer-extension-tile2.jpg`
- `assets/images/styles/futuristic/background/tiled/background-layer-extension-tile3.jpg`
- `assets/images/styles/futuristic/background/tiled/background-layer-extension-tile4.jpg`
- `assets/images/styles/futuristic/background/tiled/paralax-layer-planets-tile1.png`
- `assets/images/styles/futuristic/background/tiled/paralax-layer-planets-tile2.png`
- `assets/images/styles/futuristic/background/tiled/paralax-layer-stars-tile1.png`
- `assets/images/styles/futuristic/background/tiled/paralax-layer-stars-tile2.png`
- `assets/images/styles/futuristic/background/untiled/background-map-desaturated.jpg`
- `assets/images/styles/futuristic/background/untiled/background-map-galaxy.jpg`
- `assets/images/styles/futuristic/background/untiled/background-map-space.jpg`
- `assets/images/styles/futuristic/background/untiled/background-planet-orbit-top.jpg`
- `assets/images/styles/futuristic/background/untiled/background-planet-orbit.jpg`
- `assets/images/styles/futuristic/background/untiled/background-planets-close.jpg`

### Futuristic extras atlases (8)

- `assets/images/styles/futuristic/extras/hud-radar-map.png`
- `assets/images/styles/futuristic/extras/markers.png`
- `assets/images/styles/futuristic/extras/orbital-objects.png`
- `assets/images/styles/futuristic/extras/resources.png`
- `assets/images/styles/futuristic/extras/selectors.png`
- `assets/images/styles/futuristic/extras/ships-fraction-a.png`
- `assets/images/styles/futuristic/extras/ships-fraction-b.png`
- `assets/images/styles/futuristic/extras/ships-fraction-c.png`

### Futuristic branch-only VFX (5)

- `assets/images/styles/futuristic/ships/bosses/meteor-commander/vfx/vfx_big_meteor_split_topdown.webp`
- `assets/images/styles/futuristic/ships/bosses/meteor-commander/vfx/vfx_meteor_spread_topdown.webp`
- `assets/images/styles/futuristic/ships/bosses/meteor-commander/vfx/vfx_orbital_strike_topdown.webp`
- `assets/images/styles/futuristic/ships/enemies/shooter/vfx/vfx_proj_tieal.webp`
- `assets/images/styles/futuristic/ships/player/vfx/vfx_beam.webp`

### Legacy Modern WebP sprites (32)

These are A1-only paths under `assets/images/styles/modern/`. They conflict with the current Modern 2D contract (SVG/CSS only), but removal still requires confirmation that no active runtime, fallback, sandbox, or compatibility path references them. Do not copy them into the reconciled Modern runtime pack.

## Main-only image groups

- **Futuristic:** 34 paths: two seasonal-only collectables plus 32 ship/VFX paths, including canonical projectile/beam VFX, five ion-burst variants and corrected/renamed effects. Keep main's versions as the integration default. The two collectables are intentionally deferred until the event rules are approved.
- **Modern:** 73 paths, including the SVG/CSS collectables, HUD, enemy/boss/player artwork, and tiled background layers. Keep these from main; the Modern contract remains SVG/CSS rather than legacy raster sprites.

## Shared changed image paths

There are 62 shared Futuristic image paths with different Git blob SHAs. The exact set includes boss hulls and boss VFX, enemy hulls and enemy VFX, player VFX, explosions, and seasonal VFX. A blob-SHA difference does not establish which version is visually or operationally correct. The main version is the integration default unless a targeted frame/dimension/consumer check demonstrates that the A1 version contains required content.

## Manifest and schema issues

- Main's manifest contains 479 entries; A1's contains 432. A1's manifest therefore cannot be treated as the reconciled inventory.
- Main's schema tightens asset path character validation and requires at least one game mode per entry. A1's schema permits a broader path set and empty `gameModes`. Reconcile these schema differences deliberately; do not silently import A1's relaxed schema into main.
- Regenerate the final manifest from the exact reconciled tree, then run manifest validation and asset-consumer checks. Update catalogue, usage map, gaps, licensing, and handover totals from the same generated baseline.

## A1 work completed since this comparison snapshot

- [x] Mapped 23 standard Futuristic collectables to their existing A1 files and gameplay IDs; the two main-only seasonal collectables remain excluded.
- [x] Mapped 16 Futuristic enemy variants and five boss hulls to stable logical IDs. Futuristic style-owned sprites preserve their authored palette.
- [x] Wired 25 tiled background layers and two spawnable-object atlases into the per-level compositor.
- [x] Searched all 15 A1-only legacy non-WebP backgrounds for exact filename references. No production or sandbox consumers were found; they are marked `unused` and retained, not deleted.
- [x] Searched all five branch-only Futuristic VFX paths for exact filename references. No consumers were found; main contains canonical counterparts, so the A1-only variants are marked `unused` and retained.
- [x] Refreshed the A1 manifest, catalogue, usage map, gap report, licensing notes and handover counts from the 432-file A1 inventory.
- [ ] The 62 shared changed image paths have not yet been individually approved; main remains the integration default.

## Runtime reconciliation notes

- `main:js/modules/render/asset-registry.ts` already derives the 21 enemy/boss logical IDs from the nested hull filenames. A1's additional 23 standard collectable aliases are still needed, but must be merged into the main implementation rather than replacing it.
- Main's registry deliberately sets `modern: {}` to preserve the approved Modern SVG/CSS-only contract. A1 still registers the legacy 32-file Modern WebP pack; do not merge that registration.
- Main's `SpriteCache` currently skips gameplay tinting for all Futuristic sprites. A1 skips tinting only for Futuristic style-owned sprites and still tints base fallbacks. Preserve main's current behavior unless a focused visual test proves base fallbacks need tinting.
- Main's `data/ship-appearance.json` stores sheet paths relative to `ships/` (for example `player/comet_topdown.webp`); A1 stores paths with the `ships/` prefix. Main's sandbox adds that prefix when loading; A1's sandbox uses the configured path directly. Keep each data format paired with its corresponding sandbox loader when reconciling.
- Main's specialized ship-sheet loader already resolves the same canonical `ships/player` and `ships/xmas` assets. Do not duplicate or relocate those files during the registry merge.

## Remaining work (not yet closed)

- [ ] Audit every remaining main-only and A1-only path against runtime, sandbox, CSS, data manifests, tests, and docs references.
- [ ] Compare all 62 changed image blobs for dimensions, frame count/layout, alpha, and visual content; confirm the consumer's expected path and orientation.
- [x] Classify the 15 legacy background files as unused after reference checks; retain them pending owner review.
- [ ] Decide the eight extras atlas files individually; preserve any still required by runtime or tooling.
- [x] Resolve the five branch-only VFX paths against main's canonical replacements; the obsolete A1-only variants are unused and retained.
- [ ] Audit the 32 main-only Futuristic ship/VFX paths and integrate only those with verified runtime consumers and frame metadata. Keep the two seasonal collectables deferred.
- [ ] Verify all 32 legacy Modern WebP files are unreferenced before classifying them obsolete.
- [ ] Regenerate the canonical manifest from the reconciled tree and verify exact path/size parity.
- [x] Refresh the A1 asset catalogue, usage map, gaps, licensing, and handover using the current A1 manifest. Final canonical regeneration remains open after reconciliation.
- [ ] Run exact-head CI and runtime/browser checks after reconciliation.

**Safety boundary:** this commit records the comparison and merge policy only. It does not delete assets, overwrite changed image blobs, or claim runtime parity. A1 remains unmerged and is not merge-ready on this evidence alone.
