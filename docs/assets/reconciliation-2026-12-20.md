<!-- markdownlint-disable MD013 -->

# A1 reconciliation — 2026-12-20

## Canonical source and verified baseline

- Image SSOT: repository `assets/images/`; current `main` is the authoritative image baseline, as confirmed by the owner.
- Main baseline: `3e49c240e95f746a92d6a93b812a04b049e37ca1`.
- A1 integration head at this update: `dc267969ec0cbd8e4c1b074e4569ec882d1258ba`.
- Main is an ancestor of A1; A1 is 190 commits ahead and zero behind.
- The current image trees contain 395 files each, with zero missing paths and zero differing image blobs.
- The full `assets/` tree contains 479 files (37.07 MiB). The reconciled manifest has 479 unique entries, zero missing paths, zero stale paths, zero duplicate IDs, zero missing usage-reference targets and zero file-size mismatches.

## Runtime conflict decisions

1. **Asset registry:** preserve A1's explicit nested Futuristic enemy/boss and 23 standard collectable aliases, while adopting main's `modern: {}` policy. The 32 legacy Modern WebP files are no longer registered. Futuristic style-owned sprites retain their authored palette; base fallback art keeps the tint path.
2. **Ship layer order:** preserve A1's order, which places beam and projectile weapons above the hull. Main's beam-before-hull ordering could occlude the beam emitter. The shared unit and sheet tests assert the A1 order; production and sandbox must continue to consume this shared contract.
3. **Player sheet paths:** retain the A1 data format paired with its current production/sandbox loader. Do not mix main's relative-to-`ships/` format with A1's full `ships/` prefix.
4. **Other A1 runtime additions:** preserve A1's Futuristic HUD atlas, shared painter, background compositor, collectable mappings and browser validation work. Main's image assets remain unchanged.

## Canonical asset inventory

| Measure | Current value |
| --- | ---: |
| Files under `assets/` | 479 |
| Total asset size | 37.07 MiB |
| Image files | 395 |
| Futuristic files | 161 |
| Futuristic mapped/runtime-active | 77 |
| Futuristic pending review | 84 |
| Manifest missing/stale/size errors | 0 / 0 / 0 |

The reconciled manifest uses current main measurements for shared image files and corrects all byte sizes against the current Git tree, including the five current ion-burst WebP files. It retains A1's runtime usage classifications and references where the path is shared, and imports main's records for current-main-only files.

## Workflow findings and remediation

The full-validation run on the integration commit `6248fcfae45251e2dabbbb922f8492f2d1df35c0` failed in `npm run lint`: 151 typed-rule errors were emitted for `scripts/headless_bridge.mjs`, an untyped Node ESM bridge. Typecheck had passed before lint. The A1 ESLint configuration now scopes those type-aware rules off for `scripts/**/*.mjs` and declares the Node `process` global; TypeScript strict lint rules remain enabled for typed modules. This correction still needs a fresh exact-head CI run.

## Current validation boundary

- [x] Main ancestry integrated without force push.
- [x] Image tree parity: 395/395 files, zero blob differences.
- [x] Modern registry policy reconciled; legacy Modern WebP pack is not loaded.
- [x] Shared ship-layer order retained with tests asserting the weapon-over-hull order.
- [x] Manifest path/ID/size/reference checks performed against the current Git tree.
- [ ] Fresh full CI on the updated head.
- [ ] Browser runtime parity for Retro, Modern and all Futuristic presets at desktop, tablet and mobile sizes.
- [ ] Visual verification of Futuristic HUD, ship layer order, shield orientation and randomized backgrounds.
- [ ] Complete consumer audit for 84 Futuristic assets under review and 32 legacy Modern WebP files.
- [ ] Resolve remaining content-level differences in the other concurrently changed runtime, HTML, sandbox, test and documentation files.

**A1 remains open and is not merge-ready until the pending checks pass. Do not merge on the user's behalf.**
