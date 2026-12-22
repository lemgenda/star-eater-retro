<!-- markdownlint-disable MD013 -->

# A1 reconciliation — 2026-12-20

## Canonical source and verified baseline

- Image SSOT: repository `assets/images/`; current `main` is the authoritative image baseline, as confirmed by the owner.
- Main baseline: `3e49c240e95f746a92d6a93b812a04b049e37ca1`.
- Main is an ancestor of A1; the branch remains 190 commits ahead and zero behind.
- The current image trees contain 395 files each, with zero missing paths and zero differing image blobs.
- After removal of the 75 legacy audio encodings and obsolete sample metadata, the current `assets/` tree contains 404 files (36.57 MiB). The manifest has 404 unique entries, zero missing asset-file paths, zero stale paths, zero duplicate IDs, zero missing usage-reference targets and zero file-size mismatches.

## Runtime conflict decisions

1. **Asset registry:** preserve A1's Futuristic enemy/boss and 23 standard collectable logical IDs, using the current main nested file tree. Modern's generic registry remains `modern: {}`; its 16 HUD SVGs are loaded by the dedicated Modern HUD module, and the Santa SVG remains referenced by production and sandbox. Futuristic style-owned sprites retain their authored palette; base fallback art keeps the tint path.
2. **Ship layer order:** preserve A1's order, which places beam and projectile weapons above the hull. Main's beam-before-hull ordering could occlude the beam emitter. Production and sandbox consume the shared sheet-layer contract and the unit/DOM tests assert the A1 order.
3. **Player sheet paths:** adopt main's relative-to-`ships/` data format. Production resolves the configured `player/...` or `xmas/...` suffix against its nested Vite glob; sandbox prepends the single `ships/` directory. The browser gate fetches the same canonical paths. This removes the `ships/ships/` 404 regression.
4. **Application orchestration:** retain current main's AI-agent bridge and browser-test fixture API while integrating A1's Futuristic HUD atlas renderer. The production HUD keeps semantic DOM controls and the atlas is decorative.
5. **Sandbox and fallback:** preserve A1's shared canvas shield fallback, beam-unlock and hit-state parity, canonical asset directory and browser-test instrumentation.

## Canonical asset inventory

| Measure | Current value |
| --- | ---: |
| Files under `assets/` | 404 |
| Total asset size | 36.57 MiB |
| Image files | 395 |
| Modern files | 74 (16 WebP, 52 SVG, 3 CSS, 3 SCSS) |
| Modern active HUD SVGs | 16 |
| Modern Santa SVG referenced | 1 |
| Modern files under review | 57 |
| Futuristic files | 161 |
| Futuristic mapped/runtime-active | 77 |
| Futuristic pending review | 84 |
| Manifest missing/stale/size errors | 0 / 0 / 0 |

The manifest uses current main measurements for shared image files and corrects all byte sizes against the current Git tree, including the five current ion-burst WebP files. It retains A1 runtime classifications where still valid, imports main records for current-main-only files, and marks the 16 dedicated Modern HUD SVGs active with their actual loader references.

## Workflow findings and remediation

- The initial full-validation run on `6248fcfae45251e2dabbbb922f8492f2d1df35c0` failed ESLint with 151 typed-rule errors in the untyped Node `scripts/headless_bridge.mjs` bridge. The scoped ESLint correction now applies only to `scripts/**/*.mjs`; TypeScript strict lint remains enabled.
- The next run exposed an unused `js/ai-agent-bridge.ts` file because A1's older `js/main.ts` had dropped main's import. Current main orchestration was restored and integrated with the A1 Futuristic HUD renderer.
- The following run exposed an unused `enemySpriteRotation` export; the current Futuristic style regression test imports and verifies it.
- The latest test run exposed three remaining issues: the asset-path schema rejected the literal plus in a current main filename; the HUD stars list item lost the `hud-stars-item` ID; and text hygiene treated the binary ONNX model as text. Fixes are prepared/committed with the schema allowing `+`, the HUD ID restored, and `.onnx` excluded from text scanning.

## Current validation boundary

- [x] Main ancestry integrated without force push.
- [x] Image tree parity: 395/395 files, zero blob differences.
- [x] Modern generic registry and dedicated HUD asset paths reconciled.
- [x] Shared ship-layer order retained with tests asserting the weapon-over-hull order.
- [x] Manifest path/ID/size/reference checks performed against the current Git tree; current schema and test fixes are being re-run.
- [x] Fresh full CI on `276e58cb9517aa0e6cf355382875bc4bcd75a06e`: push and PR workflows both passed; browser-gate artifact uploaded (130 screenshots, 39.55 MB).
- [x] Retro canvas-first HUD layer is wired into `Renderer`, paints the visual HUD and retains semantic DOM values and controls; unit coverage verifies paint, hidden-state, keyboard-focus and disposal behavior.
- [x] Modern effects migration and its regression coverage are present; exact-head CI is green.
- [ ] Full production/sandbox runtime parity matrix for every Futuristic preset and all gameplay/HUD states at desktop, tablet and mobile sizes; current browser gate covers a representative subset and is not equivalent to this complete matrix.
- [ ] Pixel-boundary verification of provisional Futuristic HUD atlas crops and nine-slice insets; cooldown rings, segmented fills, toggles, power artwork and general controls are not yet integrated.
- [ ] Complete consumer disposition for 57 Modern and 84 Futuristic assets. Their original creator/source and licence are not recorded in the repository; do not infer rights or mark them cleared without owner evidence.
- [ ] Manual visual inspection of the latest 130-image browser artifact and sign-off on the remaining production/sandbox differences.

The 404-entry manifest now matches the 404 tracked files under `assets/`; all 395 image files under `assets/images/` are byte-identical to current `main`. The runtime-loaded Futuristic fill atlas now records its renderer and test as usage references. The 141 pending-review assets remain honestly flagged because static code references and repository import commits do not establish provenance or licensing.

**A1 remains open and is not merge-ready until the pending checks pass. Do not merge on the user's behalf.**
