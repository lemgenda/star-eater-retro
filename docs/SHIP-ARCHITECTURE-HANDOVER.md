# Star Eater Retro — Ship Architecture Handover

<!-- markdownlint-disable MD013 MD032 MD060 MD034 -->

**Last updated:** 2026-12-17 (PR #89 merged; seasonal Santa Modern-hull parity restored)
**Repository:** [lemgenda/star-eater-retro](https://github.com/lemgenda/star-eater-retro)  
**Working branch:** feature branches only; keep `main` protected from direct task commits.  
**Current gate:** PRs #57 and #59–#89 are merged. Account export persistence, cached appearance compatibility, saved-profile API/database canonicalization, player-sheet WebP migration, seasonal Santa integration, Futuristic sheet draw-order parity, independent hull/shield orientation preservation, asymmetric mount geometry preservation, browser-verified workbench mount-table round-trips, sandbox shield geometry parity, shared Retro hull painting, and seasonal Santa Modern-hull parity are closed. PR #76 was closed unmerged as a superseded predecessor. Current `main` is `fdefd0a20bbc86c16ad8953a2d638f07e7fbcd3a`. PR #89's exact head `5c5e79ddf9c4afd894fa4dc708176f10ec751f20` passed push CI [#50128055871](https://github.com/lemgenda/star-eater-retro/actions/runs/50128055871) and pull-request CI [#50128066718](https://github.com/lemgenda/star-eater-retro/actions/runs/50128066718). Merge-triggered cPanel build [#50129339462](https://github.com/lemgenda/star-eater-retro/actions/runs/50129339462) and GitHub Pages deployment [#50129339479](https://github.com/lemgenda/star-eater-retro/actions/runs/50129339479) both completed successfully on the merge commit. Next task: add production-renderer runtime coverage for every canonical Futuristic sheet, independently configured hull/shield orientation, sprite/CSS shield source, and shield geometry; compare that evidence with the existing all-preset sandbox browser gate. Preserve intentional style-specific differences.

This document is the continuation point for the ship architecture, appearance, rendering, and sandbox parity work. It records what has been completed, what remains, the design constraints that must not regress, and the required GitHub workflow.

---

## 1. Immediate status and next action

### Current merged milestones

- PRs #57 and #59–#82 are merged to `main`.
- PR #65 verified six distinct Futuristic component ranks map to six independent sheet rows/columns and that the sandbox honours each layer's visibility.
- PR #66 verified Futuristic mount offsets plus independent hull/shield orientation.
- PRs #67–#69 aligned player Ion Pulse, projectile/beam rendering, and the Futuristic CSS shield fallback between production and sandbox.
- PR #70 verified the Modern SVG loading-to-ready transition and reuse of the cached image.
- PR #71 added unit coverage for all ten clamped Modern hull ranks and confirmed decal-off SVG output does not retain a previously selected decal colour.
- PR #72 added Playwright browser checks for Modern SVG rank 1 and rank 10, independent hull/decal colour changes, decal-off removal of the prior colour, and re-enable with a new colour. The test explicitly enables decals because the saved Futuristic default has decals disabled.
- PR #72 is sandbox-browser evidence; it does not prove production canvas pixel parity. PR #70 DOM coverage verifies the production SVG loading/cache lifecycle.
- PR #73 verifies the production sheet loader reuses the canonical asset URL for each legacy alias, and the browser gate imports each alias through the real sandbox workbench-config importer and checks canonical preset selection. It also checks all nine IDs and all five canonical top-down asset files/paths.
- PR #73's browser check temporarily isolates alias normalization using empty assignments, then restores the original saved sandbox configuration and reloads before testing real sheet rendering. This avoids conflating alias normalization with repeated image processing.
- PR #73 proves repository/static asset availability and the exercised sandbox/production loader paths; it does not prove a separate production deployment/CDN cache or saved-player-profile migration behavior.
- Current `main` after PR #87: `01d4d61c70c555a01fadd97af97317355454aa68` (PR #87 merge commit).
- PR #74 ([Verify production ship appearance config round-trip](https://github.com/lemgenda/star-eater-retro/pull/74)) merged at `ba6722e3780ca97accc74eeb0001989485faaf24`; exact validated head `01395843675915899ba06dbd12fbb780f3a5c02b`. Push CI [#50005120289](https://github.com/lemgenda/star-eater-retro/actions/runs/50005120289) and PR CI [#50005128494](https://github.com/lemgenda/star-eater-retro/actions/runs/50005128494) both passed. The sandbox exporter now includes each Futuristic shield orientation, and Playwright verifies all nine designs plus production-schema import/re-export equality.
- PR #75 ([Preserve Futuristic ship design in account data exports](https://github.com/lemgenda/star-eater-retro/pull/75)) merged at `73845660e4ed948321ebdc7fdd0fe5aeede549f3`; exact validated head `5e2770da12009b390194afd2a4e2d6921043a399`. Push CI [#50007136121](https://github.com/lemgenda/star-eater-retro/actions/runs/50007136121) and PR CI [#50007152184](https://github.com/lemgenda/star-eater-retro/actions/runs/50007152184) both passed. `/me/export` now includes `profiles.futuristic_design`, and the integration test verifies a saved legacy `cherry` value is exported.
- Confirmed finding in `js/modules/accounts/ship-look.ts`: `cachedSchema` previously validated `design` against canonical IDs only. Because `VersionedStorage.read` rejects the entire object when any field fails validation, a v1 cache containing a historical alias such as `cherry` (or an unknown retired ID) returned `null`; `loadShipLook` then replaced the whole appearance with defaults, losing the cached hull/decal colours. The fix normalizes the four legacy aliases to canonical IDs and treats unknown design strings as a design-only fallback, preserving valid cached colours. Regression coverage in `tests/unit/persistence.test.ts` checks alias migration, unknown-ID fallback, and canonical profile writes. This is a local-cache compatibility fix only; no profile API, gameplay, or renderer changes.
---

## 2. Completed work

The following PRs were confirmed merged by the user or verified in GitHub history.

| PR | Title | Completed scope |
|---|---|---|
| [#52](https://github.com/lemgenda/star-eater-retro/pull/52) | Render Retro ship and weapons as pixel-native canvas art | Retro hull is pixel-native canvas artwork and recolourable; no ship sprites. Retro weapon effects use the intended simple solid forms. |
| [#53](https://github.com/lemgenda/star-eater-retro/pull/53) | Add configurable bot combat and shield HP controls to sandbox | Sandbox Bot tab exposes bot HP, player shield HP/capacity, shield enable/disable, and independent projectile, beam DPS, and ion-pulse damage settings. Shield absorbs damage first; overflow reaches hull; disabled/depleted shields route damage to hull. |
| [#54](https://github.com/lemgenda/star-eater-retro/pull/54) | Share ship presentation rules between game and sandbox | Added a shared simulation/DOM-independent ship-presentation contract, canonical layer ordering, tint/variation/visibility/animation rules, and module mount data. Production adapter maps game progression/mastery; sandbox uses the shared builder. |
| [#55](https://github.com/lemgenda/star-eater-retro/pull/55) | Share ship mount geometry and module rendering with sandbox | Shared simulation-independent mount geometry and production mount painter; sandbox uses the production painter and shared geometry. |
| [#56](https://github.com/lemgenda/star-eater-retro/pull/56) | Align sandbox ship appearance editor with production schema | Shared production schema/parser; sandbox imports/exports the full schema; nine Futuristic design IDs and aliases; config defaults and mount settings preserved. |
| [#57](https://github.com/lemgenda/star-eater-retro/pull/57) | Expand ship rendering parity coverage | Merged; added Futuristic loader/component progression coverage and Retro no-sprite painter coverage. |
| [#59](https://github.com/lemgenda/star-eater-retro/pull/59) | Model Ion Core as an independent ship component | Merged; Ion Core has an independent presentation layer and follows Ion Pulse damage mastery progression. |
| [#60](https://github.com/lemgenda/star-eater-retro/pull/60) | Share Retro hull rendering between game and sandbox | Merged; production and sandbox now use the same progression-aware, recolourable Retro hull painter. |
| [#61](https://github.com/lemgenda/star-eater-retro/pull/61) | Share Modern SVG hull rendering between game and sandbox | Merged; both renderers use the same recolourable, progression-aware SVG hull and decal geometry. |
| [#62](https://github.com/lemgenda/star-eater-retro/pull/62) | Align Futuristic shield opacity | Sandbox shield sprite opacity follows current shield integrity, matching production. |
| [#63](https://github.com/lemgenda/star-eater-retro/pull/63) | Align Futuristic shield compositing | Sandbox uses production `source-over` compositing for the Futuristic shield sprite. |
| [#64](https://github.com/lemgenda/star-eater-retro/pull/64) | Align Futuristic Shadow shield orientation | Per-design shield orientation is shared by production and sandbox. |
| [#65](https://github.com/lemgenda/star-eater-retro/pull/65) | Verify independent Futuristic component progression and visibility | Browser validation confirms six distinct component rows use six distinct progression columns and the sandbox respects per-layer visibility. |
| [#66](https://github.com/lemgenda/star-eater-retro/pull/66) | Verify Futuristic mount offsets and orientation parity | Browser validation covers per-preset hull/shield orientation and engine/projectile/beam mount offsets. |
| [#67](https://github.com/lemgenda/star-eater-retro/pull/67) | Align Ion Pulse rendering between game and sandbox | Player pulse rendering uses the shared production painter; simulation is unchanged. |
| [#68](https://github.com/lemgenda/star-eater-retro/pull/68) | Align player projectile and beam effects between game and sandbox | Player tracer and beam-segment rendering use shared production helpers. |
| [#69](https://github.com/lemgenda/star-eater-retro/pull/69) | Align Futuristic CSS shield fallback with production | Sandbox CSS fallback matches production radius, rim tint, HP/upgrade thickness, integrity opacity, and no-shadow treatment. |
| [#70](https://github.com/lemgenda/star-eater-retro/pull/70) | Verify Modern SVG hull runtime loading and fallback | DOM test verifies fallback while loading, SVG draw after completion, and cached image reuse. |
| [#71](https://github.com/lemgenda/star-eater-retro/pull/71) | Verify Modern SVG hull ranks and decal-off rendering | Unit tests cover all ten clamped hull ranks and decal-off SVG output after a decal-enabled build. |
| [#72](https://github.com/lemgenda/star-eater-retro/pull/72) | Verify Modern SVG hull rendering in browser | Playwright checks live sandbox SVG at rank 1 and 10, independent hull/decal colours, decal-off, and re-enable with a new colour. |
| [#73](https://github.com/lemgenda/star-eater-retro/pull/73) | Verify Futuristic legacy aliases and asset resolution | Production loader DOM test confirms each legacy alias reuses its canonical asset URL; Playwright verifies all nine IDs, five canonical top-down assets, and real sandbox import normalization for all four aliases. |

### Key merged implementation details

- PR #53's combat settings and shield damage flow are in place.
- PR #54/#55 established shared presentation and mount-rendering code instead of maintaining divergent game and sandbox implementations.
- PR #56 aligned the sandbox appearance editor with the production configuration schema.
- The Futuristic design map exposes nine IDs:
  - Canonical designs: `comet`, `hunter`, `shadow`, `striker`, `thunder`
  - Aliases: `white`, `black`, `blue`, `cherry`
- Current alias source mapping:
  - `white → hunter`
  - `black → shadow`
  - `blue → comet`
  - `cherry → striker`
- The Futuristic sheet model is a 10-column × 6-row layout: six independently upgradeable ship components, ten upgrade/progression columns.

---

## 3. Remaining work — execution order

### P0 — Architecture foundation (completed)

- [x] PR #57 merged; Futuristic design loader and independent component progression coverage is on `main`.
- [x] PR #59 merged; Ion Core is represented as an independent ship component and maps to Ion Pulse damage mastery.
- [x] PR #60 merged; production and sandbox share the same Retro hull painter and progression geometry.
- [x] PR #61 merged; shared Modern SVG hull/decal geometry is on `main`.
- [x] Refreshed `main` to `676a26ef3c1391236a7f2faec04f7cca43bb0f71` before starting the Futuristic runtime audit.

### P1 — Runtime rendering parity audit

The architecture and tests have been brought together, but the next substantive task is to verify the actual runtime output across the supported styles and ensure the shared rules are applied consistently.

- [ ] Continue the production game renderer vs sandbox runtime audit for **Retro**, **Modern**, and **Futuristic 3D**. Retro now shares the same hull painter (PR #88); remaining work is actual runtime verification and cross-style checks for progression, tint, visibility, mounts, orientation, assets, and animation.
- [x] Retro hull geometry parity: production and sandbox now call the shared normalized `retroHull()` painter, including structural-integrity variation and preview-size scaling (PR #88). The painter is also reused for Retro Star Power afterimages. This closes the duplicated-geometry implementation mismatch; it does not by itself establish exhaustive in-game pixel parity or visual sign-off.
- [x] Modern hull parity implementation merged in PR #61: shared SVG geometry and decal artwork are used by production and sandbox.
- [x] Verify Modern SVG loading-to-ready transition and cached-image reuse in the production painter (PR #70 DOM test; full browser visual parity remains open).
- [x] Verify all ten SVG hull ranks are distinct and clamped; decal-off output does not retain the prior decal colour (PR #71 unit tests).
- [x] Verify representative Modern SVG browser output at hull ranks 1 and 10, independent hull/decal colour changes, decal-off removal, and decal re-enable with a new colour (PR #72). All ten rank values are covered by PR #71 unit tests; exhaustive all-rank browser screenshots and production canvas pixel parity are not claimed.
- [x] Avoid duplicate decal rendering: Modern decal details are part of the shared SVG and the production decal-sprite overlay is skipped.
- [ ] Verify each style uses the same shared layer order, component visibility, mount geometry, component tint, variation selection, and animation/presentation rules. Futuristic component visibility, mounts, and hull/shield orientation are covered by PRs #65–#66; cross-style full parity remains open.
- [x] Verify all six ship components progress independently in the Futuristic sheet model; PR #65 browser coverage assigns six distinct ranks/columns. No global ship-level value may flatten component-specific progression.
- [x] Verify that each Futuristic component selects its own sheet row and progression column (PR #65 browser coverage).
- [x] Verify aliases resolve to their intended canonical Futuristic sheet assets in the production loader and sandbox importer (PR #73).
- [x] Verify all five canonical Futuristic assets are present and served under the repository's game/sandbox static asset paths (PR #73). A separate production CDN/deployment-cache smoke test is not claimed.
- [x] Check that appearance selection and saved player appearance remain compatible with existing profile data and legacy IDs (PR #78: canonical profile responses/writes; legacy PATCH aliases accepted; existing rows normalized; canonical picker option values and EN/HR labels).
- [ ] Check that sandbox import/export round-trips the complete production schema without dropping fields or resetting unrelated settings. Confirmed defects now closed: independent hull/shield orientation (PR #82) and asymmetric mount geometry (PR #84). Keep the broader round-trip audit open until all remaining production fields, asset assignments, and unrelated workbench settings are browser-verified.

### P2 — Visual and gameplay-facing effect verification

Verify the following requirements in the actual game, not only in unit tests or the sandbox preview.

#### Retro 8-bit

- [x] Ship hull uses recolourable pixel-native canvas geometry, not ship image sprites (PR #52/60; painter coverage merged).
- [ ] Main/hull colour is applied consistently to the player ship presentation.
- [ ] Shield is a solid CSS ring, not a sprite. Base thickness responds to shield HP; upgrade level adds thickness; current HP depletion makes the ring thinner.
- [x] Player projectile visuals use shared style-native rendering (PR #68); confirm any remaining enemy projectile paths separately.
- [x] Player beam segment rendering is shared between production and sandbox (PR #68); width remains caller-controlled. Verify complete in-game expansion/upgrade behavior separately.
- [x] Player Ion Pulse ring rendering is shared between production and sandbox (PR #67); verify complete in-game progression/expansion behavior separately.
- [ ] Confirm shield depletion and shield-off states visually match the damage state.

#### Modern 2D

- [x] Ship is rendered from recolourable SVG artwork using the shared production/sandbox hull implementation (PR #61); rank/decal visual coverage remains open.
- [ ] Main/hull colour and decal colour are independently adjustable and applied correctly.
- [ ] Shield and projectile colour/brightness treatments remain subtle and readable.
- [ ] Laser is a solid expanding effect.
- [ ] Ion pulse dissipates/expands as intended.
- [ ] Component progression and module mounts remain consistent with the shared presentation contract.

#### Futuristic 3D / sprite-sheet style

- [x] All five canonical top-down presets/assets are verified present and sandbox rendering is exercised (PR #73).
- [x] All nine selectable IDs (five canonical plus four aliases) resolve correctly in the production sheet loader and sandbox import path (PR #73).
- [ ] The six sheet rows remain independently mapped to the six ship components.
- [ ] Each component uses its own upgrade/progression column; no single global level drives the whole ship.
- [x] Futuristic sprite-shield opacity follows current shield integrity in production and sandbox (PR #62; browser-checked for all five canonical presets).
- [x] Futuristic shield opacity rule aligned: sandbox now uses `globalAlpha = shieldHealth`, matching production `PlayerPainter` (PR #62 merged).
- [x] Futuristic shield compositing parity: sandbox uses the production `source-over` blend mode; browser gate asserts it for all five canonical presets (PR #63 merged).
- [x] Futuristic Shadow shield orientation parity: PR #64 moves the per-design shield orientation into shared validated appearance data and applies it in both production and sandbox; push/PR CI and browser validation passed.
- [ ] Futuristic projectile sprites load and render correctly; PR #68 covers player projectile effects, not all ship-mounted sheet artwork.
- [x] Player laser/beam and Ion Pulse effects use shared production/sandbox painters (PRs #67–#68); verify remaining enemy/effect cases separately.
- [ ] Confirm the correct top-down assets are used; remove any obsolete dependency on old left/right/three-view sheets.

### P3 — Sandbox controls and asset tooling regression pass

- [ ] Re-test Bot tab controls: bot HP, shield HP/capacity, shield on/off, projectile damage, beam DPS, and ion-pulse damage.
- [ ] Verify bots damage both shield and hull through the same intended damage path; shield absorbs first, overflow reaches hull.
- [ ] Verify zero shield capacity, depleted shield, and disabled shield are safe edge cases.
- [ ] Verify shield visual thickness/fade responds to HP and upgrade level as specified for the selected style.
- [ ] Verify sandbox ship settings affect the rendered ship and effects, not only the displayed controls.
- [ ] Confirm sandbox uses production schema, shared geometry, and shared presentation logic rather than duplicate rules.
- [ ] Asset Mapper UI cleanup remains a requirement to verify: remove **Pick folder/files** and **Download PNG/Export SVG**; put the three Export buttons on one row; put Import/Reset below; remove the explanatory help text.
- [ ] Check that the cleanup has not removed any required import/export/reset functionality.

### P4 — Browser, regression, and release validation

- [ ] Run the complete CI workflow on the final PR head; inspect failed job logs rather than repeatedly pushing speculative fixes.
- [ ] Ensure type-check, lint, unit tests, DOM tests, build, and browser validation all pass.
- [ ] Extend browser smoke coverage where needed to exercise actual runtime style switching and appearance selection, not just asset presence.
- [ ] Exercise at least one ship configuration with different upgrade levels across all six components.
- [x] Exercise all nine Futuristic IDs through sandbox import normalization and verify canonical preset selection (PR #73). The browser gate separately exercises real bundled sheet rendering; a blanket no-console-error claim is not made.
- [ ] Regression-test existing player profile/appearance persistence and progression.
- [ ] Regression-test gameplay controls and weapon firing after renderer changes.
- [ ] Check the relevant desktop and mobile layouts for sandbox controls and ship previews.
- [ ] Record any known deferred issues explicitly; do not mark a performance issue fixed without measuring it.

---

## 4. Non-regression requirements

These are hard constraints for all follow-up implementation work.

1. **Six independent ship parts:** engine, hull, projectile weapon, beam weapon, ion core, and shield each have their own upgrade/progression state. Do not collapse them into one ship level.
2. **Game/sandbox parity:** the sandbox must exercise the same production presentation, geometry, schema, and rendering rules wherever possible.
3. **Preserve gameplay:** renderer and appearance work must not silently change simulation, damage, firing, movement, or progression mechanics.
4. **Preserve player data:** keep existing appearance IDs and profile data backward-compatible; migrate aliases deliberately.
5. **Style-specific rendering:** Retro remains pixel-native and recolourable; Modern remains recolourable SVG; Futuristic remains top-down sheet-based.
6. **Shield state is real:** shield visuals must reflect shield upgrade and current HP, and combat damage must correctly transition from shield to hull.
7. **No obsolete asset assumptions:** the Futuristic runtime must use the current top-down sheets, not depend on missing legacy three-view assets.
8. **No speculative completion claims:** a passing unit test is not proof of browser/runtime parity; report exactly what was tested.

---

## 5. Deferred / previously deprioritized items

- Performance console warnings such as forced reflow and long `requestAnimationFrame` handlers were explicitly deferred while ship functionality and rendering were being addressed. Revisit only after the functional audit, unless they become a reproducible blocker.
- Do not expand scope into unrelated game features while the ship architecture parity audit remains incomplete.

---

## 6. Required GitHub workflow

1. Start from the latest `main` only after the current PR is merged.
2. Create a focused feature branch for each coherent change set.
3. Make the smallest logical implementation and test changes together.
4. Push commits to the feature branch and inspect the Actions run for the exact latest head SHA.
5. If a workflow fails, inspect the failing job and logs, fix the root cause, push, and re-check the new head. A green run on an older SHA does not validate a newer commit.
6. Keep PRs open until the user explicitly approves merging.
7. Do not merge, force-push, or deploy without explicit authorization.
8. Report PR URL, branch, exact head SHA, validation result, and any remaining blockers after each task.

The user prefers direct work in the GitHub repository rather than instructions to use Claude Code. Keep technical handovers and implementation notes in English.

---

## 7. Useful project references

- Repository: https://github.com/lemgenda/star-eater-retro
- Merged Retro parity work: https://github.com/lemgenda/star-eater-retro/pull/60
- Merged Ion Core component work: https://github.com/lemgenda/star-eater-retro/pull/59
- Merged Modern SVG parity: https://github.com/lemgenda/star-eater-retro/pull/61
- Current Futuristic shield parity branch: `fix/futuristic-sandbox-layer-visibility`
- Shared presentation work: https://github.com/lemgenda/star-eater-retro/pull/54
- Shared mount geometry/rendering: https://github.com/lemgenda/star-eater-retro/pull/55
- Sandbox/production appearance schema parity: https://github.com/lemgenda/star-eater-retro/pull/56

---

## 8. First instruction for the next session

**Continue the P1 runtime rendering parity audit from the latest merged `main`.** PR #62 aligned Futuristic shield opacity, PR #63 aligned compositing, and PR #64 aligned Shadow shield orientation. Next inspect all six Futuristic component rows, independent variation selection, visibility, and mounts in both production and sandbox. Follow with Modern SVG async loading and style-specific effect parity. Never mark implementation complete solely from unit tests.

### 2026-12-17 — Browser gate lint correction

- Latest head before this correction: `02c43cefd01d384f29fc9e16469e37bd59508992`.
- Push run [49933600344](https://github.com/lemgenda/star-eater-retro/actions/runs/49933600344) and PR run [49933608634](https://github.com/lemgenda/star-eater-retro/actions/runs/49933608634) both failed during ESLint, before browser validation.
- Root cause: `setRange` in `scripts/validate-browser.ts` used an expression-bodied async arrow returning the `void` result of Playwright `evaluate`, violating `@typescript-eslint/no-confusing-void-expression`.
- Corrected by using a block body and explicitly awaiting `evaluate`. No runtime or shield assertion behavior changed.
- New CI validation is pending on the correction commit; do not merge until both push and PR workflows pass and the browser shield-opacity assertion is green.

### 2026-12-17 — Follow-up lint correction

- The first lint correction fixed the expression-bodied `setRange` callback, but the next CI run on head `76ad011cbae90a75e0cb29bd4cc88f378c72e1f4` still failed at `scripts/validate-browser.ts:239`.
- Exact remaining violation: the `forEach` callback inside `openAccordion` returned the `void` result of `classList.remove` from an expression body.
- Changed that callback to a block body. This is a lint-only correction; accordion state behavior is unchanged.
- New head requires fresh push and PR workflow validation; the PR remains unmerged.

### 2026-12-17 — Handover Markdown lint correction

- Latest push and PR CI runs on head `38625a78a3530812ddc008bcf9470aedc88bac56` passed the test/coverage stages but failed Markdown lint because this document had duplicate blank lines before the two latest lint-history headings (reported at lines 209 and 218).
- Removed the extra blank lines only. No code or browser-test behavior changed. Awaiting fresh CI validation on the updated head.

### 2026-12-17 — Browser gate accordion visibility correction

- Latest head `c7c572b6f96a4cd206c03dcfb7225df457d28df7` passed Markdown lint and reached the Playwright browser gate, but both push run [49937872119](https://github.com/lemgenda/star-eater-retro/actions/runs/49937872119) and PR run [49937885478](https://github.com/lemgenda/star-eater-retro/actions/runs/49937885478) failed when Playwright tried to select hidden `#orientation`.
- `#orientation`, shield placement/scale, and crosshair controls are in accordion 2 (`Asset Mapper & Auto-Center`), not accordion 1 (`Style, Colors & 0G Physics`). The test was leaving accordion 1 open when it edited mapper controls.
- Updated the browser gate to explicitly open the style accordion before changing style/chassis, and the mapper accordion before changing orientation and mapper settings, including the persistence checks. The test continues to use real visible controls.
- New head is pending CI; PR #62 remains unmerged until both workflows and the shield-opacity browser assertion pass.

### 2026-12-17 — Browser gate accordion interaction correction

- Push run [49940421188](https://github.com/lemgenda/star-eater-retro/actions/runs/49940421188) and PR run [49940426514](https://github.com/lemgenda/star-eater-retro/actions/runs/49940426514) on head `54ffe028d6cfc665233723a40fb0f9d622e3a669` both passed the build, W3C validation, and earlier validation stages, then failed at the same Playwright action: selecting hidden `#chassisPreset`.
- Root cause in the test helper: it forced accordion CSS classes directly instead of using the sandbox's actual accordion button behavior. That bypassed the exclusive-toggle interaction and made the helper's assumptions about open state unreliable.
- Replaced direct class mutation with a state-aware helper: inspect whether the target accordion is open, click its real heading only when closed, then wait for its `.acc-body` to become visible before continuing.
- This changes browser-test setup only; no production or sandbox rendering behavior was changed. Validate the new head with both push and PR workflows; shield opacity remains unverified until the browser gate completes.

### 2026-12-17 — Markdown lint correction

- Both push run [49947821908](https://github.com/lemgenda/star-eater-retro/actions/runs/49947821908) and PR run [49947827759](https://github.com/lemgenda/star-eater-retro/actions/runs/49947827759) completed tests/coverage but failed `lint:md` at line 236 because of two blank lines between the latest handover entries. The browser gate did not execute in those runs.
- Removed the extra blank line. The accordion interaction change is still awaiting browser validation; no rendering code changed.

### 2026-12-17 — Latest Markdown lint failure

- Push run [49950942865](https://github.com/lemgenda/star-eater-retro/actions/runs/49950942865) and PR run [49950948864](https://github.com/lemgenda/star-eater-retro/actions/runs/49950948864) on head `5f9ddfbab29062981a1a5a3f1ae19f0c48f75f5c` both failed at `lint:md`: `MD012/no-multiple-blanks` at line 243. The browser gate did not execute.
- Normalized repeated blank-line sequences throughout this document. No source or browser-test code changed; fresh CI is required before assessing the accordion helper or shield-opacity assertion.

### 2026-12-17 — Futuristic shield compositing parity follow-up

- PR #62 merged at `ebcbb40dc2efae98f30725dbe9d8c5e6472b61e6`; the sandbox shield-opacity multiplier was removed and the browser gate verifies full-health opacity across all five canonical Futuristic presets.
- The next runtime comparison found that the sandbox alone set `globalCompositeOperation = 'screen'` for the Futuristic sprite shield. Production `PlayerPainter` applies only `globalAlpha` and uses the normal canvas `source-over` compositing mode. This could make the sandbox shield appear brighter than the game despite matching opacity.
- Branch `fix/futuristic-shield-compositing-parity` removed the sandbox-only blend override and extended Playwright draw instrumentation to assert the shield draw's composite operation for each preset. PR #63 merged after both workflows passed (runs #964 and #965).

### 2026-12-17 — Futuristic shield compositing merged; Shadow orientation mismatch identified

- PR #63 merged to `main` at `b7370fb4b97609265c2e206972f575cbacaee6a9`. Both push workflow [#964](https://github.com/lemgenda/star-eater-retro/actions/runs/49953499639) and pull-request workflow [#965](https://github.com/lemgenda/star-eater-retro/actions/runs/49953524425) passed on the PR head.
- The merged change removes the sandbox-only `screen` composite operation; the browser gate verifies `source-over` on shield draws for all five canonical Futuristic presets.
- Next finding from direct renderer comparison: sandbox rotates only the Shadow preset shield by 180 degrees, while production has no equivalent shield-only rotation and all shared hull orientations are currently `down`. This is recorded as the next focused parity task; verify the asset's intended orientation before changing rendering behavior.
- Created branch `fix/futuristic-shadow-shield-orientation-parity` from the merged main SHA. This branch is for the next narrow correction; no merge or production deployment is authorized.

### 2026-12-17 — Shared Futuristic shield orientation implementation

- Branch `fix/futuristic-shadow-shield-orientation-parity` adds per-design shield orientation to the validated appearance schema and all nine design entries. The Shadow preset and `black` alias are configured as `up`; the remaining presets/aliases are `down`. Hull orientation remains a separate setting.
- Production `PlayerPainter` and the sandbox now apply the same shared shield orientation setting; the sandbox-only Shadow conditional has been removed.
- Added a unit test for independent shield-vs-hull orientation and extended the browser gate to assert the shield draw's rotation count for each canonical Futuristic preset.
- Latest code/test commit before this handover update: `47cad2b5b1c5a6b87f24d8704f8b73eeb6b72e39`. Validation is pending; do not merge until both push and pull-request workflows pass, including the browser gate.

### 2026-12-17 — Futuristic Shadow shield orientation merged; six-component audit started

- PR #64 ([Align Futuristic Shadow shield orientation between game and sandbox](https://github.com/lemgenda/star-eater-retro/pull/64)) merged to `main` at `92057526a26cbf163bf0dcf3e36c2748332fe458`.
- The exact PR head was `c404cc5c3a2a95132cb1fded4589399b86ef1a4b`. Push workflow [#976](https://github.com/lemgenda/star-eater-retro/actions/runs/49956713492) and pull-request workflow [#977](https://github.com/lemgenda/star-eater-retro/actions/runs/49956719234) both completed successfully, including the browser validation gate.
- The shared appearance schema now owns each Futuristic shield's orientation. Shadow and the `black` alias use `up`; the other designs use `down`. Production `PlayerPainter` and the sandbox consume the same setting. This is separate from hull orientation.
- Started the next focused work branch from the merge commit: `audit/six-component-progression-visibility`.
- Source inspection confirms the shared presentation contract models six independently ranked layers: engine, hull, projectile weapon, beam weapon, ion core, and shield. Beam/projectile/shield visibility is explicit; engine, hull, and ion core are always visible in the current builder. Production maps six Futuristic sheet rows independently (engine row 2, shield row 1, hull row 0, projectile row 3, beam row 4, ion core row 5), using each layer's own variation.
- The existing browser gate counted six distinct sheet rows but did not vary the six component levels independently or verify their selected source columns. Added browser instrumentation for source X coordinates and set six distinct component ranks before sampling each canonical preset. The gate now checks one stable progression column per row and six distinct columns overall.
- The sandbox's Futuristic sheet painter previously drew every component row unconditionally (except the shield), even though production checks the shared layer's `visible` flag for projectile, beam, ion core, and shield. Updated the sandbox to gate each sheet row on the corresponding shared presentation layer visibility. Current sandbox inputs still model the projectile and beam systems as installed, while shield visibility follows the shield toggle; the change makes rendering honor the contract rather than bypass it.
- This focused visibility-parity correction and expanded browser coverage are committed on `audit/six-component-progression-visibility`; CI/browser validation is pending. The six-component progression/visibility audit remains open until the new browser gate passes.

### 2026-12-17 — Six-component progression and visibility parity follow-up

- Branch: `audit/six-component-progression-visibility`, based on PR #64 merge commit `92057526a26cbf163bf0dcf3e36c2748332fe458`.
- Commit `e5db56a77663734e42533a551008d9137407bf17` extends `scripts/validate-browser.ts`: it records source X as well as source Y, sets engine/hull/shield/projectile/beam/ion ranks to six distinct values, and checks that all six Futuristic sheet rows use stable, distinct progression columns across the canonical preset loop.
- Commit `6ae1e7b3b26706ba5a7d9652af61b807748f588e` updates the sandbox Futuristic painter to honor each shared presentation layer's `visible` property for engine, hull, projectile weapon, beam weapon, ion core, and shield. This matches production's visibility-gated drawing contract; the current builder keeps engine/hull/ion core visible and sandbox keeps its projectile/beam systems installed.
- Pending validation: run the complete push and pull-request workflows against the final branch head, inspect browser-gate failures at their root cause, and do not call the branch green until both pass.

### 2026-12-17 — PR #65 first validation attempt: red

- Push workflow [#982](https://github.com/lemgenda/star-eater-retro/actions/runs/49958163096) reached `npm run validate:all` and failed only at Markdown lint: `docs/SHIP-ARCHITECTURE-HANDOVER.md` had MD012 duplicate-blank-line errors at lines 276 and 288. The validation run did not establish the browser gate result.
- Pull-request workflow [#983](https://github.com/lemgenda/star-eater-retro/actions/runs/49958182682) failed earlier during `npx playwright install --with-deps chromium`: the Microsoft Ubuntu package feed returned HTTP 403, causing apt to exit 100. Tests were skipped; this is a runner dependency-installation failure, not a product assertion.
- Corrected the duplicate blank lines in this handover. Rerun both workflows after this commit. If the Microsoft package feed failure repeats, adjust CI's Playwright dependency installation to avoid the failing third-party apt feed while preserving required Chromium system dependencies; do not skip browser validation.
- PR #65 remains draft and unmerged until push and pull-request workflows both pass, including the browser gate.

- Follow-up CI runs #984 (push) and #985 (pull request) both passed Playwright installation and the test suite but stopped at the same remaining MD012 issue at line 294 (an extra blank line before this validation-attempt heading). Removed that final duplicate blank line in commit `94292225808edf6bef963a7d2381ff03ad880bd5`; both workflows must be rerun on the new head, and browser-gate status remains unverified until they complete.

### 2026-12-17 — PR #65 merged; six-component progression/visibility audit closed

- PR #65 ([Verify independent Futuristic component progression and visibility](https://github.com/lemgenda/star-eater-retro/pull/65)) merged to `main` at merge commit `f4011d6e4ba221ffab93d09b9eddac179f854a09`; PR head was `4856e285a61a242d45945949b5f3b58efad09d80`.
- Push workflow [#49959720632](https://github.com/lemgenda/star-eater-retro/actions/runs/49959720632) and pull-request workflow [#49959728815](https://github.com/lemgenda/star-eater-retro/actions/runs/49959728815) both completed successfully on the exact PR head. The browser gate passed; PR #65 is merged, not draft or pending.
- The branch now verifies six independently ranked Futuristic component rows through distinct, stable source columns and makes sandbox sheet rendering honor each component's shared visibility flag. The earlier red attempts (#982–#985) were superseded by the successful final runs; their lint and runner issues are resolved.
- Next audit: compare production and sandbox Futuristic mount geometry, per-design sheet orientation, and preset-specific offsets. Trace the shared appearance/mount schema and both draw paths, then add focused tests/browser assertions for parity. Keep this as a separate narrow branch/PR; do not merge without explicit user approval.

### Futuristic mount/orientation/offset audit — initial findings

- Production and sandbox currently use the same normalized Futuristic mount table from `data/ship-appearance.json`. Their engine, projectile, and beam offset equations match: rotate ship-space anchors by `(-y, x)`, then apply the same legacy nose offsets (+0.08 engine, -0.06 projectile, -0.28 beam). Hull orientation is applied only to the hull; sprite-shield orientation and shield Y/scale are separate per-design settings.
- The sandbox exposes mount geometry style independently from visual style and initializes that selector to Retro. Production selects `MOUNT_TABLES.futuristic` whenever rendering Futuristic. The previous browser parity loop changed the visual style but did not explicitly select Futuristic mount geometry, so it did not guarantee a production-equivalent mount table during the check.
- Added an explicit `mountStyle=futuristic` selection and assertion to the browser gate before its Futuristic preset loop (commit `56dd9c5cb44bcfc3c903b40977fc230cda299f3d`). This is a validation correction, not yet evidence that all mount destinations match pixel-for-pixel.
- Remaining work in this audit: add assertions for the actual destination offsets of engine/projectile/beam layers under non-default Futuristic mounts, cover hull and shield orientation independently for all canonical presets, then run both CI workflows and inspect the browser artifacts. Do not mark this audit complete until those assertions pass.

- Extended the browser instrumentation to capture destination X/Y/width/height for each sheet draw. The Hunter preset probe perturbs the Futuristic engine X/Y, nose-blaster X, and nose-emitter X controls and compares the resulting row-2/row-3/row-4 destination deltas against the expected rotated mount transform. The probe resets its capture buffers before sampling and uses a bounded 5-second wait to avoid an unbounded browser-gate hang.
- Draft PR #66: [Verify Futuristic mount offsets and orientation parity](https://github.com/lemgenda/star-eater-retro/pull/66). Initial push/PR runs #49961200465 and #49961353179 remained in validation longer than expected while the probe wait was unbounded; replaced that wait in commit `4065b07a6210680a8e722c42f0462f01a3205338`. Validate the new head; do not treat the earlier runs as passing.

- The first PR browser run (#49961353179) reached the sandbox gate and failed because `#mountStyle` is inside the collapsed “3. Ship Geometry & Mount Positions” accordion. The control was present but not visible to Playwright. Updated the gate to open that accordion before selecting Futuristic mounts (commit `eacf5195c1fea26a51ea7b390b16c712b2981a93`). The earlier unbounded probe wait was also replaced with a buffer reset and a 5-second bounded wait. Revalidate this new head; the audit is still open.

- The next push run (#49962079821) reached the new mount-delta assertions. Engine movement matched, but projectile and beam deltas were sampled before all four control changes had reached a fresh animation frame: the capture buffers were cleared before the sequential UI updates. Moved the buffer reset to after all anchor changes so the measured frame reflects the complete new mount table (commit `ae8471a3ffd47197f202506358e08aa57e67f650`). This was a browser-probe sequencing issue; the production/sandbox formulas remain aligned by source inspection. Rerun both workflows before drawing conclusions about parity.

- On commit `a91125af70502d16f506f88cd1afba40f72075c0`, push workflow [#49962750769](https://github.com/lemgenda/star-eater-retro/actions/runs/49962750769) and PR workflow [#49962757140](https://github.com/lemgenda/star-eater-retro/actions/runs/49962757140) both passed; the PR run's browser gate reported zero problems. The earlier push-only failure was the mount-probe sampling race; the corrected capture order passed in both workflows.
- Added a final strengthening assertion in commit `28a97e8bb3f047aaa194f0365714f1fd8e4f3c85`: the browser gate checks each preset's configured hull orientation as loaded from that preset, rather than overwriting the control with the expected value, and verifies the hull draw rotation.
- Final handover commit `368be25779e87dd3bef8ae830e4da26b87c0f6cd` was validated by push workflow [#49964433693](https://github.com/lemgenda/star-eater-retro/actions/runs/49964433693) and PR workflow [#49964441769](https://github.com/lemgenda/star-eater-retro/actions/runs/49964441769); both passed, including the browser gate. The audit is green and PR #66 remains draft/open/unmerged pending user review and merge.

### PR #66 validation complete — Futuristic mount/orientation parity

- Final PR head: `39428c6d3f8f41a16737198ec86b5eb40d42cf5d`.
- Push workflow [#49963597436](https://github.com/lemgenda/star-eater-retro/actions/runs/49963597436) and pull-request workflow [#49963606852](https://github.com/lemgenda/star-eater-retro/actions/runs/49963606852) both passed on the exact final head, including the browser gate.
- The browser gate now explicitly selects the Futuristic mount geometry table, verifies the per-preset hull orientation as loaded (without forcing it), verifies independent hull/shield rotation, and probes the engine/projectile/beam destination deltas when Futuristic mount anchors are changed. Browser gate reported zero problems.
- PR #66 remains draft/open/unmerged pending user review and merge. Do not merge without explicit user approval. Once merged, proceed to the next focused audit: effects parity across Retro/Modern/Futuristic (shield HP/thickness, projectile, beam/laser, and ion pulse progression/geometry).

### 2026-12-17 — PR #66 merged; Futuristic mount/orientation/offset audit closed

- PR #66 ([Verify Futuristic mount offsets and orientation parity](https://github.com/lemgenda/star-eater-retro/pull/66)) is confirmed merged to `main` at merge commit `98b88084bee0063eec601ee08feeeca7e2c550c5`.
- Exact PR head: `0f1c0d747341af48522f5b375ec6972f1f1c39f9`. Push workflow [#49965310530](https://github.com/lemgenda/star-eater-retro/actions/runs/49965310530) and pull-request workflow [#49965320476](https://github.com/lemgenda/star-eater-retro/actions/runs/49965320476) both passed on that exact head, including the browser gate.
- The browser gate explicitly selects the Futuristic mount table, checks each preset's configured hull orientation without overriding it, checks shield orientation independently, and verifies engine/projectile/beam destination movement against the rotated Futuristic mount-anchor deltas.
- This closes the Futuristic mount/orientation/offset audit. The older pending/unmerged notes above describe earlier states and are superseded by this merge record.
- Next focused branch: `audit/cross-style-effect-parity`, created from the PR #66 merge commit. Scope: compare production and sandbox effect rendering for shield HP/thickness, projectiles, beam/laser, and ion pulse across Retro, Modern, and Futuristic. Preserve simulation/damage semantics and isolate any renderer-only discrepancies.

### Cross-style effect parity audit — Ion Pulse alignment in progress

- Production and sandbox were using different player Ion Pulse rendering formulas. Production derives a two-part opacity envelope from normalized radius, scales the main ring width by progression through the pulse, and adds a white inner rim for Modern/Futuristic. The sandbox instead used a linear fade and a separate fixed/upgrade-derived width formula.
- Added a shared `ionPulseRing` painter in `js/modules/render/ship-module-painter.ts`. Production `PlayerPresenter` and the sandbox now call the same helper for the player's pulse. Enemy pulse rendering remains separate and unchanged.
- Added unit coverage for the shared draw sequence and Retro's single pixel-weighted ring. This is a presentation-only change; pulse radius, speed, collision checks, damage, pushback, and echo behavior are untouched.
- Current branch: `audit/cross-style-effect-parity`. The Ion Pulse alignment is implemented but not validated until both push and PR workflows pass on the final head.
- Remaining effect audit after this narrow change: compare player projectile tracers and beam segments, then Futuristic CSS shield fallback tint/opacity/thickness; verify shield HP base thickness plus upgrade bonus and keep sprite-shield opacity tied to current integrity.

### 2026-12-17 — PR #67 merged; Ion Pulse parity closed

- PR #67 ([Align Ion Pulse rendering between game and sandbox](https://github.com/lemgenda/star-eater-retro/pull/67)) merged to `main` at `71ded925afd84d680c104984c6c0c80f9668fb37`.
- Exact PR head: `5ff91343de05680da6a4279b0599133eac7165f2`. Push workflow [#49967539703](https://github.com/lemgenda/star-eater-retro/actions/runs/49967539703) and pull-request workflow [#49967549609](https://github.com/lemgenda/star-eater-retro/actions/runs/49967549609) both passed, including browser validation.
- Production and sandbox now use the same `ionPulseRing` painter for player pulses. Enemy pulse presentation and all pulse simulation/damage semantics remain unchanged.

### Player projectile and beam parity — implementation in progress

- New branch: `audit/projectile-beam-effect-parity`, based on merged PR #67 commit `71ded925afd84d680c104984c6c0c80f9668fb37`.
- Source comparison found player projectile mismatches: production Modern/Futuristic shots are 14px directional tracers with a 5px tinted glow and 2px light core; sandbox shots were 12×4 solid rectangles without the core. Retro sandbox shots were fixed at 6×6 while production derives pixel size from player size.
- Source comparison found beam mismatches: production Modern/Futuristic beams use three passes (outer tinted glow, inner tinted line, light core), while sandbox used a tinted outer line and a white inner line. Retro beam tint also differed when no decal was selected.
- Added shared `drawPlayerShot` and `drawBeamSegment` presentation helpers in `js/modules/render/ship-module-painter.ts`. Production `FirePresenter` and the sandbox now call those helpers. Sandbox Futuristic player weapons use the same default orange/magenta tints as production, which intentionally suppresses profile decal tint in Futuristic mode.
- Added unit tests for Modern/Futuristic tracer geometry and beam passes, plus Retro pixel sizing and single-pass beam rendering.
- These changes are renderer-only. Projectile velocity, damage, firing cadence, range, beam reach, width inputs, collision, and energy/damage simulation remain owned by their existing systems and are not changed.
- Validation is pending. Run both push and pull-request workflows on the final branch head and inspect the browser validation results before declaring parity complete. Next remaining effect task after this PR: Futuristic CSS shield fallback tint/opacity/thickness and final HP/upgrade-level behavior checks.

### 2026-12-17 — PR #68 first CI attempt: test-double lint failure

- PR #68 branch head `b3c5d75091cb239f3d026477b5c891497e44a70f` failed both push workflow [#49969357620](https://github.com/lemgenda/star-eater-retro/actions/runs/49969357620) and pull-request workflow [#49969372717](https://github.com/lemgenda/star-eater-retro/actions/runs/49969372717).
- Both runs installed dependencies and reached `npm run validate:all`; ESLint stopped at `tests/unit/visual-effects.test.ts:118` because the Retro projectile test used an empty `fillStyle` setter (`@typescript-eslint/no-empty-function`). Type-check had passed; unit/browser tests had not run.
- Replaced the empty setter with a setter that stores the assigned value. This changes only the test double and does not alter rendering behavior.
- Correction commit: `060f7b1b93bb794808ceb6ca4df98c0f7cd038d3`. Both push and pull-request workflows must be rerun against the final head; PR #68 remains draft and unmerged.

### 2026-12-17 — PR #68 second CI attempt: test-double setter lint correction

- The first setter correction on `b120f848b581e0a90aa9695bc7ef32b4800623d3` removed the empty-function lint error but introduced `@typescript-eslint/no-unused-vars` because the stored `fillStyle` value was never read. Both push [#49970457108](https://github.com/lemgenda/star-eater-retro/actions/runs/49970457108) and PR [#49970462321](https://github.com/lemgenda/star-eater-retro/actions/runs/49970462321) failed at ESLint before tests/browser validation.
- Replaced the setter body with `void value`: it consumes the assigned value without an unused local and is not an empty function. This is confined to the canvas test double.
- Correction commit: `5213733aea5bbb84fd08685ca7a135ed4637e6b5`. Awaiting both exact-head validation workflows; PR #68 remains draft and unmerged.

### 2026-12-17 — PR #68 third CI attempt: simplify canvas test double

- Both push [#49971034647](https://github.com/lemgenda/star-eater-retro/actions/runs/49971034647) and pull-request [#49971041142](https://github.com/lemgenda/star-eater-retro/actions/runs/49971041142) failed on head `8ebd21760c042d8c3f323d5758ccc20d0cc41489`. ESLint rejected `void value` in the mocked canvas `fillStyle` setter with `@typescript-eslint/no-meaningless-void-operator`; browser validation did not run.
- Removed the custom setter entirely and replaced it with a normal writable `fillStyle: ''` property on the test double. The production renderer and shared helper are untouched.
- Correction commit: `091a48c74334897b3d8bcac56c29bc43e04a6819`. Re-run both push and PR workflows on the latest branch head; keep PR #68 draft and unmerged until both pass.

### 2026-12-17 — PR #68 fourth CI attempt: unused export

- Both push [#49971794571](https://github.com/lemgenda/star-eater-retro/actions/runs/49971794571) and PR [#49971802520](https://github.com/lemgenda/star-eater-retro/actions/runs/49971802520) passed type-check and ESLint but failed `lint:unused`: `weaponGlow` was exported from `js/modules/render/ship-module-painter.ts` but used only within that module. Browser validation did not run.
- Changed `weaponGlow` to a module-private helper. Its implementation and all rendering call sites remain unchanged; this removes an unnecessary public API export.
- Correction commit: `3a9b3fea453b3e4e0ec0281fea9f4b3646cf7fcb`. Revalidate both push and PR workflows on the new head; PR #68 remains draft and unmerged.

### 2026-12-17 — PR #68 fifth CI attempt: floating-point assertion

- Both push [#49972068337](https://github.com/lemgenda/star-eater-retro/actions/runs/49972068337) and PR [#49972074307](https://github.com/lemgenda/star-eater-retro/actions/runs/49972074307) failed in the same unit assertion. Type-check and ESLint passed; 995/996 unit tests passed. The tracer endpoint calculation produced `18.799999999999997` while the test required exact equality with `18.8`. Browser validation did not run. The handover-doc push [#49972078301](https://github.com/lemgenda/star-eater-retro/actions/runs/49972078301) also failed on that same branch code.
- Changed the test to use `toBeCloseTo` for the floating-point endpoint and retained exact equality for the integer destination. No production rendering arithmetic or behavior changed.
- Test correction commit: `01cb5adfc58c6b432cce757465efdf512a5e6986`. Revalidate both push and PR workflows on the latest head; PR #68 remains draft and unmerged.

### 2026-12-17 — PR #68 sixth CI attempt: strict TypeScript indexing

- CI run [#49972652277](https://github.com/lemgenda/star-eater-retro/actions/runs/49972652277) failed during TypeScript checking before lint, unit tests, or browser validation. The new float-tolerant assertions indexed points[0] directly; strict indexed-access checking correctly flagged both coordinates as possibly undefined (TS2532).
- Updated those assertions to convert optional coordinates with Number(...) before toBeCloseTo. Missing coordinates still become NaN and fail the matcher, while valid floating-point coordinates are compared with tolerance.
- Correction commit: 91670b38e0bfcfefb1567ad185e25aa132de0f5a. Re-run both push and PR validation on the latest head. PR #68 remains draft and unmerged.

### 2026-12-17 — PR #68 merged; player projectile and beam parity closed

- PR #68 ([Align player projectile and beam effects between game and sandbox](https://github.com/lemgenda/star-eater-retro/pull/68)) merged to `main` at merge commit `dbcfc4191048756b6f98d88b1d88cd1f85f007d0`; exact validated PR head `85339cf312c9ea6f01fb7cbc0c624149ef3a7ad5`.
- User confirmed both push and pull-request validation passed, including browser validation, before merging.
- Production and sandbox now share the same player projectile tracer and beam-segment painters. Retro sizing/tint and Modern/Futuristic multi-pass treatment are aligned. Weapon simulation, damage, firing cadence, range, collision, and energy behavior were not changed.
- The PR #68 handover formatting correction also removed six Markdown MD012 violations before the successful validation.

### Next audit task — Futuristic CSS shield fallback parity

- New branch: `audit/futuristic-css-shield-fallback-parity`, based on merged PR #68 merge commit `dbcfc4191048756b6f98d88b1d88cd1f85f007d0`.
- Source comparison confirmed production's Futuristic CSS fallback uses the shared `shield()` painter with radius `world.config.rules.powerups.shield.radius = 36`. Futuristic presentation sets the shield layer tint to `null`, so the painter uses `SHIELD_RIM = #eaffe0`; it applies opacity from current shield integrity and stroke thickness `1 + HP × 3 + (variation − 1) × 0.35`, with no Futuristic shadow blur.
- The sandbox CSS fallback instead used a decal-coloured ring, a 76px plus upgrade-dependent diameter, and an additional CSS box-shadow. These are presentation-only differences; the shield damage/HP simulation remains unchanged.
- Aligning the sandbox fallback with the production radius, rim tint, HP/upgrade thickness, opacity, and no-shadow treatment. A browser assertion will exercise the explicit CSS fallback source and inspect its computed DOM styles.
- Next: validate the CSS fallback in browser across the supported Futuristic presets, then continue the remaining runtime parity audit. Keep this PR focused on presentation and do not alter shield capacity, damage absorption, regeneration, or combat rules.

### 2026-12-17 — PR #69 merged; Futuristic CSS shield fallback parity closed

- PR #69 ([Align Futuristic CSS shield fallback with production](https://github.com/lemgenda/star-eater-retro/pull/69)) merged to `main` at merge commit `871b1e2cda03572f0831022783de9b395eaa1253`.
- Exact validated PR head: `24f839080fda11f260b8a12a9c6e5a2d0403ee25`. Push workflow [#49978732780](https://github.com/lemgenda/star-eater-retro/actions/runs/49978732780) and pull-request workflow [#49978735471](https://github.com/lemgenda/star-eater-retro/actions/runs/49978735471) both completed successfully, including browser validation.
- Sandbox Futuristic CSS fallback now matches production radius, rim tint, HP/upgrade thickness, integrity opacity, and no-shadow treatment. The browser gate validates border-box sizing and tolerates Chromium's subpixel border quantization while checking the specified thickness. Shield simulation and damage semantics were not changed.
- This closes the cross-style effect parity sequence for player Ion Pulse (PR #67), projectile/beam effects (PR #68), and Futuristic CSS shield fallback (PR #69).

### 2026-12-17 — PR #70 merged; Modern SVG loading lifecycle audit closed

- PR #70 ([Verify Modern SVG hull runtime loading and fallback](https://github.com/lemgenda/star-eater-retro/pull/70)) merged to `main` at merge commit `0be5b1b04a7d03604cd41daa8ccace2b65a462b0`.
- Exact validated PR head: `6a693259b522d1c7fa5355b403befeaeabbd69de`. Push workflow [#49981163997](https://github.com/lemgenda/star-eater-retro/actions/runs/49981163997) and pull-request workflow [#49981169306](https://github.com/lemgenda/star-eater-retro/actions/runs/49981169306) both completed successfully.
- Added deterministic DOM coverage that holds the production recolourable SVG image in a loading state, verifies the legacy hull fallback is used while loading, then marks the same cached image complete and verifies the next draw uses the SVG without creating another image.
- This closes the loading-state/cache-reuse transition covered by the test. It does **not** by itself prove browser visual equivalence across all hull ranks, decal-off mode, or rapid appearance changes; those remain open.
- No appearance persistence, hull geometry, colour selection, progression, or gameplay behavior changed.

### 2026-12-17 — PR #71 merged; Modern SVG rank/decal unit audit closed

- PR #71 ([Verify Modern SVG hull ranks and decal-off rendering](https://github.com/lemgenda/star-eater-retro/pull/71)) merged to `main` at merge commit `b2d8aa81ce9277a1e29486aad8afcecebe2de752`.
- Exact validated PR head: `63892c422b19187ee06b4c8ceb4915a4faec25b9`. Push workflow [#49983365239](https://github.com/lemgenda/star-eater-retro/actions/runs/49983365239) and pull-request workflow [#49983371104](https://github.com/lemgenda/star-eater-retro/actions/runs/49983371104) both completed successfully.
- Added unit coverage for all ten distinct hull ranks and for decal-off output after a decal-enabled SVG build. No production rendering or gameplay code changed.
- This closes the SVG string/rank/decal unit-test scope; it does not establish actual browser visual parity across all rank and colour transitions.

### 2026-12-17 — PR #72 merged; Modern SVG browser visual audit closed

- PR #72 ([Verify Modern SVG hull rendering in browser](https://github.com/lemgenda/star-eater-retro/pull/72)) merged to `main` at merge commit `67a9021a53adbbe1d8a07a65e7986437b01afa67`.
- Exact validated PR head: `56b49f8f65040d5565ccc2a77472e566ab70952e`. Push workflow [#49986864947](https://github.com/lemgenda/star-eater-retro/actions/runs/49986864947) and pull-request workflow [#49986870724](https://github.com/lemgenda/star-eater-retro/actions/runs/49986870724) both completed successfully.
- Playwright inspects the live Modern sandbox SVG at hull ranks 1 and 10, independent hull/decal colours, decal-off removal of the prior decal colour, and re-enable with a new colour. The test explicitly enables decals before editing the decal colour because the persisted Futuristic default disables decals.
- The browser test is sandbox DOM/SVG evidence. It does not claim exhaustive browser screenshots for all ten ranks or pixel-level production canvas parity. PR #71 covers all ten hull ranks at the SVG-builder unit-test level; PR #70 covers production image loading/cache reuse.
- No production renderer, SVG geometry, appearance persistence, progression, or gameplay behavior changed.

### Next focused audit — Futuristic asset alias and deployed-layout resolution

- New branch: `audit/futuristic-asset-alias-resolution`, based on PR #72 merge commit `67a9021a53adbbe1d8a07a65e7986437b01afa67`.
- Audit the nine selectable Futuristic IDs against the canonical design map: `comet`, `hunter`, `shadow`, `striker`, `thunder`, plus aliases `white → hunter`, `black → shadow`, `blue → comet`, and `cherry → striker`.
- Verify both sandbox and production resolve every alias to the intended canonical sheet asset; verify all five canonical top-down assets exist and load under the actual deployed/static asset paths.
- Add focused automated coverage for mapping and asset URL resolution, then browser checks for all nine IDs with failed image requests and renderer-related console errors treated as failures.
- Keep this audit limited to asset identity, path resolution, and loading. Do not change component progression, mount geometry, visual formulas, appearance persistence, or gameplay unless a demonstrated defect requires a separately scoped follow-up.
- Validate both push and pull-request workflows on the exact final head, including browser validation. Do not mark the PR ready or merge without explicit user authorization.

### 2026-12-17 — PR #73 merged; Futuristic alias and asset-resolution audit closed

- PR #73 ([Verify Futuristic legacy aliases and asset resolution](https://github.com/lemgenda/star-eater-retro/pull/73)) merged to `main` at merge commit `6a0b0ae684e8ffed26a882e11cb3e550c75801b1`.
- Exact validated PR head: `3e26d2555fad7383a86e63185fe77d5f4b4e8088`. Push workflow [#50000782970](https://github.com/lemgenda/star-eater-retro/actions/runs/50000782970) and pull-request workflow [#50000793654](https://github.com/lemgenda/star-eater-retro/actions/runs/50000793654) both passed on that exact head, including browser validation.
- The production sheet-loader DOM test confirms each legacy ID resolves to the same canonical asset URL as its canonical design. Playwright verifies all nine IDs, the four expected alias-to-canonical selections through the actual sandbox importer, and all five canonical top-down assets at their static paths.
- The alias-import test uses empty assignments only while testing ID normalization, then restores the original persisted workbench configuration and reloads before real sheet-rendering assertions. No production renderer, artwork, progression, mount geometry, or gameplay behavior changed.
- Next focused audit after PR #74: saved player appearance compatibility and legacy Futuristic design IDs through the profile persistence/load path. Inspect the actual profile schema, API serialization, defaults, and migration behavior before changing code; add regression tests for existing canonical IDs, legacy aliases, missing/unknown IDs, and round-trip persistence. Keep the scope on compatibility; do not alter gameplay or visual rendering formulas.

### 2026-12-17 — Saved player appearance compatibility: reconciliation

- PR #76's original branch was 11 commits behind current `main`, had a divergent base, and carried the account-export SELECT change already merged in PR #75. Its push and pull-request workflows both failed during TypeScript checking because narrowing the shared profile response to canonical IDs left DOM/unit fixtures using legacy aliases.
- Reapplied the intended profile-compatibility scope onto current `main` as `audit/saved-player-appearance-compatibility-v2`; the account-export implementation is not repeated because PR #75 already owns it.
- The API response now emits only canonical Futuristic IDs. PATCH input continues accepting the four legacy aliases for compatibility. Both existing database rows and newly saved profile values resolve aliases to canonical IDs; unknown/retired values read as null.
- Regression coverage checks canonical DB writes, response values, fresh sign-in persistence, legacy-row normalization, unknown retired IDs, and canonical design values in the ship-colour picker fixtures.
- First exact-head CI run failed lint in `shared/ship-designs.ts`: the resolver used `?? null` after a key cast that made TypeScript consider the lookup non-nullable. Replaced that expression with an explicit own-property guard so arbitrary stored IDs safely return null without a redundant nullish fallback. Re-run both workflows on the new exact head. Keep PR #76 separate from the replacement; it was closed unmerged after PR #78 passed and merged.

### 2026-12-17 — PR #78 CI follow-up: alias-map export cleanup

- Exact head `b9265dbd366989dd192875095abc1e9f050c890e` passed TypeScript and ESLint but both required workflows failed at `npm run lint:unused` (Knip): `FUTURISTIC_SHIP_DESIGN_ALIASES` was reported as an unused export in `shared/ship-designs.ts`.
- The alias map is an implementation detail consumed only by `canonicalFuturisticShipDesign`; changed it from an exported constant to a module-private constant. The canonicalization helper and accepted legacy IDs remain unchanged.
- Fix committed on the PR branch as `285b58f54aa375187110d990c873db85d51cbcb6`. At that historical point, validation was still pending. This state was superseded by the successful final validation and merge recorded below; PR #76 was subsequently closed unmerged.

### 2026-12-17 — PR #78 CI follow-up: canonical picker option values

- Exact head `d2a1654d1c9e0e7bc138380ec4966ef26f95782a` passed type-check, ESLint, and unused-export validation, then failed two DOM assertions in `tests/dom/ship-colour-picker.test.ts`; 1,002/1,004 tests passed.
- Root cause: `index.html` still declared the Futuristic profile selector with legacy option values `white`, `black`, `blue`, and `cherry`. The updated profile API and picker now use canonical values, so assigning `comet` or `shadow` to that select correctly produced an empty value because no matching option existed.
- Updated the selector to expose all five canonical IDs (`comet`, `hunter`, `shadow`, `striker`, `thunder`) and replaced the four legacy translation keys with canonical English/Croatian keys. Legacy aliases remain accepted at the API boundary and are normalized before the profile reaches the picker.
- This fixes the actual UI contract mismatch rather than changing test expectations. Re-run both push and pull-request workflows on the latest branch head; PR #78 remains draft and browser validation is still required.

### 2026-12-17 — PR #78 merged; saved player appearance compatibility closed

- PR #78 ([Normalize legacy Futuristic IDs in saved player profiles](https://github.com/lemgenda/star-eater-retro/pull/78)) merged to `main` at merge commit `369561777cbea87b7b6eddeeb12e1e6c6a0521f0`.
- Exact validated PR head: `93ac34724424c6a811620fba37ec9fd8fb0ce0cc`. Push CI [#50024967098](https://github.com/lemgenda/star-eater-retro/actions/runs/50024967098) and pull-request CI [#50024975348](https://github.com/lemgenda/star-eater-retro/actions/runs/50024975348) both passed on that exact head, including browser validation.
- Canonical Futuristic design IDs are now used by the profile selector, English/Croatian labels, profile API responses, and persisted profile writes. Legacy aliases remain accepted at the API boundary and are normalized when reading existing rows. Unknown/retired values safely resolve to null.
- The final CI regression exposed the stale legacy option values in `index.html`; the selector and both locale dictionaries were corrected to the five canonical IDs. The handover Markdown duplicate-blank-line lint defect was also corrected before final validation.
- PR #76 was closed unmerged because it is the stale, divergent predecessor and its intended work is superseded by PR #78. No code from #76 was merged independently.
- Next: resume the P1 cross-style runtime parity audit. First inspect the shared presentation contract and production/sandbox adapters, then add a focused regression/browser test for any demonstrated mismatch. Keep presentation-only changes separate from gameplay simulation and preserve explicit evidence boundaries.

### 2026-12-17 — PR #80 merged; WebP player sheets and seasonal Santa integration closed

- PR #80 ([Migrate player ship sheets to WebP and add seasonal Santa](https://github.com/lemgenda/star-eater-retro/pull/80)) merged to `main` at merge commit `54e43ce3afa7e4388714f068678eab8259b3b628`.
- Exact validated PR head: `26643f0337725e36cdaa5b2d9f69431d9d5e0df1`. Push CI [#50068088247](https://github.com/lemgenda/star-eater-retro/actions/runs/50068088247) and pull-request CI [#50068104394](https://github.com/lemgenda/star-eater-retro/actions/runs/50068104394) both passed on that exact head, including browser validation.
- Production Futuristic sheet loading now resolves the organized player and seasonal WebP assets. Santa uses the six-row/ten-column Futuristic sheet and Modern SVG artwork, and is selectable during the inclusive December 15–January 15 window in the `Europe/Zagreb` calendar.
- Boss/enemy asset organization and general VFX configuration remain deferred; PR #80 intentionally covered player sheets and Santa only.
- Browser validation initially exposed two stale five-file mapper assertions after the Santa sheet raised the expected count to six. The mapper now renders discovered rows before expensive pixel analysis, and both initial-load and Retro-reload assertions expect all six player sheets.

### 2026-12-17 — P1 audit finding: Futuristic sheet draw order diverges from shared presentation contract

- The shared `SHIP_LAYER_IDS` contract defines back-to-front order as engine glow, engine, beam weapon, hull, projectile weapon, Ion Core, decal, shield.
- Retro and Modern production rendering iterate that shared layer list. The sandbox's Retro/Modern paths also draw engine glow, engine, and beam modules before the hull, then projectile modules and Ion Core after it.
- Futuristic production and sandbox instead drew sheet rows in this order: engine (row 2), hull (row 0), projectile weapon (row 3), beam weapon (row 4), Ion Core (row 5), shield (row 1). The beam weapon was therefore composited in front of the hull and projectile weapon, contradicting the shared contract and the stated back-to-front ordering.
- This is a presentation-only parity defect. The focused correction is to centralize the Futuristic sheet-backed order as engine → beam weapon → hull → projectile weapon → Ion Core → shield, while retaining the existing row mapping, per-component variation, mount offsets, orientation, shield opacity/source, and seasonal asset behavior.
- Exhaust glow and decal have no dedicated rows in the six-row Futuristic sheet; they remain handled by their existing style-specific effects/presentation paths.
- Working branch: `audit/futuristic-sheet-layer-order-parity`, based on PR #80 merge commit `54e43ce3afa7e4388714f068678eab8259b3b628`.
- Validation must cover the shared order mapping, production sheet painter, sandbox renderer, and browser behavior. Keep the change limited to draw order; do not alter gameplay simulation, weapon firing, progression, mount coordinates, or sheet artwork.

### 2026-12-17 — PR #81 merged; Futuristic sheet layer-order parity closed

- PR #81 ([Align Futuristic ship-sheet layer order with shared renderer](https://github.com/lemgenda/star-eater-retro/pull/81)) merged to `main` at merge commit `9fd420e129f0012321fba886696103dae26edea0`.
- Exact validated PR head: `4f4020a8c616b78d29d2fbed84a3958714d6618b`. Push CI [#50075137510](https://github.com/lemgenda/star-eater-retro/actions/runs/50075137510) and pull-request CI [#50075145379](https://github.com/lemgenda/star-eater-retro/actions/runs/50075145379) both passed on that exact head, including browser validation.
- Production Futuristic sheet painting and the sandbox now iterate the shared back-to-front order: engine, beam weapon, hull, projectile weapon, Ion Core, shield. The sheet row mapping and component-specific variation, mounts, orientation, shield source/opacity, and gameplay behavior remain unchanged.
- This closes the verified Futuristic sheet compositing mismatch. It does not claim exhaustive pixel-level production/sandbox parity or close the remaining Retro/Modern/Futuristic tint, visibility, variation, animation, and visual-runtime checks.

### 2026-12-17 — P1 follow-up: independent hull and shield orientation round-trip

- Based on merged PR #81 main commit `9fd420e129f0012321fba886696103dae26edea0`, branch `audit/sandbox-shield-orientation-roundtrip` isolates a confirmed sandbox import/export data-loss defect.
- Production appearance schema stores Futuristic hull orientation in `futuristic.orientations[design]` and shield orientation separately in `futuristic.shields[design].orientation`. The sandbox previously had only one `assetMapperSettings[design].orientation` value, exported that value into both fields, and rendered shield rotation from the static production defaults instead of imported settings.
- Shadow is a concrete regression case: its hull faces `down` while its shield faces `up`. A sandbox export therefore changed the shield orientation to `down`, and importing a production config could not preserve the independent shield orientation.
- The focused correction adds a separate Shield Orientation control and `shieldOrientation` workbench setting, carries it through local save/restore and production appearance import/export, and uses it when rendering the Futuristic shield sheet row. Hull orientation remains independent.
- Added `tests/dom/sandbox-shield-orientation.test.ts` to guard Shadow's divergent values and the editor's restore, import, export, and render wiring, including backward-compatible defaults for older workbench configs. This is source-contract regression coverage; browser verification is still required. The complete production-schema/workbench round-trip audit remains open beyond this specific defect.

### 2026-12-17 — PR #82 merged; independent Futuristic shield orientation round-trip closed

- PR #82 ([Preserve independent Futuristic shield orientation in sandbox](https://github.com/lemgenda/star-eater-retro/pull/82)) merged to `main` at merge commit `ee35618765a5afb7d9c6f2bcb0d7f0a713d41b01`.
- Exact validated PR head: `90eef5a990a24205381da7eac1899d2a5b2e434b`. Push CI [#50080640259](https://github.com/lemgenda/star-eater-retro/actions/runs/50080640259) and pull-request CI [#50080650371](https://github.com/lemgenda/star-eater-retro/actions/runs/50080650371) both passed on that exact head, including browser validation.
- The sandbox now stores hull orientation and shield orientation independently, preserves both through workbench save/restore and production appearance import/export, and renders the Futuristic shield using the imported per-design shield orientation. Older workbench configs without the new field fall back to the production default for that design.
- Regression coverage verifies Shadow's downward hull / upward shield distinction and the editor's import/export/render wiring. This closes the confirmed shield-orientation data-loss defect only; the complete production-schema/workbench round-trip audit remains open for all other fields and assignments.
- Merge-triggered deployment workflows on main commit `ee35618765a5afb7d9c6f2bcb0d7f0a713d41b01` were still in progress at the time this entry was written; do not treat deployment as complete until both report success.

### 2026-12-17 — PR #83 merged; handover synchronized

- PR #83 ([docs(ship-architecture): record PR #82 merge](https://github.com/lemgenda/star-eater-retro/pull/83)) merged to `main` at merge commit `a152732ea39030b92d79ec7e5f466a9a470187fe`.
- Exact validated PR head: `2ff4a15a2ba43b7aba12b3d66d3eccefaf58dc89`. Push CI [#50089491979](https://github.com/lemgenda/star-eater-retro/actions/runs/50089491979) and pull-request CI [#50089507992](https://github.com/lemgenda/star-eater-retro/actions/runs/50089507992) both passed on that exact head.
- PR #83 is documentation-only. The main branch now points to merge commit `a152732ea39030b92d79ec7e5f466a9a470187fe`.

### 2026-12-17 — P1 audit finding: asymmetric mount geometry is not preserved by sandbox import/export

- Production appearance validation in `shared/ship-appearance.ts` allows one or two independently positioned points for `noseBlasters`, `innerWingBlasters`, and `wingTipLasers`. The two points are not constrained to be mirrored.
- The sandbox mount editor stores one X/Y pair per paired module. `mountSettingsFromTable()` reads only element zero and reduces Y to its absolute value; `buildMountTable()` then reconstructs a mirrored pair. The production appearance importer therefore discards the second point and any asymmetry or original point ordering. The production appearance exporter serializes the reconstructed symmetric table, not the imported geometry.
- This is a confirmed round-trip data-loss path even though checked-in defaults are symmetric. A regression must use valid asymmetric production input and verify exact preservation through import, workbench save/restore, and export. Do not change production defaults or weaken the schema/tests.
- The editor's existing sliders remain symmetric controls. The corrective implementation should retain the complete imported mount tables as authoritative data; editing a particular slider may update only its corresponding module using the existing symmetric control semantics. Unedited modules and their independent point coordinates/order must remain untouched.
- Scope excludes mount gameplay/rendering behavior, mount coordinate conventions, production schema relaxation, and visual redesign. Browser validation must verify import, save/restore, targeted slider edits, and export.
- Current `main` after PR #83: `a152732ea39030b92d79ec7e5f466a9a470187fe`.

### 2026-12-17 — PR #84 merged; asymmetric mount geometry round-trip defect closed

- PR #84 ([Preserve asymmetric mount geometry in sandbox round-trips](https://github.com/lemgenda/star-eater-retro/pull/84)) merged to `main` at merge commit `51d35d8b0b92004ed63104281c57bbec65edaaef`.
- Exact validated PR head: `d439466dc89bf1aaf5d60a79fba90c4ead874fe`. Push CI [#50095804421](https://github.com/lemgenda/star-eater-retro/actions/runs/50095804421) and pull-request CI [#50095809799](https://github.com/lemgenda/star-eater-retro/actions/runs/50095809799) both passed on that exact head.
- The sandbox now retains complete per-style production mount tables as authoritative data through production appearance import, local workbench save/restore, and production appearance export. Editing a mount control updates only its associated module with the existing symmetric-slider semantics; untouched module coordinates and point ordering remain intact. Reset restores the production defaults.
- The new regression test covers asymmetric fixture data and source wiring, but it does not execute the browser import/save/restore/edit/export flow. Do not claim browser verification from this test. Browser validation remains required for asymmetric import, workbench persistence, targeted slider edits, and exported JSON.
- This closes the confirmed mount-geometry data-loss defect only. The broader production-schema/workbench round-trip audit remains open for all other fields and asset assignments.
- Current `main`: `51d35d8b0b92004ed63104281c57bbec65edaaef`.
- Next: complete the downloadable workbench-config JSON round-trip audit. `buildPresetConfig()` exports both slider-oriented `mounts` and authoritative full `mountTables`; the workbench importer previously consumed only `imported.mounts`. PR #86 is testing a correction that restores complete tables when present, retains the legacy slider-only import path, and adds a browser regression with asymmetric fixtures. Do not treat the defect as closed until the browser test and both CI workflows pass on the same final PR head. Cross-style runtime parity remains a later P1 task.

### 2026-12-17 — PR #85 merged; asymmetric mount round-trip verified in browser

- PR #85 ([Verify asymmetric sandbox mount round-trips in browser](https://github.com/lemgenda/star-eater-retro/pull/85)) merged to `main` at merge commit `52f99c49317d0a961bb9161e456b900592dbae7f`.
- Exact validated PR head: `e6cb427b3f38482c42b26809d127ff85d52fb18d`. Push CI [#50109753321](https://github.com/lemgenda/star-eater-retro/actions/runs/50109753321) and pull-request CI [#50109759608](https://github.com/lemgenda/star-eater-retro/actions/runs/50109759608) both completed successfully on that exact head.
- The browser gate now exercises the real sandbox production-appearance import/export path with valid asymmetric coordinates in Futuristic `noseBlasters`, `innerWingBlasters`, and `wingTipLasers`. It asserts exact coordinate and point-order preservation after import/export, checks the complete tables in localStorage, reloads the browser and verifies restoration, then edits the Futuristic nose-blaster X slider and verifies that only that module changes according to the existing symmetric-slider behavior. Other Futuristic modules and the Retro/Modern tables must remain unchanged. The test restores the baseline appearance before subsequent sandbox assertions.
- The browser test captures the actual JSON Blob created by the production-appearance export handler rather than relying on Chromium's synthetic-anchor download event. The export control's accordion is opened before use. The CSS-shield browser assertions were also corrected to match the measured runtime stroke width (7.15 CSS px) and Chromium's subpixel border quantization; this changes validation expectations, not production shield behavior.
- PR #85 also defers Blob URL revocation for the sandbox's three export actions, avoiding immediate revocation after synthetic anchor clicks.
- This closes the browser-verification gap for the asymmetric mount geometry preservation implemented in PR #84. It does not establish that the separate downloadable workbench-config JSON import/export path preserves asymmetric `mountTables`; that path remains the next audit target.
- Merge-triggered deployment workflows for main commit `52f99c49317d0a961bb9161e456b900592dbae7f` both completed successfully: GitHub Pages deployment [#50111247503](https://github.com/lemgenda/star-eater-retro/actions/runs/50111247503) and cPanel build [#50111247445](https://github.com/lemgenda/star-eater-retro/actions/runs/50111247445).
- Current `main` at merge: `52f99c49317d0a961bb9161e456b900592dbae7f`. The handover synchronization commit follows this merge on `main`.

### 2026-12-17 — PR #86 merged; downloadable workbench mount-table round-trip verified

- PR #86 ([Preserve asymmetric mounts in workbench config round-trips](https://github.com/lemgenda/star-eater-retro/pull/86)) merged to `main` at merge commit `849acaad123e084072e4b9ab47bc823e9c6d2d31`.
- Exact validated PR head: `d9e5dbb646d0cbd7266f969adae00af1b03b334c`. Push CI [#50116508569](https://github.com/lemgenda/star-eater-retro/actions/runs/50116508569) and pull-request CI [#50116521309](https://github.com/lemgenda/star-eater-retro/actions/runs/50116521309) both passed on that exact head.
- The importer treats complete per-style `mountTables` as authoritative when all three style tables are present and derives slider settings from those tables. Older workbench configs without `mountTables` retain the legacy slider-only import path.
- Browser regression exports a workbench JSON file with asymmetric Futuristic mount data, verifies full tables and point ordering, resets the sandbox to the baseline production appearance, imports the workbench file, and verifies exact restoration through production-appearance export. This covers the downloadable workbench-config path in addition to the production appearance and localStorage browser round-trips verified by PR #85.
- The conflict with the newer `main` handover commit was resolved by reconciling the document and merging `main` into the PR branch. The resulting branch was 9 commits ahead and 0 behind before merge.
- Merge-triggered deployments for main commit `849acaad123e084072e4b9ab47bc823e9c6d2d31` both completed successfully: cPanel build [#50117870741](https://github.com/lemgenda/star-eater-retro/actions/runs/50117870741) and GitHub Pages deployment [#50117871672](https://github.com/lemgenda/star-eater-retro/actions/runs/50117871672).
- Current `main`: `849acaad123e084072e4b9ab47bc823e9c6d2d31`.
- Next audit: cross-style runtime parity (P1). PR #87 closed the measured shield-geometry discrepancy: the sandbox now scales the production-configured shield radius to its larger preview hull, while shield progression affects stroke weight. Continue with hull geometry and progression across Retro, Modern, and all five Futuristic designs, then compare mounts, orientation, asset assignments, visibility, tint, and animation. Preserve intentional style-specific differences.

### 2026-12-17 — PR #87 merged; sandbox shield geometry aligned

- PR #87 ([Align sandbox shield geometry with production across styles](https://github.com/lemgenda/star-eater-retro/pull/87)) merged to `main` at `01d4d61c70c555a01fadd97af97317355454aa68`.
- Exact validated PR head: `1138d45a4960b3f93cc098cb4ac7b90c9f253e1d`. Push CI [#50118579113](https://github.com/lemgenda/star-eater-retro/actions/runs/50118579113) and pull-request CI [#50118621844](https://github.com/lemgenda/star-eater-retro/actions/runs/50118621844) both passed on that exact head. An earlier red push run [#50118549340](https://github.com/lemgenda/star-eater-retro/actions/runs/50118549340) belonged to a superseded commit whose browser assertion still expected the unscaled radius; the corrected head asserts the measured preview-scaled centreline radius.
- Retro/Modern sandbox shields now derive radius from `game.json` and scale it by the sandbox preview hull-size ratio. Shield progression remains on stroke thickness, matching production. The Futuristic CSS fallback uses the same normalized radius; sprite-backed shield rendering and per-design shield settings are unchanged.
- Merge-triggered cPanel build [#50120324384](https://github.com/lemgenda/star-eater-retro/actions/runs/50120324384) and GitHub Pages deployment [#50120324092](https://github.com/lemgenda/star-eater-retro/actions/runs/50120324092) both completed successfully on merge commit `01d4d61c70c555a01fadd97af97317355454aa68`.
- Current `main`: `01d4d61c70c555a01fadd97af97317355454aa68`.
- Confirmed next parity finding: production Retro hull rendering uses the normalized, progression-aware `PlayerPainter.#retroHull()` implementation, while the sandbox uses a separate fixed-coordinate pixel silhouette. These are different geometries and scale rules. The focused correction is to extract the production geometry into a shared Retro hull painter used by both production and sandbox, retaining hull tint, structural-integrity variation, bank scaling, and the sprite-free Retro requirement. Browser validation should compare the shared renderer at production and sandbox preview sizes and verify progression endpoints.

### 2026-12-17 — PR #88 merged; production and sandbox share the Retro hull painter

- PR #88 ([Share Retro hull painter between game and sandbox](https://github.com/lemgenda/star-eater-retro/pull/88)) merged to `main` at merge commit `4a843d9f2e740e386eb55515b0edbc0da5aeb1a0`.
- Exact validated PR head: `5162b1e5059f61c34289312ce8dfad81c03cf50f`. Push CI [#50125352848](https://github.com/lemgenda/star-eater-retro/actions/runs/50125352848) and pull-request CI [#50125362038](https://github.com/lemgenda/star-eater-retro/actions/runs/50125362038) both passed on that exact head, including the repository's full validation workflow.
- The production Retro painter and sandbox now call the same exported `retroHull()` implementation. It retains normalized ship-space geometry, pixel-grid quantization, hull tint, structural-integrity variation, and sandbox bank scaling. Retro Star Power afterimages also reuse the shared painter. Retro remains sprite-free.
- Regression coverage compares the same normalized geometry at production and enlarged sandbox preview sizes and checks the base and maximum progression block counts. This verifies shared painter geometry and scaling; it is not a substitute for exhaustive in-game visual review.
- Current `main`: `4a843d9f2e740e386eb55515b0edbc0da5aeb1a0`.
- Merge-triggered cPanel build [#50126429984](https://github.com/lemgenda/star-eater-retro/actions/runs/50126429984) and GitHub Pages deployment [#50126431222](https://github.com/lemgenda/star-eater-retro/actions/runs/50126431222) both completed successfully on the merge commit.
- Next: continue P1 cross-style runtime parity. Inspect Modern hull geometry/progression in production and sandbox first, then each canonical Futuristic design (`comet`, `hunter`, `shadow`, `striker`, `thunder`). Compare component variation, tint, visibility, mounts, orientation, asset assignment, and animation without flattening component-specific progression or altering intentional style differences.

### 2026-12-17 — P1 audit finding: seasonal Santa artwork is missing from the sandbox Modern hull

- Production `PlayerPainter.#hull()` has a seasonal Modern-style special case: when the selected design is `santa` and `isSantaShipAvailable()` is true, it draws the dedicated `sandbox/assets/xmas/santa..svg` artwork instead of the generic Modern hull SVG.
- The sandbox's Modern 2D branch previously always called `buildModernShipSvg()`, ignoring the selected `chassisPreset` and the seasonal availability window. Selecting Santa in Futuristic and switching to Modern therefore showed a generic Modern hull in the sandbox while the game showed the Santa artwork.
- This is a confirmed production/sandbox visual mismatch, separate from Futuristic Santa sheet loading and the seasonal availability helper. The focused correction imports the same Santa asset and `isSantaShipAvailable()` helper into the sandbox Modern branch, rendering the dedicated artwork only when Santa is available and retaining the generic Modern SVG fallback otherwise.
- Browser validation freezes the sandbox test clock to December 17 in the `Europe/Zagreb` seasonal window and asserts that selecting Santa in Modern renders the Santa asset, not the generic SVG. The existing seasonal unit test continues to cover the inclusive December 15–January 15 boundary.
- Working branch: `audit/modern-santa-hull-parity`, based on main `576780475883fb49f6844695bb3b9e45b3b33083`.
- Scope is presentation-only: no ship-selection rules, seasonal dates, saved appearance schema, gameplay, Futuristic sheet assets, or Modern hull geometry changes.

### 2026-12-17 — PR #89 merged; seasonal Santa Modern-hull parity restored

- PR #89 ([Align seasonal Santa hull rendering in Modern sandbox](https://github.com/lemgenda/star-eater-retro/pull/89)) merged to `main` at merge commit `fdefd0a20bbc86c16ad8953a2d638f07e7fbcd3a`.
- Exact validated PR head: `5c5e79ddf9c4afd894fa4dc708176f10ec751f20`. Push CI [#50128055871](https://github.com/lemgenda/star-eater-retro/actions/runs/50128055871) and pull-request CI [#50128066718](https://github.com/lemgenda/star-eater-retro/actions/runs/50128066718) both passed on that exact head.
- The sandbox Modern 2D branch now uses the same seasonal Santa artwork and availability helper as production. The browser gate freezes the date within the December 15–January 15 availability window and verifies that the Santa image is rendered instead of the generic Modern SVG.
- Merge-triggered cPanel build [#50129339462](https://github.com/lemgenda/star-eater-retro/actions/runs/50129339462) and GitHub Pages deployment [#50129339479](https://github.com/lemgenda/star-eater-retro/actions/runs/50129339479) both completed successfully on the merge commit.
- Current `main`: `fdefd0a20bbc86c16ad8953a2d638f07e7fbcd3a`.

### 2026-12-17 — P1 audit: production Futuristic renderer runtime verification

- The existing Playwright sandbox gate exercises all five standard Futuristic designs, verifies six distinct sheet rows and progression columns, tests per-design hull and shield orientation, shield opacity/compositing, mount offsets, and appearance/workbench import/export. However, those draw-call assertions instrument the sandbox canvas only; they do not execute `PlayerPainter`'s production Futuristic sheet composition.
- The production unit suite previously covered sheet loading and Modern/Retro hull behavior, but lacked a direct `PlayerPainter` runtime test that loads each canonical Futuristic sheet and inspects actual production draw calls.
- PR #90 adds that missing production-side runtime coverage for all six canonical presets (`comet`, `hunter`, `shadow`, `striker`, `thunder`, and seasonal `santa`). It checks all six component rows, configured sheet asset selection, hull orientation independently from shield orientation, shield sprite alpha/compositing/scale/offset, and the production CSS shield fallback.
- This test does not claim screenshot/pixel-diff equivalence or replace the existing sandbox browser gate. It closes the narrower gap of not having executed the production Futuristic renderer in a runtime test. Browser visual review and broader cross-style geometry/tint/animation parity remain open.

### 2026-12-17 — PR #90 merged; production Futuristic renderer runtime coverage added

- PR #90 ([Verify Futuristic production renderer at runtime](https://github.com/lemgenda/star-eater-retro/pull/90)) merged to `main` at merge commit `50c1866830c57d27f16b8d06880b6601937fc624`.
- Exact validated PR head: `0108edd08a4121e6b4104eb226cf7440550b3601`. Push CI [#50135526018](https://github.com/lemgenda/star-eater-retro/actions/runs/50135526018) and pull-request CI [#50135535379](https://github.com/lemgenda/star-eater-retro/actions/runs/50135535379) both passed on that exact head. The initial runs failed only on MD012 in this handover document; consecutive blank lines were normalized before the successful reruns.
- Added direct `PlayerPainter` runtime coverage for all six canonical presets (`comet`, `hunter`, `shadow`, `striker`, `thunder`, and seasonal `santa`). The test checks all six component rows, configured sheet asset selection, hull orientation independently from shield orientation, shield sprite alpha/compositing/scale/offset, and the production CSS shield fallback.
- This closes the missing production-renderer runtime path. It does not claim screenshot/pixel-diff equivalence or replace the sandbox browser gate; broader cross-style geometry, tint, visibility, and animation parity remain open.
- Merge-triggered cPanel build [#50137425486](https://github.com/lemgenda/star-eater-retro/actions/runs/50137425486) and GitHub Pages deployment [#50137425653](https://github.com/lemgenda/star-eater-retro/actions/runs/50137425653) both completed successfully on the merge commit.
- Current `main`: `50c1866830c57d27f16b8d06880b6601937fc624`.
- Next audit: continue P1 cross-style runtime parity, starting with Modern hull geometry and progression in production versus sandbox. Then compare each canonical Futuristic design for component variation, tint, visibility, mounts, orientation, asset assignment, and animation. Preserve intentional style-specific differences and keep source-contract assertions distinct from runtime/browser evidence.

### 2026-12-17 — P1 audit: Modern hull progression runtime parity

- The production Modern hull and sandbox preview both call `buildModernShipSvg()`, so their vector geometry and colour interpolation share one implementation. The browser gate already inspects live sandbox SVG output at Structural Integrity ranks 1 and 10, verifies independent hull/decal colours, and checks decal-off/re-enable updates.
- The production `PlayerPainter` test previously verified only asynchronous SVG image loading/fallback. It did not verify that production simulation Structural Integrity levels are mapped to the expected shared 1-to-10 SVG rank.
- PR #91 adds a production runtime regression that advances Structural Integrity through all ten Endless levels, captures the actual SVG data URL requested by `PlayerPainter`, and compares it with the shared builder at the corresponding rank and independent hull/decal colours. It supplements (rather than duplicates or replaces) the existing sandbox browser checks.
- This is verification-only; no hull geometry, colour rules, progression, or sandbox rendering behavior changes.

### 2026-12-17 — PR #91 merged; Modern hull progression runtime coverage

- PR #91 ([Verify Modern hull progression in production renderer](https://github.com/lemgenda/star-eater-retro/pull/91)) merged to `main` at merge commit `f8eebab2d8326c1e365dd6c5d7ca0fe7c820efd5`.
- Exact validated PR head: `a41c785489a1a799f184f1af0da317d394cca68d`. Push CI [#50138176714](https://github.com/lemgenda/star-eater-retro/actions/runs/50138176714) and pull-request CI [#50138207549](https://github.com/lemgenda/star-eater-retro/actions/runs/50138207549) both passed on that exact head.
- Merge-triggered cPanel build [#50139363425](https://github.com/lemgenda/star-eater-retro/actions/runs/50139363425) and GitHub Pages deployment [#50139363816](https://github.com/lemgenda/star-eater-retro/actions/runs/50139363816) both completed successfully on the merge commit.
- PR #91 adds production runtime verification of all ten Endless Structural Integrity levels reaching the expected Modern SVG variation rank and independent hull/decal colours. It changes no production or sandbox rendering behavior.
- Current `main`: `f8eebab2d8326c1e365dd6c5d7ca0fe7c820efd5`.

### 2026-12-17 — P1 audit: independent Futuristic progression columns in production

- PR #90's production Futuristic runtime test loads all six canonical sheets and checks that all six component rows are drawn, but its default Endless counters leave every row at variation column 1. The existing sandbox browser gate already exercises progression columns; production-side column selection was not yet asserted.
- The next regression assigns different valid Endless ranks to the six independent component tracks (engine 2, shield 5, hull 6, beam 4, projectile 8, ion core 3) and inspects the actual production `PlayerPainter` sheet draw calls. Each row must select its expected source-X column for every canonical design.
- The test also retains independent hull/shield orientation, shield geometry, configured asset selection, and all-row assertions. It is verification-only: no progression rules, sheet assets, rendering behavior, or sandbox controls change.
- Keep this production runtime evidence distinct from the sandbox Playwright gate; it verifies sheet-column selection and does not claim screenshot/pixel-diff equivalence.

### 2026-12-17 — PR #92 merged; independent Futuristic production progression columns verified

- PR #92 ([Verify Futuristic production progression columns](https://github.com/lemgenda/star-eater-retro/pull/92)) merged to `main` at merge commit `814dff19a276aad17319dcba67a3204d01872ce3`.
- Exact validated PR head: `549134a1068f9e95a673a6a77e5212bef7344812`. Push CI [#50140898503](https://github.com/lemgenda/star-eater-retro/actions/runs/50140898503) and pull-request CI [#50140912742](https://github.com/lemgenda/star-eater-retro/actions/runs/50140912742) both passed on that exact head.
- The production `PlayerPainter` runtime test assigns distinct Endless ranks to hull, shield, engine, projectile weapon, beam weapon, and ion core, then checks the actual sheet source-X columns for every canonical Futuristic design. This supplements the sandbox progression browser gate; it is not screenshot/pixel-diff evidence.
- Merge-triggered cPanel build [#50142571374](https://github.com/lemgenda/star-eater-retro/actions/runs/50142571374) and GitHub Pages deployment [#50142571520](https://github.com/lemgenda/star-eater-retro/actions/runs/50142571520) are being checked on the merge commit before this handover entry is finalized.
- Current `main`: `814dff19a276aad17319dcba67a3204d01872ce3`.

### 2026-12-17 — Next P1 audit: Futuristic sprite-shield integrity opacity

- The production Futuristic renderer sets the sprite shield's `globalAlpha` from the current Endless shield-pool fraction (`shield / shieldMax`, clamped to 0–1). Existing production runtime coverage only asserted alpha at full shield integrity (1.0), so it did not prove that damage to the shield pool is reflected in the rendered sprite opacity.
- PR #93 adds a focused runtime assertion at 37.5% shield integrity, while retaining the existing all-design checks for independent hull/shield orientation, sprite scale, and sheet-row selection. This is verification-only; no shield gameplay, alpha calculation, geometry, assets, or sandbox behavior changes.
- Keep this production runtime assertion distinct from the sandbox browser gate and from screenshot/pixel-diff review.

