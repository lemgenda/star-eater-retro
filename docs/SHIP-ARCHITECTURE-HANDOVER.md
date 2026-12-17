# Star Eater Retro — Ship Architecture Handover

<!-- markdownlint-disable MD013 MD032 MD060 MD034 -->

**Last audited:** 2026-12-17  
**Repository:** [lemgenda/star-eater-retro](https://github.com/lemgenda/star-eater-retro)  
**Production path:** `/merry-fucking-xmas/` on `www.lemgenda.hr`  
**Branch policy:** work on focused feature branches; do not commit task work directly to protected `main`.

## 1. Current repository and audit status

- **Active follow-up branch:** `fix/sandbox-beam-preview-parity`, based on main `8eddda462c6d1a31680ab7d350f1cbae19e12527`. It updates the sandbox beam preview to use configured mount anchors, mastery-driven reach growth, first-drone occlusion, and instant enemy-projectile clearing. Shared beam geometry helpers and unit/DOM contract tests are included. CI is pending; this is not yet a PR.
- **PR #95 resolved:** production beams now clip against the nearest active environmental hazard or enemy/boss; damage only the first target; destroy enemy projectiles along the reached beam path without projectile occlusion; use configured nose/wing-tip mounts; and replace rather than add beam/blaster presentation mounts at progression milestones. The starter blaster mount is a single centre-nose point. This does not change StarBlaster projectile firing counts.
- **Agreed beam behavior:** initial nose beam expands from its mount at mastery-driven `reachSpeed`; Dual Laser replaces it with two wing-tip beams; beam segments stop at the nearest enemy/boss or active environmental hazard; enemy projectiles are destroyed along the reached beam path but never block it. Crossing beams do not trigger any special interaction. The existing `rearSweep` config is a post-firing 100° / 1-second effect and must not be modelled as a third continuous forward beam. Production rear-sweep behavior remains open.
- **Sandbox gap at PR #95 merge:** the preview used fixed reach, damaged all drones along the full segment, did not clear enemy projectiles, and used hardcoded beam origins. The active branch now addresses expansion, configured origins, first-drone clipping, and projectile clearing. The sandbox still has no environmental obstacle entities, so environmental-hazard occlusion is only covered by production combat tests at present.
- **Active implementation:** `fix/sandbox-beam-preview-parity`, latest known head `83d9923f9a40104770725e16f7d4ade926af8389`. This branch is not yet a PR; verify CI against its final head before opening one.

- **Current `main` at this audit:** `8eddda462c6d1a31680ab7d350f1cbae19e12527` (PR #95 merge commit).
- **Latest completed ship audit:** PR #95 implements production beam occlusion/projectile clearing and replacement weapon progression; PR #94 reconciled the prior handover.
- **PR #93 validation:** exact PR head `f7fdc75ed75d759acf1febf208cd6f7a1e28f1b9`; push CI [#50144531339](https://github.com/lemgenda/star-eater-retro/actions/runs/50144531339) and PR CI [#50144538414](https://github.com/lemgenda/star-eater-retro/actions/runs/50144538414) both passed on that exact head.
- **PR #93 merge:** [PR #93](https://github.com/lemgenda/star-eater-retro/pull/93) merged at `bbfc9bd1fe29c2a2a76c8f41c8aa93fbaa6f0559`.
- **PR #95 validation:** exact PR head `769a85f8e20f8b71f38e771f8652fb43cbd1e3be`; push CI [#50172084549](https://github.com/lemgenda/star-eater-retro/actions/runs/50172084549) and PR CI [#50172097084](https://github.com/lemgenda/star-eater-retro/actions/runs/50172097084) both passed on that exact head.
- **PR #95 merge:** [PR #95](https://github.com/lemgenda/star-eater-retro/pull/95) merged at `8eddda462c6d1a31680ab7d350f1cbae19e12527`.
- **PR #95 merge-triggered release:** cPanel build [#50173347882](https://github.com/lemgenda/star-eater-retro/actions/runs/50173347882), GitHub Pages deployment [#50173348018](https://github.com/lemgenda/star-eater-retro/actions/runs/50173348018), and leaderboard Worker deployment [#50173348004](https://github.com/lemgenda/star-eater-retro/actions/runs/50173348004) all completed successfully on the merge SHA.
- Earlier failed CI attempts on superseded PR #95 commits were corrected before the final head; only the passing exact PR #95 head and the merge-triggered deployment results above establish its release status.
- PR #94 [merged](https://github.com/lemgenda/star-eater-retro/pull/94) at `4451ce2ba8930829f88839d0e36f63fb43473c46`; documentation-only handover consolidation. Its cPanel and GitHub Pages deployments passed.
- PR #95 [merged](https://github.com/lemgenda/star-eater-retro/pull/95) at `8eddda462c6d1a31680ab7d350f1cbae19e12527`; production beam occlusion/projectile clearing, configured beam mounts, replacement beam/blaster presentation progression, centred starter blaster mount, and regression coverage. Push/PR CI and cPanel, GitHub Pages, and Worker deployments all passed.
- PR #76 was closed unmerged as a superseded predecessor. PR #95 is the latest merged PR in this audit sequence.

This handover is the authoritative continuation point for ship architecture, appearance persistence, production rendering, sandbox parity, asset tooling, and validation. It separates implementation completion from source-contract tests, runtime tests, browser tests, visual review, and deployment evidence.

## 2. Canonical ship model and invariants

### Styles

- **Retro 8-bit:** pixel-native, recolourable canvas hull; no hull sprite dependency.
- **Modern 2D:** recolourable SVG hull with independently controlled hull and decal colours.
- **Futuristic 3D:** top-down sprite-sheet rendering. Futuristic is a presentation style, not a separate simulation model.

### Futuristic design identifiers

Canonical design IDs:

- `comet`
- `hunter`
- `shadow`
- `striker`
- `thunder`
- Seasonal `santa`

Legacy aliases normalize to canonical IDs:

| Legacy ID | Canonical ID |
|---|---|
| `white` | `hunter` |
| `black` | `shadow` |
| `blue` | `comet` |
| `cherry` | `striker` |

The five standard designs and seasonal Santa use the current top-down sheet assets. Do not reintroduce a dependency on obsolete left/right/three-view sheets. Santa uses `santa_topdown.webp`, with the same six-layer/ten-level sheet structure as the standard Futuristic sheets. Santa selection is seasonal, available December 15 through January 15 (inclusive), using the shared seasonal availability rule.

### Independent components and sheet layout

The six independently progressing Futuristic sheet components are:

1. Engine
2. Shield
3. Hull
4. Projectile weapon
5. Beam weapon
6. Ion Core

The sheet is ten progression columns by six component rows. The shared presentation contract's full layer order is:

`engineGlow`, `engine`, `beamWeapon`, `hull`, `projectileWeapon`, `ionCore`, `decal`, `shield`.

The Futuristic sheet-row mapping is:

| Component | Sheet row |
|---|---:|
| Engine | 2 |
| Beam weapon | 4 |
| Hull | 0 |
| Projectile weapon | 3 |
| Ion Core | 5 |
| Shield | 1 |

Keep the mapping and draw order sourced from the shared contract; do not duplicate or silently reorder them in production or sandbox code. Each component selects its own progression column. Never flatten the six progression tracks into one ship-level rank.

### Appearance and geometry invariants

- Hull orientation and shield orientation are independent per design. Shadow is the important asymmetric regression case.
- Futuristic mount geometry is represented by complete per-style/per-component mount tables. Preserve asymmetric point arrays and point ordering; do not reduce them to symmetric sliders when complete tables are available.
- Shield geometry, scale, alpha, and compositing are distinct concerns. Sprite-backed shield alpha follows current shield-pool integrity; the production renderer uses source-over compositing. CSS fallback geometry must remain style-appropriate.
- Preserve the production appearance schema, workbench configuration schema, saved settings, and backward-compatible defaults. Importing one field must not reset unrelated settings.
- Modern decal artwork is included in the shared SVG output; do not add a duplicate decal sprite overlay.
- Retro remains sprite-free for its hull. Do not replace its shared pixel-native painter with a bitmap hull.

## 3. Architecture and implementation map

- Shared ship-presentation contract: simulation/DOM-independent definitions for layer order, visibility, tint, variation, animation/presentation rules, and module mounts.
- Shared mount geometry and mount painter: production and sandbox should consume the same geometry/rendering helpers wherever possible.
- Production adapter: maps live game progression/mastery and appearance state into the shared presentation contract.
- Sandbox: imports/exports the production appearance schema and workbench settings, and uses shared presentation/geometry/painters rather than maintaining parallel rules.
- Retro hull: production and sandbox call the shared normalized `retroHull()` painter; structural-integrity variation, pixel-grid quantization, hull tint, and preview scaling are retained. Retro Star Power afterimages also use the shared painter.
- Modern hull: production and sandbox call `buildModernShipSvg()`; hull and decal colours remain independent.
- Futuristic hull/modules: production `PlayerPainter` composes the top-down sprite sheet using independent row/column selection and per-design orientation/configuration. Sandbox browser checks exercise the workbench renderer separately.
- Player Ion Pulse, projectile tracer, and beam-segment rendering use shared production/sandbox helpers. Enemy effects are not automatically covered by player-effect tests.

## 4. Merged work and evidence register

The following scopes are merged. The evidence column intentionally distinguishes the type of validation; a browser test is not a pixel-diff, and an asset-presence test is not a deployed-CDN smoke test.

| PR | Merged scope | Evidence / limits |
|---|---|---|
| [#52](https://github.com/lemgenda/star-eater-retro/pull/52) | Retro hull and weapon visuals use pixel-native canvas forms; Retro hull is not a ship sprite. | Rendering implementation and painter coverage. |
| [#53](https://github.com/lemgenda/star-eater-retro/pull/53) | Sandbox bot combat controls for bot HP, player shield HP/capacity, shield toggle, projectile damage, beam DPS, and Ion Pulse damage. | Sandbox controls and damage-flow coverage; continue edge-case review as listed below. |
| [#54](https://github.com/lemgenda/star-eater-retro/pull/54) | Shared ship-presentation contract, canonical layer ordering, tint/variation/visibility/animation rules, and mount data. | Shared architecture implementation. |
| [#55](https://github.com/lemgenda/star-eater-retro/pull/55) | Shared mount geometry and module painter used by production and sandbox. | Shared architecture implementation. |
| [#56](https://github.com/lemgenda/star-eater-retro/pull/56) | Sandbox appearance editor aligned with production schema; nine Futuristic IDs and legacy aliases supported. | Schema/parser and import/export implementation. |
| [#57](https://github.com/lemgenda/star-eater-retro/pull/57) | Expanded rendering parity coverage, Futuristic loader/component progression, and Retro no-sprite painter coverage. | Automated regression tests. |
| [#59](https://github.com/lemgenda/star-eater-retro/pull/59) | Ion Core modelled as an independent ship component tied to Ion Pulse damage mastery. | Component/progression implementation. |
| [#60](https://github.com/lemgenda/star-eater-retro/pull/60) | Shared Retro hull rendering between game and sandbox. | Shared painter implementation and tests. |
| [#61](https://github.com/lemgenda/star-eater-retro/pull/61) | Shared Modern SVG hull/decal geometry between game and sandbox. | Shared builder implementation. |
| [#62](https://github.com/lemgenda/star-eater-retro/pull/62) | Futuristic sprite-shield opacity follows current shield integrity in sandbox, aligned with production. | Browser checks for standard Futuristic presets. |
| [#63](https://github.com/lemgenda/star-eater-retro/pull/63) | Futuristic shield compositing aligned to production source-over behavior. | Sandbox browser assertions. |
| [#64](https://github.com/lemgenda/star-eater-retro/pull/64) | Per-design Futuristic shield orientation moved into shared appearance data. | Implementation and browser validation. |
| [#65](https://github.com/lemgenda/star-eater-retro/pull/65) | Six independent Futuristic component rows/columns and layer visibility. | Sandbox browser gate; distinct component ranks and visibility. |
| [#66](https://github.com/lemgenda/star-eater-retro/pull/66) | Futuristic mount offsets and independent hull/shield orientation parity. | Sandbox browser validation. |
| [#67](https://github.com/lemgenda/star-eater-retro/pull/67) | Player Ion Pulse rendering shared between production and sandbox. | Shared painter/unit coverage; simulation unchanged. |
| [#68](https://github.com/lemgenda/star-eater-retro/pull/68) | Player projectile tracer and beam-segment rendering shared. | Shared helper coverage; not blanket coverage of enemy effects or every mounted weapon asset. |
| [#69](https://github.com/lemgenda/star-eater-retro/pull/69) | Futuristic CSS shield fallback aligned with production radius, tint, thickness, integrity opacity, and no-shadow treatment. | Sandbox browser assertions. |
| [#70](https://github.com/lemgenda/star-eater-retro/pull/70) | Modern SVG production loading/fallback lifecycle and cached-image reuse. | Production DOM/runtime test; not visual pixel parity. |
| [#71](https://github.com/lemgenda/star-eater-retro/pull/71) | All ten Modern hull ranks clamped/verified; decal-off SVG does not retain prior decal colour. | Unit tests. |
| [#72](https://github.com/lemgenda/star-eater-retro/pull/72) | Modern sandbox SVG browser checks at ranks 1 and 10, independent colours, decal-off and re-enable. | Playwright browser evidence; not production canvas pixel comparison or all-rank browser screenshots. |
| [#73](https://github.com/lemgenda/star-eater-retro/pull/73) | Futuristic legacy alias resolution and canonical asset path checks. | Production loader DOM test and sandbox browser importer checks; no separate CDN-cache claim. |
| [#74](https://github.com/lemgenda/star-eater-retro/pull/74) | Production appearance export includes per-design shield orientation; sandbox import/export round-trip. | Playwright round-trip across all nine IDs and production schema. |
| [#75](https://github.com/lemgenda/star-eater-retro/pull/75) | Account data export includes `profiles.futuristic_design`. | Integration coverage includes legacy `cherry` value. |
| [#77](https://github.com/lemgenda/star-eater-retro/pull/77) | Legacy Futuristic design IDs retained in cached appearance compatibility. | Cache compatibility work; superseded by subsequent canonicalization work where applicable. |
| [#78](https://github.com/lemgenda/star-eater-retro/pull/78) | Saved player profile API/database values normalized to canonical Futuristic IDs; legacy PATCH aliases accepted. | API/database and profile regression coverage; canonical picker values and EN/HR labels. |
| [#79](https://github.com/lemgenda/star-eater-retro/pull/79) | Handover/documentation consolidation. | Documentation-only. |
| [#80](https://github.com/lemgenda/star-eater-retro/pull/80) | Player Futuristic sheets migrated to WebP and seasonal Santa sheet integrated. | Asset/layout and seasonal integration coverage. |
| [#81](https://github.com/lemgenda/star-eater-retro/pull/81) | Futuristic sheet draw order aligned with shared renderer layer order. | Shared mapping/order regression coverage. |
| [#82](https://github.com/lemgenda/star-eater-retro/pull/82) | Independent hull/shield orientation preserved in sandbox save/restore and appearance import/export. | Workbench regression coverage; later browser checks expanded round-trip evidence. |
| [#83](https://github.com/lemgenda/star-eater-retro/pull/83) | Handover synchronized after orientation work. | Documentation-only. |
| [#84](https://github.com/lemgenda/star-eater-retro/pull/84) | Complete asymmetric mount tables preserved through sandbox configuration. | Implementation and regression coverage. |
| [#85](https://github.com/lemgenda/star-eater-retro/pull/85) | Asymmetric mount geometry round-trip verified in browser. | Playwright verifies editing/persistence and production-appearance export; not the downloadable workbench JSON path by itself. |
| [#86](https://github.com/lemgenda/star-eater-retro/pull/86) | Downloadable workbench config preserves asymmetric mount tables. | Playwright export/import round-trip with complete tables and point ordering. |
| [#87](https://github.com/lemgenda/star-eater-retro/pull/87) | Sandbox shield geometry scales with preview hull size across styles. | Browser assertions use measured preview-scaled radius; shield progression remains on thickness. |
| [#88](https://github.com/lemgenda/star-eater-retro/pull/88) | Production and sandbox share normalized Retro hull painter. | Geometry/scale regression coverage; not exhaustive visual sign-off. |
| [#89](https://github.com/lemgenda/star-eater-retro/pull/89) | Seasonal Santa artwork restored in Modern sandbox rendering. | Browser test freezes date in the Europe/Zagreb seasonal window; seasonal boundary unit coverage remains separate. |
| [#90](https://github.com/lemgenda/star-eater-retro/pull/90) | Production `PlayerPainter` runtime coverage for six canonical Futuristic presets, six rows, asset choice, orientation, shield geometry/compositing/alpha and CSS fallback. | Production runtime draw-call coverage; not screenshot/pixel-diff equivalence. |
| [#91](https://github.com/lemgenda/star-eater-retro/pull/91) | Production Modern hull progression maps all ten Endless Structural Integrity levels to expected SVG ranks and independent colours. | Production runtime test supplements sandbox browser checks. |
| [#92](https://github.com/lemgenda/star-eater-retro/pull/92) | Production Futuristic component progression selects independent sheet columns for all six components. | Production runtime draw-call test with distinct component ranks; separate from sandbox Playwright evidence. |
| [#93](https://github.com/lemgenda/star-eater-retro/pull/93) | Production Futuristic sprite-shield alpha verified at 37.5% shield integrity for each canonical Futuristic design. | Production `PlayerPainter` runtime test; verification-only, no gameplay/rendering behavior change. |
| [#94](https://github.com/lemgenda/star-eater-retro/pull/94) | Full handover audit and reconciliation. | Documentation-only; merged at `4451ce2ba8930829f88839d0e36f63fb43473c46`; cPanel and GitHub Pages deployments passed. |
| [#95](https://github.com/lemgenda/star-eater-retro/pull/95) | Production beam clipping against environmental hazards/first enemy, instant enemy-projectile clearing, configured beam origins, replacement weapon presentation progression, and centred starter blaster mount. | Production combat and presentation regression tests; push/PR CI passed on exact head; cPanel, GitHub Pages, and Worker deployments passed on merge SHA. Does not implement production rear sweep or sandbox environmental obstacle entities. |

PR #76 was closed unmerged as a superseded predecessor. Do not list it as completed work.

## 5. Remaining work — truthful open checklist

The following items are **not** marked complete merely because related shared code or partial tests exist. Reassess each against the current source and evidence before closing it.

### P1 — Finish production/sandbox runtime parity

- [ ] Complete a cross-style audit of actual production and sandbox output for Retro, Modern, and Futuristic. Shared helpers reduce divergence but do not prove every runtime path is equivalent.
- [ ] Verify component visibility and tint/colour mapping across all styles and all six ship components, including decal and engine-glow behavior where applicable.
- [ ] Verify variation/progression selection for every visible component, not only the already-covered Modern hull and Futuristic six-row/six-column cases.
- [ ] Verify animation/presentation behavior and lifecycle (including loading/fallback states) in the actual game and sandbox.
- [ ] Verify mounted projectile and beam weapon artwork/placement across the six components and presets. PR #68 covers player projectile tracer and beam-segment effects, not every ship-mounted sheet asset. PR #95 changes the starter mount and progression contract but does not yet verify all actual firing origins or Futuristic sheet artwork.
- [ ] Review remaining enemy projectile/beam/Ion Pulse paths separately from player effect helpers.
- [ ] Perform visual review of actual game output at representative sizes and states. Existing unit/DOM/browser tests are not screenshot/pixel-diff sign-off.
- [ ] Revisit production deployed asset loading/cache behavior if a deployment/CDN smoke test is required; PR #73 establishes repository paths and exercised loaders, not independent CDN cache verification.

### P1 — Complete appearance and workbench round-trip audit

- [ ] Audit every production appearance field against sandbox import, export, local save/restore, and downloadable workbench-config import/export. Verify unknown/older optional fields and defaults without resetting unrelated settings.
- [x] Independent hull and shield orientation defect closed (PRs #82 and #85).
- [x] Asymmetric mount-table persistence closed for production appearance and local browser round-trips (PR #85).
- [x] Downloadable workbench-config asymmetric mount-table round-trip closed (PR #86).
- [ ] Verify remaining asset assignments and any per-preset mapper settings survive all round-trip paths.
- [ ] Verify all five standard Futuristic designs plus seasonal Santa through relevant selection, save/restore, import/export, and style-switching paths. Do not infer Santa coverage from tests that only enumerate the five standard presets.

### P2 — Visual and gameplay-facing verification

#### Retro 8-bit

- [x] Pixel-native, recolourable, sprite-free hull painter is shared by production and sandbox (PRs #52, #60, #88).
- [ ] Confirm main/hull colour application across the complete in-game ship presentation.
- [ ] Verify CSS shield ring thickness against base shield HP, shield upgrade level, and current depletion.
- [ ] Verify shield-off, depleted, and zero-capacity states visually and in damage routing.
- [ ] Verify complete in-game beam and Ion Pulse expansion/progression behavior; shared player painters alone do not prove the full gameplay effect. PR #95 adds beam clipping and replacement-source tests; production rear-sweep lifecycle remains open.
- [ ] Check any remaining enemy projectile/effect paths separately.

#### Modern 2D

- [x] Shared recolourable SVG hull/decal builder is used by production and sandbox (PR #61).
- [x] Production runtime maps all ten Structural Integrity levels to expected SVG ranks (PR #91).
- [x] Sandbox browser checks representative ranks 1 and 10, independent hull/decal colours, decal-off, and re-enable (PR #72).
- [ ] Complete actual in-game visual review of independent hull/decal colour controls and decal visibility.
- [ ] Verify shield and projectile colour/brightness treatments remain readable and consistent with intended style.
- [ ] Verify solid expanding laser and Ion Pulse presentation through complete gameplay progression. The post-fire 100° / 1-second rear sweep remains to be implemented and verified in production.
- [ ] Verify component progression and module mounts in the actual game, not only shared builder/unit coverage.

#### Futuristic top-down sheets

- [x] Six component rows and independent progression columns are checked in sandbox browser and production runtime tests (PRs #65 and #92).
- [x] Production runtime covers all six canonical presets including seasonal Santa for sheet composition/orientation/shield behavior (PR #90); PR #92 covers independent columns for each canonical preset.
- [x] Production runtime verifies sprite-shield alpha at partial integrity (37.5%) for every canonical design (PR #93).
- [x] Sandbox shield opacity/compositing and CSS fallback parity have dedicated browser coverage (PRs #62, #63, #69).
- [ ] Verify all mounted projectile/beam weapon artwork, not just sheet rows and player effect segments. PR #95 does not yet validate the actual Futuristic sheet cells against mount anchors.
- [ ] Verify decal and engine-glow visibility/tint/variation in all applicable presets and ranks.
- [ ] Review Santa sheet integration in the actual game during its availability window; production runtime coverage is not a seasonal visual sign-off.
- [ ] Confirm no runtime path still attempts to load obsolete three-view assets.

### P3 — Sandbox controls and asset tooling

- [ ] Re-test Bot tab controls: bot HP, shield HP/capacity, shield enable/disable, projectile damage, beam DPS, and Ion Pulse damage.
- [ ] Verify shield-first damage routing, overflow to hull, disabled/depleted shield behavior, and zero-capacity edge cases.
- [ ] Verify shield visuals respond to HP and upgrade level for each relevant style.
- [ ] Verify sandbox settings alter the actual preview/effects, not only the displayed controls.
- [ ] Confirm shared production schema, geometry, and presentation logic remain authoritative.
- [ ] Audit Asset Mapper UI against the requested layout: remove “Pick folder/files” and “Download PNG/Export SVG”; place the three Export buttons on one row; put Import/Reset below; remove explanatory help text. Preserve all required import/export/reset behavior.
- [ ] Check desktop and mobile layouts for sandbox controls and ship previews.

### P4 — Regression and release gates

- [ ] Run the complete CI workflow on the exact latest PR head; inspect failed job logs and fix root causes rather than pushing speculative changes.
- [ ] Confirm type-check, lint, unit, DOM, build, and browser validation stages all pass where included in the workflow.
- [ ] Keep source-contract tests, production runtime tests, sandbox browser tests, visual review, and deployment smoke tests reported as separate evidence classes.
- [ ] Regression-test saved player appearance, profile API/database compatibility, and progression persistence after appearance changes.
- [ ] Regression-test gameplay controls, movement, weapon firing, and shield/hull damage after renderer changes.
- [ ] Record any deferred issues explicitly. Performance warnings remain deferred unless they become a reproducible blocker; do not claim they are fixed without measurement.
- [ ] Verify merge-triggered cPanel and GitHub Pages workflows complete successfully on the actual merge commit before declaring deployment complete.

## 6. Data compatibility and non-regression rules

1. Preserve the six independent component progression tracks: engine, shield, hull, projectile weapon, beam weapon, and Ion Core.
2. Keep canonical Futuristic IDs and normalize legacy aliases deliberately. Unknown legacy design values must not invalidate otherwise valid cached appearance fields.
3. Preserve existing player appearance/profile data. A design fallback must not discard valid hull/decal colours or unrelated settings.
4. Keep hull and shield orientation independent.
5. Preserve complete asymmetric mount tables and point ordering through every supported persistence/import/export route.
6. Keep the shared presentation layer order and sheet-row mapping authoritative.
7. Do not change simulation, damage, firing, movement, or progression when making presentation-only changes.
8. Keep Retro pixel-native and sprite-free; keep Modern SVG-based; keep Futuristic top-down-sheet-based.
9. Keep seasonal Santa availability inclusive from December 15 through January 15 and use the shared availability helper rather than duplicating date logic.
10. Shield visuals must represent real shield state. Distinguish shield upgrade/capacity, current shield pool, sprite opacity, CSS fallback thickness, geometry, and compositing.
11. Do not add a second Modern decal overlay when the shared SVG already includes decals.
12. Never equate asset existence, source-contract assertions, unit tests, DOM tests, browser tests, pixel comparison, and production deployment; state exactly which evidence exists.

## 7. Required GitHub workflow

1. Start from the latest `main` after the preceding PR is merged; verify its SHA before branching.
2. Use one focused branch and one coherent audit/fix per PR where practical.
3. Make the smallest root-cause implementation and regression test together.
4. Check push CI and PR CI against the exact same latest head SHA.
5. On failure, inspect the failing job and relevant log context, identify the first actionable failure, fix it, push, and re-run both workflows. A green run on an older SHA does not validate a newer commit.
6. Keep PRs open until the user explicitly authorizes merge. Do not merge on the user's behalf without that authorization.
7. After merge, verify the merge commit, then check cPanel and GitHub Pages deployment runs against that exact SHA.
8. Update this document after each meaningful merge. Keep current status at the top and chronological evidence in the merged-work register; remove stale “next task” statements and superseded status claims.
9. Report PR URL, branch, exact head SHA, exact CI results, merge SHA, deployment results, and remaining blockers. Never call the state green based on partial evidence.

The user prefers direct GitHub repository work. Keep technical implementation notes and handovers in English.

## 8. Project references

- Repository: https://github.com/lemgenda/star-eater-retro
- Shared ship presentation: [PR #54](https://github.com/lemgenda/star-eater-retro/pull/54)
- Shared mount geometry/rendering: [PR #55](https://github.com/lemgenda/star-eater-retro/pull/55)
- Sandbox/production appearance schema: [PR #56](https://github.com/lemgenda/star-eater-retro/pull/56)
- Retro hull painter: [PR #88](https://github.com/lemgenda/star-eater-retro/pull/88)
- Modern production progression runtime test: [PR #91](https://github.com/lemgenda/star-eater-retro/pull/91)
- Futuristic production progression-column runtime test: [PR #92](https://github.com/lemgenda/star-eater-retro/pull/92)
- Futuristic partial shield-opacity runtime test: [PR #93](https://github.com/lemgenda/star-eater-retro/pull/93)

## 9. Next-session instruction

Continue from branch `fix/sandbox-beam-preview-parity` based on main `8eddda462c6d1a31680ab7d350f1cbae19e12527`. Finish push CI on the final branch head and fix the first actionable failure before opening a PR. This branch should verify sandbox beam reach growth, configured nose/wing-tip origins, first-drone occlusion, and enemy-projectile clearing. Do not merge without explicit user authorization. After it merges, implement the production post-fire rear sweep using the existing 100° / 1-second config; do not model it as a third forward beam. Then decide whether sandbox environmental obstacle entities are needed for direct parity testing; production environmental-hazard occlusion is already covered. Keep production combat tests, sandbox source/DOM tests, visual review, and deployment evidence distinct.
