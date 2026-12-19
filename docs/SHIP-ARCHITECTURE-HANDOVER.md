# Star Eater Retro — Ship Architecture Handover (SSOT)

<!-- markdownlint-disable MD013 MD032 MD060 MD034 -->

**Last audited:** 2026-12-19  
**Repository:** [lemgenda/star-eater-retro](https://github.com/lemgenda/star-eater-retro)  
**Production path:** `/merry-fucking-xmas/` on `www.lemgenda.hr`  
**Status authority:** This file is the single source of truth for the remaining ship-architecture audit. The ordered checklist in Section 4 controls task sequencing. Historical PR entries are evidence, not permission to skip ahead.

## 1. Current repository state

- **Current `main`:** `18a840bb5c8326a589b0bae5fc83bb01853e65a1` — merge commit for PR #167.
- **Latest merged implementation:** [PR #167](https://github.com/lemgenda/star-eater-retro/pull/167), `fix: complete boss Freeze runtime parity`.
- **PR #167 exact-head validation:** push CI [#50430494969](https://github.com/lemgenda/star-eater-retro/actions/runs/50430494969) and PR CI [#50430499364](https://github.com/lemgenda/star-eater-retro/actions/runs/50430499364) both passed on head `ba431ca21a0aebb0bd34b3b933af06b0aaffaec4`.
- **PR #167 merge:** `18a840bb5c8326a589b0bae5fc83bb01853e65a1`.
- **Merge-triggered deployment:** GitHub Pages [#50431177440](https://github.com/lemgenda/star-eater-retro/actions/runs/50431177440) and cPanel [#50431177458](https://github.com/lemgenda/star-eater-retro/actions/runs/50431177458) both completed successfully on that merge SHA.
- **Current audit phase:** P1-A — production/sandbox runtime and weapon parity. P1-A remains open. P1-B, P2, P3 and P4 are not the active workstream.
- **Immediate next task:** P1-A / Workstream A / item 1 — complete the cross-style audit of actual production and sandbox output for Retro, Modern and Futuristic. Do not start item 2 until item 1 is closed with evidence.
- **No open implementation PR is carried forward by this handover.** Start the next task from the current `main` SHA above and use a focused branch. Do not merge on the user's behalf.

### What PR #167 actually closed

PR #167 closes the focused boss-side Freeze runtime questions it tested and corrected:

- Freeze and boss-slow timers now expire after all systems have observed the tick's starting active state, preserving the complete configured duration.
- Timer residue at floating-point boundaries is clamped to zero.
- Boss movement and attack scheduler cadence are verified at 50% speed; an in-progress attack is preserved rather than canceled.
- Boss-owned Black Hole pull displacement and attack-linked eye lifetimes are scaled by the configured boss slow.
- A boss-owned in-flight missile remains frozen for the complete configured duration and resumes after thaw.

This does **not** close the ordered cross-style production/sandbox audit, actual visual sign-off, the full remaining enemy-effect audit, or P1-A as a whole. Boss enrage, vulnerability windows and phase-transition clocks remain real-time pending an explicit design rule; do not alter them speculatively.

## 2. Scope, architecture and invariants

### Definitive visual-style contract — owner-approved 2026-12-19

These definitions are the authority for implementation, asset decisions and visual acceptance. The reference games below communicate visual direction only; do not copy their art or assets. All three styles retain the same gameplay/simulation rules. They are distinct rendering and UI systems, not interchangeable colour themes.

#### Retro 8-bit — Galaga-like arcade pixel art

- **Ship, game sprites, objects and gameplay effects:** pixel-art forms drawn directly on canvas; no dependency on prepared hull/component sprite sheets.
- **Animation and cut-scenes:** gameplay-like, integrated with play rather than separate cinematic sequences.
- **HUD:** canvas-drawn as much as practical, including icons, meters, counters, panels and decorative UI. HTML/CSS may remain where needed for semantic controls, keyboard/accessibility behavior, text input or robust layout; this is an implementation accommodation, not the preferred visual renderer.
- **Fonts and dialogs:** retro pixelated arcade styling, including pixel-style icons and typography.
- **Visual reference:** Galaga.

#### Modern 2D — Nova Drift-like clean vector presentation

- **Ship components, game sprites and objects:** Iconify SVG or pure CSS only. No additional raster or other prepared image assets (including PNG, WebP, JPEG or image-sheet animation frames).
- **Effects:** HTML/CSS or code-generated presentation only; no effect image sheets.
- **Animation and cut-scenes:** gameplay-like.
- **HUD and dialogs:** HTML/CSS, clean and sharp, with straight lines and solid colours. Gradients are not allowed.
- **Icons:** Iconify SVG or CSS equivalents; preserve each icon's meaning and accessible label.
- **Visual reference:** Nova Drift.

#### Futuristic 3D — AstroMenace-like futuristic presentation

- **Ship components, game sprites and game objects:** prepared WebP image-sheet sprites.
- **Effects:** prepared WebP image sheets for major/complex effects. Small transient effects (for example brief muzzle flashes, impact sparks and shield-hit flashes) may use CSS or code-generated rendering; they do not require WebP sheets.
- **Animation and cut-scenes:** gameplay-like.
- **HUD:** prepared image elements are required throughout the HUD, not merely for backgrounds or framing. This includes buttons, meters, counters, panels and modal controls.
- **Fonts and dialogs:** futuristic typography and presentation, with prepared image elements used as backgrounds.
- **Visual reference:** AstroMenace.

#### Cross-style rules

- Do not use the visual reference games as asset sources; create or license original project assets.
- Keep gameplay, hitboxes, damage, firing, movement, score bounds and progression independent of visual style.
- Dynamic gameplay state must continue to drive the correct visual state; a prepared image must not become a substitute for live gameplay data.
- The owner-approved exceptions above are deliberate: Retro HUD is canvas-first but may retain functional DOM controls; Modern has no additional image assets; Futuristic small transient effects may be CSS/code-generated.

### Canonical Futuristic designs

- Standard designs: `comet`, `hunter`, `shadow`, `striker`, `thunder`.
- Seasonal design: `santa`.
- Legacy aliases: `white` → `hunter`, `black` → `shadow`, `blue` → `comet`, `cherry` → `striker`.
- Santa uses the top-down six-layer/ten-level sheet structure. Seasonal availability is inclusive from December 15 through January 15 and must use the shared availability helper.
- Do not reintroduce obsolete left/right/three-view sheet dependencies.

### Six independent ship components

1. Engine
2. Shield
3. Hull / Structural Integrity
4. Projectile weapon
5. Beam weapon
6. Ion Core

Progression columns are independent. Do not conflate component visibility, rank selection, tint, animation, or shield state.

### Architecture ownership

- Shared ship-presentation contract owns layer order, visibility, tint, variation, animation/presentation rules and mount data.
- Shared geometry and painter helpers should be consumed by production and sandbox wherever possible.
- Production adapters map live progression/mastery and appearance state into the shared contract.
- Sandbox imports/exports the production appearance schema and workbench settings; it must not maintain parallel rules.
- Retro hull uses shared normalized pixel-native `retroHull()`; Modern hull uses `buildModernShipSvg()`; Futuristic uses `PlayerPainter` and top-down sheets.
- Player Ion Pulse, projectile tracer and beam-segment rendering have shared production/sandbox helpers. This does not imply enemy-effect parity.

### Non-negotiable invariants

1. Preserve all six independent component progression tracks.
2. Preserve canonical Futuristic IDs and deliberate legacy normalization; an unknown legacy design must not invalidate unrelated valid appearance fields.
3. Preserve player appearance/profile data and unrelated settings when importing or defaulting one field.
4. Keep hull and shield orientation independent.
5. Preserve complete asymmetric mount tables and point ordering through every persistence/import/export route.
6. Keep shared layer order and sheet-row mapping authoritative.
7. Presentation-only changes must not alter simulation, damage, firing, movement or progression.
8. Keep Retro pixel-native/sprite-free, Modern SVG-based and Futuristic top-down-sheet-based.
9. Modern decal artwork is already part of shared SVG output; do not add a duplicate decal overlay.
10. Shield capacity/upgrade, current shield pool, sprite opacity, CSS fallback thickness, geometry and compositing are distinct concerns.
11. Never treat asset existence, source-contract tests, unit tests, DOM tests, browser tests, screenshot/pixel-diff review and deployed-CDN smoke tests as interchangeable evidence.

## 3. Evidence and completion policy

- A checklist parent item is complete only when all acceptance criteria written under that item are satisfied.
- A focused PR closes only its stated regression. It does not automatically close the broader audit item containing it.
- Unit tests and draw-call assertions prove selected runtime outputs, not browser-rendered appearance.
- DOM/source-contract tests prove source integration/structure, not actual canvas pixels.
- Playwright browser tests prove only the states, sizes, presets and interactions they actually exercise.
- Visual sign-off requires reviewing actual rendered game and sandbox output. Screenshot/pixel-diff evidence must be identified separately from visual judgement.
- Deployment workflow success proves the workflow completed on the recorded commit; it does not by itself prove CDN cache behavior or every production asset URL.
- If the design specification is silent (notably same-target overlap stacking for dual wing beams), record the decision as unresolved. Do not invent gameplay semantics.

## 4. Remaining work — authoritative ordered checklist

**Execution rule:** Work strictly top to bottom. Finish and verify one parent item before starting the next. Do not jump to a later item because it has an easier isolated test or because a related PR was merged.

### P1 — Workstream A: Production/sandbox runtime and weapon parity

#### A1. Cross-style production/sandbox runtime audit — CURRENT TASK

- [ ] Complete a cross-style audit of actual production and sandbox output for Retro, Modern and Futuristic. Shared helpers reduce divergence but do not prove every runtime path is equivalent.
  - [x] PR #100: guard that Retro, Modern and Futuristic mount tables currently share identical module/engine anchors. This is a geometry invariant guard only; not a full runtime parity audit.
  - [ ] Build an explicit production-versus-sandbox state matrix for each style: default state, representative progression ranks, movement/thrust, shield states, weapon states, damage/effect states, style switching and relevant fallback/loading states.
  - [ ] Trace each matrix case through the production adapter and sandbox adapter to the actual rendered output; identify paths that bypass shared helpers or apply different defaults.
  - [ ] Record mismatches with reproducible state, expected output, observed output and owning module; fix each mismatch with focused regression coverage.
  - [ ] Verify actual game and sandbox rendering in browser for each style and representative viewport sizes. Keep visual observations separate from automated assertions.
  - [ ] Close only after all three styles have a reviewed comparison record and all identified discrepancies are fixed or explicitly accepted as intentional.

#### A2. Component visibility and tint/colour mapping

- [ ] Verify component visibility and tint/colour mapping across all styles and all six ship components, including decal and engine-glow behaviour where applicable.
  - [x] PR #101: production Retro/Modern attached-component tint assertions and sandbox shared-contract integration guards.
  - [x] PR #103: Futuristic sheet visibility gates across six canonical designs, including projectile/beam gates and sprite-vs-CSS shield behavior.
  - [x] PR #104: production variation/progression draw assertions for engine glow, engine, beam weapon, projectile weapon, Ion Core, shield and all ten Retro hull detail ranks.
  - [ ] Verify every component's visible/hidden state and tint/colour mapping in actual production and sandbox output for all three styles.
  - [ ] Verify Modern hull/decal independence, Retro hull tint and applicable attached-component tint, and Futuristic preset/rank-specific decal and engine-glow treatment.
  - [ ] Close only with a complete style × component × visibility/colour evidence matrix and browser-rendered review.

#### A3. Animation, presentation and lifecycle

- [ ] Verify animation/presentation behavior and lifecycle (including loading/fallback states) in the actual game and sandbox.
  - [x] PR #105: production Futuristic sheet-loader concurrent-load deduplication, successful-result caching and retry after decode failure.
  - [x] PR #106: PlayerPainter request-guard correction so transient decode failures can be retried while the failed design remains selected.
  - [x] PR #107: production Futuristic temporary fallback-to-processed-sheet transition.
  - [x] PR #109: focused sandbox bundled-sheet transient load failure, bounded retry, processed-sheet recovery and continued animation-frame coverage.
  - [ ] Complete cross-design and permanent-failure coverage for production and sandbox, including fallback persistence, retry exhaustion, design switching during load and recovery after failure.
  - [ ] Review actual browser-rendered loading, fallback, animation and recovery states in game and sandbox.
  - [ ] Keep the parent item open until the lifecycle matrix and visual review are complete.

#### A4. Mounted projectile and beam artwork/placement

- [ ] Verify mounted projectile and beam weapon artwork/placement across styles and presets, including Futuristic sheet cells against configured mount anchors.
  - [x] PR #111: closes the specific Futuristic active-mount centroid mismatch in production and sandbox, with unit and Playwright anchor-shift coverage.
  - [x] PR #98: verifies actual StarBlaster projectile spawn progression and configured origins (centre nose; inner-wing pair; then pair plus centre nose).
  - [ ] Verify every active weapon mount, artwork cell, orientation, scale and offset across Retro, Modern and all Futuristic presets.
  - [ ] Verify configured mount anchors against actual rendered artwork bounds/centroids, not only configured coordinates.
  - [ ] Review representative firing states in the actual game and sandbox; record any intentional style-specific differences.

#### A5. Beam progression origin and mount selection

- [ ] Complete the beam progression origin and mount-selection audit across actual gameplay styles/presets. Simulation has no visual-style field and resolves gameplay beam mounts from the canonical Retro table; the shared appearance contract currently requires identical mount geometry across Retro, Modern and Futuristic.
  - [x] PR #113: fires starter nose and rank-8 dual wing beams at rotated headings and compares actual arena-space segment origins with configured mount points for every supported style.
  - [ ] Verify all supported gameplay progression ranks, style switching and Futuristic preset presentation against the shared mount contract.
  - [ ] Review actual rendered segment origins and mounts; PR #113 does not provide screenshot/pixel-diff evidence or artistic visual sign-off.
  - [ ] Do not introduce per-preset simulation geometry unless the design/schema is deliberately changed.

#### A6. Rank-10 power-down sweep visual review

- [x] PR #97 implements the production rank-10 visual-only power-down: two wing beams sweep symmetrically in opposite directions toward the rear at 100°/s for one second; no damage or energy use; Reduced Motion fades in place.
- [ ] Perform in-game visual review of the rank-10 power-down sweep. Automated lifecycle tests are not visual sign-off.
- [ ] Verify the same presentation remains correct at representative viewport sizes and with Reduced Motion enabled.

#### A7. Actual game-output visual review

- [ ] Perform visual review of actual game output at representative sizes and states. Existing unit/DOM/browser tests are not screenshot/pixel-diff sign-off.
- [ ] Review Retro, Modern and Futuristic in the live game, including representative hull/component ranks, shield states, thrust, weapons, damage/effects, loading/fallback and style switching.
- [ ] Record viewport, style/preset, progression state, expected result, observed result and disposition for each review case.
- [ ] Keep this separate from sandbox review and automated test results.

#### A8. Deployed asset loading/cache verification

- [ ] Revisit production deployed asset loading/cache behavior and decide whether an independent deployment/CDN smoke test is required.
- [ ] PR #73 establishes repository asset paths and exercised loaders; it is not independent CDN cache verification.
- [ ] If required, verify deployed asset URLs, content types, cache headers/versioning, cold-cache load, repeat load and recovery after a failed request on the production path. Record exact URL and observed response evidence.
- [ ] Close as not required only with a documented reason and explicit acceptance; do not mark complete merely because deployment workflows passed.

#### A9. Cross-cutting P1-A runtime and weapon regressions already covered

These are completed focused regression scopes, not substitutes for A1–A8 or a reason to reorder them:

- [x] PR #95: production Nose Beam clipping/first-blocker behavior, enemy-projectile clearing, configured origins and weapon presentation replacement.
- [x] PR #96: sandbox beam preview mounts, reach growth, first-drone clipping and enemy-projectile clearing; sandbox has no environmental obstacle entities, so obstacle occlusion is not claimed there by this PR.
- [x] PR #98: actual StarBlaster projectile spawn progression, ammo/mastery accounting and volley cap.
- [x] PR #115: focused enemy projectile/beam fire-path and presenter regressions across styles; does not cover every enemy effect or pixel parity.
- [x] PR #117: focused Ion Pulse lifecycle and enemy interaction paths, with sandbox parity/source-contract coverage.
- [x] PRs #118, #121 and #122: production environmental beam occlusion, shared geometry and sandbox obstacle controls, plus multiple-blocker/transition regressions.
- [x] PRs #125, #127, #129 and #130: focused swept projectile/beam contact, moving/rotating beam geometry and active-window boundaries.
- [x] PR #133: hostile projectile sweeps against the player's extending/moving Nose Beam.
- [x] PRs #136, #138 and #141: focused moving-hazard contact and active-window damage regressions.
- [x] PRs #143 and #145: Nose Beam blocker ordering, boss vulnerability and boss-blocker death/target advancement.
- [x] PR #147: dual wing-emitter damage and energy accounting. Same-target overlap stacking remains unspecified.
- [x] PRs #148 and #149: Nose Beam exposure/partial-energy timing and sweep-duration boundary.
- [x] PR #152: Black Hole telegraph/live presenter correction.
- [x] PR #153 and #155: boss-hazard and Cosmic Ray presentation regressions.
- [x] PR #157: boss-owned Cosmic Ray owner-following, telegraph tracking and owner-death retirement.
- [x] PR #159: Big Meteor split lifecycle and next-tick child movement.
- [x] PR #160: missile guidance turn-rate, retargeting, speed and shortest-arc regressions.
- [x] PR #163: all five in-flight enemy projectile kinds freeze/resume correctly, including missile steering and Big Meteor split deferral.
- [x] PR #165: Green Star cancels a regular enemy-owned beam; boss-owned Cosmic Ray remains active and advances at 50% boss speed.
- [x] PR #167: boss Freeze duration, 50% movement/scheduler, preserved in-progress attack, Black Hole pull and eye lifetime scaling. Exact scope is detailed in Section 1.

**P1-A exit criteria:** A1–A8 are either completed with their stated evidence or explicitly accepted as not applicable; all identified runtime mismatches are resolved; actual game and sandbox visual reviews are recorded; same-target dual-wing beam overlap policy is decided by the product/design owner or explicitly left out of scope with no invented behavior. Only then may Workstream B begin.

### P1 — Workstream B: Appearance and workbench round-trip (blocked until P1-A closes)

- [ ] Audit every production appearance field against sandbox import, export, local save/restore and downloadable workbench-config import/export. Verify unknown/older optional fields and defaults without resetting unrelated settings.
- [x] PRs #82 and #85: independent hull/shield orientation persistence and asymmetric mount-table round-trips through production appearance and local browser persistence.
- [x] PR #86: downloadable workbench-config asymmetric mount-table round-trip.
- [ ] Verify remaining asset assignments and per-preset mapper settings survive all round-trip paths.
- [ ] Verify custom uploaded image assignments after import. Workbench JSON stores filenames/assignments, not image binary data; confirm the UI clearly requires the custom files to be uploaded again and that re-uploaded files reconnect to the intended assignments without resetting unrelated settings.
- [ ] Verify all five standard Futuristic designs plus seasonal Santa through selection, save/restore, import/export and style switching. Do not infer Santa coverage from tests that enumerate only standard presets.

### P2 — Visual and gameplay-facing verification (deferred)

- [ ] Retro: confirm complete in-game hull colour application; CSS shield thickness against base HP/upgrade/depletion; shield-off/depleted/zero-capacity visuals and damage routing; full beam/Ion Pulse progression; remaining enemy effects.
- [ ] Modern: review independent hull/decal colour and decal visibility in-game; shield/projectile colour and brightness; complete laser/Ion Pulse progression; component progression and mounts.
- [ ] Futuristic: verify mounted projectile/beam artwork; decal and engine-glow tint/variation; seasonal Santa in-game; confirm obsolete three-view assets are not loaded.
- [ ] Verify changing ship style/design does not alter hitboxes, weapon balance, score bounds or simulation state; presentation-only differences must remain presentation-only.
- [ ] Do not start until P1-A and P1-B are closed.

### P3 — Sandbox controls and asset tooling (deferred)

- [ ] Re-test Bot tab controls: bot HP, shield HP/capacity, shield enable/disable, projectile damage, beam DPS and Ion Pulse damage.
- [ ] Verify shield-first damage routing, overflow to hull, disabled/depleted shield behavior and zero-capacity edge cases.
- [ ] Verify shield visuals respond to HP and upgrade level for each relevant style.
- [ ] Verify sandbox settings change actual preview/effects, not only displayed controls.
- [ ] Confirm shared production schema, geometry and presentation logic remain authoritative.
- [ ] Audit Asset Mapper layout: remove “Pick folder/files” and “Download PNG/Export SVG”; place three Export buttons on one row; put Import/Reset below; remove explanatory help text while preserving required behavior.
- [ ] Check desktop/mobile sandbox control and preview layouts.
- [ ] Verify custom uploaded image assignments after importing workbench JSON; JSON does not contain the image bytes, so test the documented re-upload/relink workflow and its failure messaging.
- [ ] Recheck browser console and long `requestIdleCallback` tasks after incremental image/sheet processing changes. Treat this as a performance investigation; do not claim a regression without measured evidence.

### P4 — Regression and release gates (deferred)

- [ ] Run complete CI on exact latest PR head; inspect failed job logs and fix root causes.
- [ ] Confirm type-check, lint, unit, DOM, build and browser validation stages pass where included.
- [ ] Report source-contract, production runtime, sandbox browser, visual review and deployment smoke evidence separately.
- [ ] Regression-test saved appearance, profile API/database compatibility and progression persistence after appearance changes.
- [ ] Regression-test gameplay controls, movement, weapon firing and shield/hull damage after renderer changes.
- [ ] Confirm measured coverage remains at or above the established 91.05% baseline; if the baseline is no longer applicable, record the current baseline and rationale rather than silently changing the threshold.
- [ ] Browser-test desktop, tablet and mobile layouts; inspect console errors, failed network requests and relevant asset responses.
- [ ] After deployment, verify real account access for each tier, saved style/design preferences, all styles, and server-side profile persistence. Workflow success and integration tests alone do not prove this production smoke test.
- [ ] Verify the complete Futuristic art pack remains under 1.5 MiB and record the actual production sheet payload/transfer size.
- [ ] Update changelog/release notes if an established destination is identified; do not create an arbitrary release-note destination just to close this item.
- [ ] Record deferred issues explicitly. Performance warnings remain deferred unless reproducible blockers.
- [ ] Verify merge-triggered cPanel and GitHub Pages workflows complete on the actual merge commit.

### P5 — Legacy project-completion backlog: art delivery, licensing and owner decisions (deferred)

This section reconciles the older `MODULAR-SHIP-PROJECT-COMPLETION-CHECKLIST.md` against the current ship audit. It is intentionally deferred and must not interrupt the strict P1-A sequence. Items already represented in A1–A8, P1-B, P2, P3 or P4 are cross-referenced there rather than duplicated as a second competing checklist.

#### Production art still listed as missing in the current asset-generation brief

- [ ] **Modern M-1:** produce five ship-layer families with ten variations each (engine, beam weapon, projectile weapon, shield emitter and decal) at the defined mount scale; add each delivered asset to the manifest and style-asset matrix.
- [ ] **Modern M-2:** produce arena backgrounds at 1280×720 and 2560×1440, meeting the brief's HUD contrast and enemy-colour constraints.
- [ ] **Modern M-3:** produce small and large eight-frame explosion flipbooks at the dimensions/frame rates in `docs/assets/asset-generation-briefs.md`.
- [ ] **Modern M-4:** restyle the 17 currently drawn collectables to the Modern art brief.
- [ ] **Modern M-5:** produce ten full-colour Modern achievement badges, readable at 32×32.
- [ ] **Futuristic F-4 (optional after visual review):** decide whether code-drawn explosions have a demonstrated visual gap; only then commission the small/large six-frame flipbooks in the asset brief.
- [ ] **Futuristic F-5 (conditional):** review shield, Ion Pulse, beam-start and hit effects; add replacement art only for gaps identified in actual visual review.
- [ ] **Futuristic F-6 (optional):** decide whether the CSS starfield/code grid needs a dedicated arena background after reviewing actual gameplay output.
- [ ] **Retro ship-layer art (owner decision):** decide whether dedicated Retro ship-layer artwork is still required. Retro currently has a pixel-native/procedural hull path; do not create a parallel sprite-layer system unless that is an explicit design decision.

The Futuristic F-1 hull designs, F-2 six-row modular sheets and F-3 49-file style sprite set are already integrated. Their outstanding owner visual/mount review is tracked in A1, A2, A4 and A7; do not reopen their implementation as if the assets were absent.

#### Asset provenance and sound decisions

- [ ] Resolve provenance/licensing for the **25 logical recorded sound effects (75 encoded files across Opus, M4A and MP3)**. The current `docs/assets/asset-licensing.md` and manifest mark these as `needs-licence`; identify author/source/licence, record evidence and add required legal-page attribution, or replace the recordings.
- [ ] Resolve provenance/licensing for the **32 referenced achievement badge SVGs**. Identify source/licence and required attribution, or replace them with project-owned icons; update manifest status only with evidence.
- [ ] Reconcile the legacy checklist's separate reference to **seven synth-only sound recordings** with the current 25-recording inventory. Establish whether these are a distinct requirement or stale wording before commissioning/replacing anything; do not count them as seven additional assets without evidence.
- [ ] Record the owner's decisions and supporting evidence in the asset licensing/inventory documentation; a manifest flag or an unverified assumption is not licence clearance.

#### Open gameplay, presentation and product-owner decisions

- [ ] **D-07 balance:** review representative natural-play telemetry to confirm mastery thresholds and realistic play-time estimates. Existing controlled telemetry fixtures validate measurement only, not natural unlock time or long-term balance.
- [ ] **Mount marks A–F:** approve the final artwork mount marks or provide revised coordinates; reconcile approved artwork with configured mount anchors and visual review in A4/A5.
- [ ] **Dual Laser wing-beam origin:** decide whether wing beams should originate at visual wing-tip mounts. This changes gameplay hit positions; do not implement a visual-only assumption as a simulation change.
- [ ] **Additional blaster mounts:** decide whether the additional mounts should fire; this affects weapon balance and score bounds.
- [ ] **Shield colour rule:** explicitly confirm hull-coloured shield versus the former green default and reconcile the decision with the shared tint contract.
- [ ] **Futuristic3D.jpg reference:** locate the intended reference or formally accept the supplied replacement reference sheets; do not treat a missing reference as an implementation defect if the replacements are approved.
- [ ] **Retro fractional pixel scaling and Exo 2 fallback:** review fractional scaling in Retro and the Exo 2 font fallback in Modern/Futuristic; record accepted behaviour or a reproducible defect before changing rendering/font logic.
- [ ] **Dual wing-beam same-target overlap:** the current ship audit records that the design specification does not define whether overlapping wing-beam hits on one target stack. Obtain an explicit design decision or document the accepted policy; do not invent damage semantics.

## 5. Merged work and evidence register

The register is ordered numerically by PR number. It records merged work only; closed-unmerged PRs are excluded. The detail in each row is scoped to what that PR actually changed or tested. Current remaining work is defined only by Section 4.

| PR | Merged scope | Evidence and limits |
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
| [#96](https://github.com/lemgenda/star-eater-retro/pull/96) | Sandbox beam preview uses configured nose/wing-tip mounts, mastery-driven reach growth, first-drone clipping, and enemy-projectile clearing; adds shared beam geometry helpers. | Unit geometry tests plus DOM source-contract checks; push CI [#50174361786](https://github.com/lemgenda/star-eater-retro/actions/runs/50174361786) and PR CI [#50175414395](https://github.com/lemgenda/star-eater-retro/actions/runs/50175414395) passed on exact head `7647b94400b2b80fb940eed642829bc6d7e02422`. cPanel, Pages, and Worker deployments passed on merge SHA. Sandbox environmental obstacle occlusion and visual pixel-diff sign-off remain open. |
| [#97](https://github.com/lemgenda/star-eater-retro/pull/97) | Production rank-10 dual-beam power-down: after dual-beam firing ends, two wing beams sweep symmetrically in opposite directions, reaching 100° from forward over one second. Cosmetic only; no damage or energy use; Reduced Motion fades in place; beam remains clipped by blockers. | Push CI [#50178237110](https://github.com/lemgenda/star-eater-retro/actions/runs/50178237110) and PR CI [#50181686836](https://github.com/lemgenda/star-eater-retro/actions/runs/50181686836) passed on exact PR head `76fb0ea86d1410a137d9a7195c2d4f72e8182c8d`. Merged at `6b445a5c20b191a668273c90604c711ff23304d3`; merge-commit CI [#50183012238](https://github.com/lemgenda/star-eater-retro/actions/runs/50183012238), cPanel [#50182883634](https://github.com/lemgenda/star-eater-retro/actions/runs/50182883634), and Pages [#50182883495](https://github.com/lemgenda/star-eater-retro/actions/runs/50182883495) passed on that merge SHA. In-game visual review remains open. |
| [#98](https://github.com/lemgenda/star-eater-retro/pull/98) | Endless StarBlaster projectile spawn progression: centre nose, then inner-wing pair, then inner-wing pair plus centre nose; one round/mastery use per trigger and Campaign remains single-shot. | Production simulation/unit tests verify configured spawn anchors, progression, ammo, shot count, mastery use, and full-volley `maxShots` cap. Merged at `1ad58512e32869469d9a2e96d56935aca3af32cb`; push validation passed on exact head `a16e920dbd70f7ddfe232800901254b11e0c14bd`. Not visual/in-game sign-off. |
| [#100](https://github.com/lemgenda/star-eater-retro/pull/100) | Cross-style gameplay mount geometry regression guard: Retro, Modern, and Futuristic mount tables must remain identical while combat uses canonical Retro anchors. | Push CI [#50190236660](https://github.com/lemgenda/star-eater-retro/actions/runs/50190236660) and PR CI [#50190274302](https://github.com/lemgenda/star-eater-retro/actions/runs/50190274302) passed on exact head `4e6714d69618c646961f5bf88a1768bbfeef7aaa`; merged at `a0f86355bfa682e049dffac28c1ab7827ebb8a16`. Merge-triggered cPanel [#50191178222](https://github.com/lemgenda/star-eater-retro/actions/runs/50191178222) and Pages [#50191178227](https://github.com/lemgenda/star-eater-retro/actions/runs/50191178227) completed successfully on merge SHA `a0f86355bfa682e049dffac28c1ab7827ebb8a16`. |
| [#101](https://github.com/lemgenda/star-eater-retro/pull/101) | Production Retro/Modern attached-component tint assertions and sandbox shared-contract integration guards for layer visibility and style-specific hull rendering. | Initial red was a test-fixture omission (thrust was not enabled while asserting conditional engine glow); fixture corrected. Push CI [#50192585245](https://github.com/lemgenda/star-eater-retro/actions/runs/50192585245) and PR CI [#50192590946](https://github.com/lemgenda/star-eater-retro/actions/runs/50192590946) passed on exact head `7f568dac3a90289809d4a804e48592b5310f40f3`; merged at `d7ee6900aefdbcdb73a6a1b296a1a5de34edb29e`. Merge-triggered cPanel [#50193905852](https://github.com/lemgenda/star-eater-retro/actions/runs/50193905852) and Pages [#50193905872](https://github.com/lemgenda/star-eater-retro/actions/runs/50193905872) completed successfully on merge SHA `d7ee6900aefdbcdb73a6a1b296a1a5de34edb29e`. Evidence remains regression/source-contract coverage, not exhaustive browser visual sign-off. |
| [#102](https://github.com/lemgenda/star-eater-retro/pull/102) | Documentation-only update recording PR #101 merge evidence and the next P1 visibility audit. | Merged at `23bf5a03a4cbb507ab7017e8c016b0e437608f12`; carried forward into PR #103's merge tree. |
| [#103](https://github.com/lemgenda/star-eater-retro/pull/103) | Production Futuristic sheet visibility-state coverage across all six canonical designs, including independent projectile/beam gates and sprite-vs-CSS shield behavior. | Push CI [#50194145468](https://github.com/lemgenda/star-eater-retro/actions/runs/50194145468) and PR CI [#50194163065](https://github.com/lemgenda/star-eater-retro/actions/runs/50194163065) passed on exact head `01849b96463030d91317969574704ec244310390`; merged at `db45051fd693b7680d4972aab0163e17fa6ca1d0`. Merge-triggered cPanel [#50195354973](https://github.com/lemgenda/star-eater-retro/actions/runs/50195354973) and Pages [#50195354996](https://github.com/lemgenda/star-eater-retro/actions/runs/50195354996) completed successfully. Production draw-call tests are not browser-rendered visual evidence. |
| [#104](https://github.com/lemgenda/star-eater-retro/pull/104) | Production module-painter variation/progression assertions for engine glow, engine, beam weapon, projectile weapon, Ion Core, shield, and all ten Retro hull detail ranks. | Push CI [#50196764381](https://github.com/lemgenda/star-eater-retro/actions/runs/50196764381) and PR CI [#50196770688](https://github.com/lemgenda/star-eater-retro/actions/runs/50196770688) passed on exact head `244d6f2a5447de9858a16193c46d3227adc1abf6`; merged at `25fca5f9adab19a9c8e65af77ed7f9b28492bf8e`. Production draw-output assertions, not browser screenshot/pixel-diff evidence. |
| [#105](https://github.com/lemgenda/star-eater-retro/pull/105) | Futuristic sheet-loader lifecycle: concurrent request deduplication, successful-result caching, and retry after decode failure. | Push CI [#50197922888](https://github.com/lemgenda/star-eater-retro/actions/runs/50197922888) and PR CI [#50197938107](https://github.com/lemgenda/star-eater-retro/actions/runs/50197938107) passed on exact head `d45d50c11b9ec92674c986644dcb3bc0abc9f52b`; merged at `a25753270b1aa84adea12b0e30a8cebd177328d9`. Production loader tests, not browser-rendered visual parity. |
| [#106](https://github.com/lemgenda/star-eater-retro/pull/106) | Fix PlayerPainter's Futuristic sheet retry guard after transient decode failure. | Push CI [#50199975911](https://github.com/lemgenda/star-eater-retro/actions/runs/50199975911) and PR CI [#50199979177](https://github.com/lemgenda/star-eater-retro/actions/runs/50199979177) passed on exact head `083bf16232b7c5bc573b366e1f48ced4cfde4cfe`; merged at `a635911243393cb26a33f62a7342c939a8107ae3`. Merge-triggered deployment workflows were completed successfully on merge SHA `a635911243393cb26a33f62a7342c939a8107ae3`. |
| [#107](https://github.com/lemgenda/star-eater-retro/pull/107) | Production `PlayerPainter` Futuristic fallback transition: temporary tinted-sprite fallback while sheet is pending, then processed six-row sheet rendering after decode and processing. | Push CI [#50203551849](https://github.com/lemgenda/star-eater-retro/actions/runs/50203551849) and PR CI [#50203555493](https://github.com/lemgenda/star-eater-retro/actions/runs/50203555493) passed on exact head `64e25a63526c7325b9f6fd9af337c4b74fddb35d`; merged at `9d881793876b50c16f350d911881be2ab8525700`. Production painter runtime/draw-call evidence only; sandbox browser lifecycle and screenshot/pixel-diff sign-off remain open. |
| [#108](https://github.com/lemgenda/star-eater-retro/pull/108) | Handover reconciliation after PR #107; corrected merged-work register, exact main SHA, deployment status, and P1 evidence boundaries. | Documentation-only; push and PR CI passed on exact head `5bf1da04f63dc8d56894c31681d655f0c6712392`; merged at `e5a71ba689e06f8a3ad5c99dfb008ef48fb562da`. |
| [#109](https://github.com/lemgenda/star-eater-retro/pull/109) | Standalone sandbox retries transient bundled Futuristic sheet image-load failures (maximum three attempts with bounded delays); Playwright forces one `HTMLImageElement` load failure, verifies retry/recovery and processed Comet sheet drawing, and confirms animation frames continue while unavailable and after recovery. | Push CI [#50207448803](https://github.com/lemgenda/star-eater-retro/actions/runs/50207448803) and PR CI [#50207457157](https://github.com/lemgenda/star-eater-retro/actions/runs/50207457157) passed on exact head `66f74fa6283fdbeca7fe15fa9c8d88ccd068a0b0`; merged at `d4d57125c61426f30a62c69305d957cac19c1cc9`. GitHub Pages deployment [#50208390583](https://github.com/lemgenda/star-eater-retro/actions/runs/50208390583) and cPanel build [#50208390582](https://github.com/lemgenda/star-eater-retro/actions/runs/50208390582) both completed successfully. Browser coverage is one forced transient load error/retry path, not permanent outage coverage or screenshot/pixel-diff visual sign-off. |
| [#110](https://github.com/lemgenda/star-eater-retro/pull/110) | Documentation-only reconciliation after PR #109: added the merged-work evidence and corrected deployment status, preserving the P1-A evidence boundaries. | Push CI [#50208732838](https://github.com/lemgenda/star-eater-retro/actions/runs/50208732838) and PR CI [#50208748351](https://github.com/lemgenda/star-eater-retro/actions/runs/50208748351) passed on exact head `6b010d2e18d6edea0f948eb99cdfc2c531241e69`; merged at `7d338b2a0f6dfcfa8a8970577fa72f104c778610`. cPanel [#50209551158](https://github.com/lemgenda/star-eater-retro/actions/runs/50209551158) and Pages [#50209551188](https://github.com/lemgenda/star-eater-retro/actions/runs/50209551188) completed successfully on the merge SHA. |
| [#111](https://github.com/lemgenda/star-eater-retro/pull/111) | Futuristic projectile/beam sheet artwork now anchors to the centroid of active physical mounts, in both production and sandbox, rather than fixed nose mounts. | Push CI [#50211488266](https://github.com/lemgenda/star-eater-retro/actions/runs/50211488266) and PR CI [#50211492417](https://github.com/lemgenda/star-eater-retro/actions/runs/50211492417) passed on exact head `e23829a75a1b1009804ef72dc69f36b18e8e7757`; merged at `56ffce3249dbb8bb72ba9dc2a67117ca4d30597a`. cPanel [#50212264909](https://github.com/lemgenda/star-eater-retro/actions/runs/50212264909), Pages [#50212264974](https://github.com/lemgenda/star-eater-retro/actions/runs/50212264974), and leaderboard Worker [#50212265019](https://github.com/lemgenda/star-eater-retro/actions/runs/50212265019) completed successfully on the merge SHA. Unit coverage verifies mount centroids for centre/wing/three-point projectile and nose/wing-tip beam configurations; Playwright verifies rendered weapon groups respond to uniform active-anchor shifts. This closes the specific code-level Futuristic artwork-anchor mismatch only; per-preset artistic review and full browser screenshot/pixel-diff sign-off remain open. |
| [#112](https://github.com/lemgenda/star-eater-retro/pull/112) | Documentation-only handover reconciliation after PR #111. | Push CI [#50212708023](https://github.com/lemgenda/star-eater-retro/actions/runs/50212708023) and PR CI [#50212723880](https://github.com/lemgenda/star-eater-retro/actions/runs/50212723880) passed on exact head `c4c9f1ddf4eae41c1fcf3e9d5bba2d2c1ee25806`; merged at `2cb4d5e5a1f1424f81c2e4f96bbbd1e916858d19`. cPanel [#50214584517](https://github.com/lemgenda/star-eater-retro/actions/runs/50214584517) and GitHub Pages [#50214584480](https://github.com/lemgenda/star-eater-retro/actions/runs/50214584480) completed successfully. |
| [#113](https://github.com/lemgenda/star-eater-retro/pull/113) | Adds production simulation/runtime regression coverage for actual starter nose-beam and rank-8 dual wing-beam segment origins against every supported visual-style mount table at rotated ship headings. No gameplay behavior changed. | Push CI [#50214700597](https://github.com/lemgenda/star-eater-retro/actions/runs/50214700597) and PR CI [#50214743791](https://github.com/lemgenda/star-eater-retro/actions/runs/50214743791) passed on exact head `8388489ae7d20d252acfe728c773587c67d7ad09`; merged at `1514c24025363c83525b5bf85321cd1c4376a6df`. The Futuristic mount table is style-level, not per-preset. Runtime coordinate tests are not screenshot/pixel-diff or artistic sign-off. |
| [#114](https://github.com/lemgenda/star-eater-retro/pull/114) | Documentation-only reconciliation after PR #113: records #112/#113 merge evidence and sets the remaining enemy projectile/beam/Ion Pulse audit as the next P1-A work. | Push CI [#50216252526](https://github.com/lemgenda/star-eater-retro/actions/runs/50216252526) and PR CI [#50216259044](https://github.com/lemgenda/star-eater-retro/actions/runs/50216259044) passed on exact head `62eb7ef77800ecd7dc923cb8effaf9233a9cc405`; merged at `196727e19d2cca335ef3edafb2c3e42ceafd2a51`. cPanel [#50218245825](https://github.com/lemgenda/star-eater-retro/actions/runs/50218245825) and Pages [#50218245923](https://github.com/lemgenda/star-eater-retro/actions/runs/50218245923) completed successfully on the merge SHA. |
| [#115](https://github.com/lemgenda/star-eater-retro/pull/115) | Adds focused production runtime/presentation tests for every enemy projectile kind across Retro, Modern, and Futuristic, plus regular enemy-beam telegraph creation, live owner-following, termination on owner disappearance, and telegraph/live ray rendering. No production gameplay or rendering behavior changed. | Push CI [#50217551896](https://github.com/lemgenda/star-eater-retro/actions/runs/50217551896) and PR CI [#50217556675](https://github.com/lemgenda/star-eater-retro/actions/runs/50217556675) passed on exact head `772a829efe255e776e948c9fb4db2221ce1a5f47`; merged at `9982e2cc446ee1ba3c856fe8ea4260e0931e70af`. cPanel [#50218346651](https://github.com/lemgenda/star-eater-retro/actions/runs/50218346651) and Pages [#50218346641](https://github.com/lemgenda/star-eater-retro/actions/runs/50218346641) completed successfully on the merge SHA. Ion Pulse remains a separate unverified path; these tests are not screenshot/pixel-diff sign-off. |
| [#116](https://github.com/lemgenda/star-eater-retro/pull/116) | Handover reconciliation after PR #115; records PR #114/#115 merges and advances Ion Pulse as next P1-A task. | Docs-only; exact-head push CI [#50219044493](https://github.com/lemgenda/star-eater-retro/actions/runs/50219044493) and PR CI [#50219056611](https://github.com/lemgenda/star-eater-retro/actions/runs/50219056611) passed; merged at `cfce8e4e728f2eb90bce633341c7e4db14135a6a`. |
| [#117](https://github.com/lemgenda/star-eater-retro/pull/117) | Ion Pulse fixed origin, update ordering, hostile-projectile clearing, boss vulnerability scaling, and secondary-pulse timing/strength parity in production and sandbox. | Focused production runtime tests and sandbox source-contract coverage; exact-head push CI [#50225256207](https://github.com/lemgenda/star-eater-retro/actions/runs/50225256207) and PR CI [#50225262768](https://github.com/lemgenda/star-eater-retro/actions/runs/50225262768) passed on `c330485aba1d7e6d80e2846c117c1e00798d13af`; merged at `8a9bdecbf4dbc56c58fee7556b659c34ddf6a0a6`. Merge-commit CI [#50227963169](https://github.com/lemgenda/star-eater-retro/actions/runs/50227963169), cPanel [#50227821470](https://github.com/lemgenda/star-eater-retro/actions/runs/50227821470), and Pages [#50227821435](https://github.com/lemgenda/star-eater-retro/actions/runs/50227821435) all completed successfully. |
| [#118](https://github.com/lemgenda/star-eater-retro/pull/118) | Focused production runtime environmental beam-occlusion tests for circle/rectangle/band hazards, beam-width expansion, band safe-gap pass-through, and telegraph/live/expiry transitions; small `rayCircleEntry` endpoint tolerance. No sandbox obstacle entities added. | Push CI [#50231140730](https://github.com/lemgenda/star-eater-retro/actions/runs/50231140730) and PR CI [#50231147928](https://github.com/lemgenda/star-eater-retro/actions/runs/50231147928) passed on exact head `3328427e9e5589baf63291f69c9dbc14edc1b0f6`; merged at `c7c346f0e7e36fec3b4c3ab0356c8380093e8235`. cPanel [#50231990694](https://github.com/lemgenda/star-eater-retro/actions/runs/50231990694) and Pages [#50231990653](https://github.com/lemgenda/star-eater-retro/actions/runs/50231990653) completed successfully on that merge SHA. The band-gap geometry was already correct and was not changed. |
| [#119](https://github.com/lemgenda/star-eater-retro/pull/119) | Documentation-only update intended to record #118 and advance the next P1 task; its merged file still left the current-main header and next-session base stale, requiring this follow-up reconciliation. | Push CI [#50232184379](https://github.com/lemgenda/star-eater-retro/actions/runs/50232184379) and PR CI [#50232200237](https://github.com/lemgenda/star-eater-retro/actions/runs/50232200237) passed on exact head `8739f7e08980127a2ef0a1a0e80a518c9493d51c`; merged at `dee9e8ea56f4cf76745b494e46b936b8977f3098`. Merge-triggered cPanel build [#50233995076](https://github.com/lemgenda/star-eater-retro/actions/runs/50233995076) and GitHub Pages deployment [#50233995127](https://github.com/lemgenda/star-eater-retro/actions/runs/50233995127) both completed successfully on merge SHA `dee9e8ea56f4cf76745b494e46b936b8977f3098`. |
| [#120](https://github.com/lemgenda/star-eater-retro/pull/120) | Documentation-only correction: update the handover's current-main SHA and next-session base after PR #119. | Push CI [#50234142248](https://github.com/lemgenda/star-eater-retro/actions/runs/50234142248) and PR CI [#50234152580](https://github.com/lemgenda/star-eater-retro/actions/runs/50234152580) passed on exact head `1fa9435f1b809d47a2a4199786a9bc025299a099`; merged at `b19e847334b3d70ee47d82dc711b7ef034d8345c`. cPanel [#50235001354](https://github.com/lemgenda/star-eater-retro/actions/runs/50235001354) and Pages [#50235001376](https://github.com/lemgenda/star-eater-retro/actions/runs/50235001376) passed on the merge SHA. |
| [#121](https://github.com/lemgenda/star-eater-retro/pull/121) | Shared production/sandbox circle, rectangle, and band beam-occlusion geometry; sandbox environmental obstacle controls/states, safe-gap pass-through, nearest blocker before drone, and Playwright canvas-frame assertions. | Push CI [#50236324850](https://github.com/lemgenda/star-eater-retro/actions/runs/50236324850) and PR CI [#50236329837](https://github.com/lemgenda/star-eater-retro/actions/runs/50236329837) passed on exact head `9b591f87bef75f1dd477e778fc5a1cef4a93230c`; merged at `bd1a0c15a49b365df769c1571b42bd3d2a96e`. Merge-triggered cPanel [#50237161219](https://github.com/lemgenda/star-eater-retro/actions/runs/50237161219), Pages [#50237161118](https://github.com/lemgenda/star-eater-retro/actions/runs/50237161118), and Worker [#50237161358](https://github.com/lemgenda/star-eater-retro/actions/runs/50237161358) all completed successfully. |
| [#122](https://github.com/lemgenda/star-eater-retro/pull/122) | Production Nose Beam runtime tests for nearest-blocker ordering among multiple live hazards, advancing to the next blocker when the nearer one is removed, target damage after all blockers are removed, and recomputation when a live hazard shape moves off-path. | Push CI [#50238000626](https://github.com/lemgenda/star-eater-retro/actions/runs/50238000626) and PR CI [#50238007500](https://github.com/lemgenda/star-eater-retro/actions/runs/50238007500) passed on exact head `d0c4dced55b6bcdd273abd1d855d15537ccc782f`; merged at `4f781c8298fa1d3ce2065d12a4dfc5eb04e7d8f5`. Merge-commit CI [#50238899378](https://github.com/lemgenda/star-eater-retro/actions/runs/50238899378), cPanel [#50238804734](https://github.com/lemgenda/star-eater-retro/actions/runs/50238804734), and Pages [#50238804796](https://github.com/lemgenda/star-eater-retro/actions/runs/50238804796) all completed successfully. |
| [#123](https://github.com/lemgenda/star-eater-retro/pull/123) | Documentation-only handover update recording PR #122 and the next P1-A task. | Exact-head push CI [#50238957388](https://github.com/lemgenda/star-eater-retro/actions/runs/50238957388) and PR CI [#50238969253](https://github.com/lemgenda/star-eater-retro/actions/runs/50238969253) passed on `8156adfd413458e3e1bee758125ce6a03942dc17`; merged at `c3893a49b8d9cd3da6218ac9715e741c86d4698b`. cPanel [#50239953098](https://github.com/lemgenda/star-eater-retro/actions/runs/50239953098) and Pages [#50239953133](https://github.com/lemgenda/star-eater-retro/actions/runs/50239953133) both passed on that merge SHA. |
| [#124](https://github.com/lemgenda/star-eater-retro/pull/124) | Documentation-only reconciliation after PR #123; records the correct #123 base and enemy-effect next step. | Exact-head push CI [#50240308624](https://github.com/lemgenda/star-eater-retro/actions/runs/50240308624) and PR CI [#50240314033](https://github.com/lemgenda/star-eater-retro/actions/runs/50240314033) passed on `a46a25525419bb1297853a5a7d9bd17a4cb03da6`; merged at `1f75126b2da0daf34266744716aa5947a4ae41c9`. cPanel build [#50241258053](https://github.com/lemgenda/star-eater-retro/actions/runs/50241258053) and Pages deployment [#50241258007](https://github.com/lemgenda/star-eater-retro/actions/runs/50241258007) both passed on the merge SHA. |
| [#125](https://github.com/lemgenda/star-eater-retro/pull/125) | P1-A combat fix: enemy projectile/player contact now uses relative swept-segment collision, preventing fast projectile or moving-player tunnelling. Runtime tests cover burst, meteor, bigMeteor, skull, and missile projectiles, plus a moving ship crossing a stationary projectile. | Exact-head push CI [#50240186857](https://github.com/lemgenda/star-eater-retro/actions/runs/50240186857) and PR CI [#50240198254](https://github.com/lemgenda/star-eater-retro/actions/runs/50240198254) passed on `2f43079197e79f7d940d6bc235d2363fd2f819b4`; merged at `d8b37b7861b494033d96792d78bfb18de111d74b`. cPanel build [#50241301049](https://github.com/lemgenda/star-eater-retro/actions/runs/50241301049) and Pages deployment [#50241301031](https://github.com/lemgenda/star-eater-retro/actions/runs/50241301031) both passed on the merge SHA. This closes only swept projectile contact, not the broader enemy-effect audit. |
| [#126](https://github.com/lemgenda/star-eater-retro/pull/126) | Documentation-only handover correction: records PR #124/#125 merge evidence, restores the correct next P1-A enemy-beam audit instruction, and keeps P1-A/P1-B open with P2/P3 deferred. | Exact-head push CI [#50241483661](https://github.com/lemgenda/star-eater-retro/actions/runs/50241483661) and PR CI [#50241495966](https://github.com/lemgenda/star-eater-retro/actions/runs/50241495966) passed on `f60b2cc79ed4a31be8d03f6bf2f56b646c532649`; merged at `3fcb871a122cae1b2a24b7e9b51a21115f0f0d82`. cPanel build [#50243501427](https://github.com/lemgenda/star-eater-retro/actions/runs/50243501427) and Pages deployment [#50243501497](https://github.com/lemgenda/star-eater-retro/actions/runs/50243501497) both passed on the merge SHA. |
| [#127](https://github.com/lemgenda/star-eater-retro/pull/127) | P1-A combat fix: live enemy-beam contact now checks the player's previous-to-current swept path against the beam segment, preventing tunnelling when the ship crosses a static live beam but ends the tick clear. Adds an Endless runtime regression test. Does not cover moving/rotating beam geometry or the broader enemy-effect audit. | Exact-head push CI [#50242648934](https://github.com/lemgenda/star-eater-retro/actions/runs/50242648934) and PR CI [#50242656137](https://github.com/lemgenda/star-eater-retro/actions/runs/50242656137) passed on `0a4d59703fe6c8d24af21f197197dab8c3fecaa3`; merged at `73c8444a85aa803a2c6e93ce8dfd6ed86ace8cb9`. cPanel build [#50243546003](https://github.com/lemgenda/star-eater-retro/actions/runs/50243546003) and Pages deployment [#50243545991](https://github.com/lemgenda/star-eater-retro/actions/runs/50243545991) both passed on the merge SHA. |
| [#138](https://github.com/lemgenda/star-eater-retro/pull/138) | Extends swept moving-hazard runtime regression coverage to circle and rectangle shape snapshots crossing a stationary player and relative moving-player/moving-circle paths; retains telegraph-only non-contact coverage. | Push CI [#50361653246](https://github.com/lemgenda/star-eater-retro/actions/runs/50361653246) and PR CI [#50361658761](https://github.com/lemgenda/star-eater-retro/actions/runs/50361658761) passed on exact head `f3f40fcad24f419783e9cf5ffc309dae9a4a6b9e`; merged at `51971da5635d1c92ce81035db382d455645028f8`. Tests model circle/rectangle movement by assigning previous/current shape snapshots; they do not prove a continuous production movement system. Merge-triggered cPanel [#50362949004](https://github.com/lemgenda/star-eater-retro/actions/runs/50362949004) and Pages [#50362948988](https://github.com/lemgenda/star-eater-retro/actions/runs/50362948988) were successful on the merge SHA.|
| [#139](https://github.com/lemgenda/star-eater-retro/pull/139) | Documentation-only handover update recording PR #138 and its follow-on P1 hazard lifecycle audit. | Merged at `3d802a4e45d242d9205f35d09ea3e7e145c93d05`; cPanel [#50365911586](https://github.com/lemgenda/star-eater-retro/actions/runs/50365911586) and Pages [#50365911021](https://github.com/lemgenda/star-eater-retro/actions/runs/50365911021) completed successfully.|
| [#140](https://github.com/lemgenda/star-eater-retro/pull/140) | Defers sweep-band hazard removal until both previous and current shapes are outside the arena, preserving collision resolution on the first exit tick. | Exact-head push CI and PR CI passed on `9777463c43d427f5e8d472571377de1ec36164ca`; merged at `c64717afee28a361c37042b66be46c21488cbe3f`. Merge-triggered cPanel and Pages deployments passed. |
| [#141](https://github.com/lemgenda/star-eater-retro/pull/141) | Adds active-window damage/expiry regressions for circle toxic clouds, rectangle laser lanes, and band sweeps: telegraph harmless, live damage, final active fraction, then no damage after expiry. | Exact-head push CI [#50367531958](https://github.com/lemgenda/star-eater-retro/actions/runs/50367531958) and PR CI [#50367548972](https://github.com/lemgenda/star-eater-retro/actions/runs/50367548972) passed on `849a6bb1ec54a98ab45dbcf3ae6829b127241991`; merged at `b6b3ae08f26cb8f1bfe575589c43520dccd4995b`. Merge-commit CI [#50371286013](https://github.com/lemgenda/star-eater-retro/actions/runs/50371286013), cPanel [#50370950709](https://github.com/lemgenda/star-eater-retro/actions/runs/50370950709), and Pages [#50370950621](https://github.com/lemgenda/star-eater-retro/actions/runs/50370950621) all completed successfully. This is focused regression coverage, not P1-A closure.|
| [#142](https://github.com/lemgenda/star-eater-retro/pull/142) | Documentation-only handover correction recording PRs #139–#141, their evidence, and the next Nose Beam blocker/damage audit. | Push CI [#50371291726](https://github.com/lemgenda/star-eater-retro/actions/runs/50371291726) passed on exact head `c98476075382c12c4628aeebadc03f79029ab233`; merged at `1729a6f7a74488a16f264bc7a3ad1947eef2f6a3`. Merge-commit CI [#50373216086](https://github.com/lemgenda/star-eater-retro/actions/runs/50373216086), cPanel [#50372966061](https://github.com/lemgenda/star-eater-retro/actions/runs/50372966061), and Pages [#50372966091](https://github.com/lemgenda/star-eater-retro/actions/runs/50372966091) all passed.|
| [#143](https://github.com/lemgenda/star-eater-retro/pull/143) | Production Nose Beam runtime regressions for regular-enemy blocker destruction/next-tick target advancement, mixed enemy/boss nearest-target ordering, environmental-hazard boss blocking/removal, and boss vulnerability scaling. | Push CI [#50374453525](https://github.com/lemgenda/star-eater-retro/actions/runs/50374453525) and PR CI [#50374467044](https://github.com/lemgenda/star-eater-retro/actions/runs/50374467044) passed on exact head `56241294fc343a8b30b6aa1a99a46ef3234c358c`; merged at `d16de886e8b7758e9fcc0e893eea57e7c2073740`. Merge-commit CI [#50376045181](https://github.com/lemgenda/star-eater-retro/actions/runs/50376045181), cPanel [#50375649395](https://github.com/lemgenda/star-eater-retro/actions/runs/50375649395), and Pages [#50375649472](https://github.com/lemgenda/star-eater-retro/actions/runs/50375649472) all passed.|
| [#144](https://github.com/lemgenda/star-eater-retro/pull/144) | Documentation-only handover reconciliation after PR #143. | Push CI [#50375896811](https://github.com/lemgenda/star-eater-retro/actions/runs/50375896811) and PR CI [#50375913203](https://github.com/lemgenda/star-eater-retro/actions/runs/50375913203) passed on exact head `4f064d94ac3cd0ac4b04d6f0c9b57c6d3b1e6655`; merged at `41d99b733b7ed998cad42f8b9568f25b1c2eb6c4`. cPanel [#50377473877](https://github.com/lemgenda/star-eater-retro/actions/runs/50377473877) (successful on retry, run attempt 2 after a transient checkout/network failure) and Pages [#50377473887](https://github.com/lemgenda/star-eater-retro/actions/runs/50377473887) passed on the merge SHA.|
| [#145](https://github.com/lemgenda/star-eater-retro/pull/145) | Production Nose Beam boss-blocker transition regression: boss HP reaches zero, boss lifecycle marks it dead, and the next beam update advances to the enemy behind. | Push CI [#50376052476](https://github.com/lemgenda/star-eater-retro/actions/runs/50376052476) and PR CI [#50376067328](https://github.com/lemgenda/star-eater-retro/actions/runs/50376067328) passed on exact head `f926f36bf9b7685cdd5481c23393a9f5dacf131e`; merged at `6e8b823921eb76b38e097306d7048b96baaf3e21`. cPanel [#50377538944](https://github.com/lemgenda/star-eater-retro/actions/runs/50377538944) and Pages [#50377538970](https://github.com/lemgenda/star-eater-retro/actions/runs/50377538970) completed successfully. |
| [#146](https://github.com/lemgenda/star-eater-retro/pull/146) | Documentation-only reconciliation after PRs #144/#145; updates current-main pointer, deployment status, blocker checklist, and next P1 task. | Push CI [#50377725628](https://github.com/lemgenda/star-eater-retro/actions/runs/50377725628) and PR CI [#50377743691](https://github.com/lemgenda/star-eater-retro/actions/runs/50377743691) passed on exact head `b643e8ab9a4fa245d07c55e9ba0993623516dd9e`; merged at `bdb661ccbaf34d3090d4e2c7e540134ec8df005b`. cPanel [#50379567329](https://github.com/lemgenda/star-eater-retro/actions/runs/50379567329) and Pages [#50379567295](https://github.com/lemgenda/star-eater-retro/actions/runs/50379567295) completed successfully. |
| [#147](https://github.com/lemgenda/star-eater-retro/pull/147) | Production Nose Beam runtime tests for independent rank-8 wing-emitter DPS/energy draw and proportional partial funding; same-target overlap stacking remains unspecified. | Push CI [#50377975476](https://github.com/lemgenda/star-eater-retro/actions/runs/50377975476) and PR CI [#50377991559](https://github.com/lemgenda/star-eater-retro/actions/runs/50377991559) passed on exact head `b6ef83e9914aeb6cd2661615eabb11ecb6436b2d`; merged at `ba0e53a4a2d59e99af1b75546f2fbd4b15bef11b`. Merge-triggered cPanel [#50379641268](https://github.com/lemgenda/star-eater-retro/actions/runs/50379641268) and Pages [#50379641299](https://github.com/lemgenda/star-eater-retro/actions/runs/50379641299) both completed successfully on merge SHA `ba0e53a4a2d59e99af1b75546f2fbd4b15bef11b`. |
| [#148](https://github.com/lemgenda/star-eater-retro/pull/148) | Production Nose Beam runtime correction for extension-time damage exposure, partial-energy depletion, and funded-interval projectile clearing; same-target overlap stacking remains unspecified. | Push CI [#50382287626](https://github.com/lemgenda/star-eater-retro/actions/runs/50382287626) and PR CI [#50382298049](https://github.com/lemgenda/star-eater-retro/actions/runs/50382298049) passed on exact head `b29e6a722818440c9ad2e28035cae49d33bac464`; merged at `58e3002112af7ae531842fccacd984436fd073cb`. cPanel [#50383746891](https://github.com/lemgenda/star-eater-retro/actions/runs/50383746891) and Pages [#50383746796](https://github.com/lemgenda/star-eater-retro/actions/runs/50383746796) passed on merge SHA `58e3002112af7ae531842fccacd984436fd073cb`. |
| [#149](https://github.com/lemgenda/star-eater-retro/pull/149) | P1-A Nose Beam duration-boundary correction: clips energy draw, damage, extension, and projectile clearing to the remaining sweep duration on a tick that crosses expiry; includes a production runtime regression. | Exact-head push CI [#50385123281](https://github.com/lemgenda/star-eater-retro/actions/runs/50385123281) and PR CI [#50385135228](https://github.com/lemgenda/star-eater-retro/actions/runs/50385135228) passed on `7ff4df24ecf790f908df6c7b063ac28a357a2f39`; merged at `82bae7a86c3f9036be46624707ae80556cdcace4`. cPanel [#50386012410](https://github.com/lemgenda/star-eater-retro/actions/runs/50386012410) and Pages [#50386012481](https://github.com/lemgenda/star-eater-retro/actions/runs/50386012481) both completed successfully on merge SHA `82bae7a86c3f9036be46624707ae80556cdcace4`.|
| [#150](https://github.com/lemgenda/star-eater-retro/pull/150) | Documentation-only reconciliation after PR #149: records its completed cPanel/Pages deployments, updates the main pointer, and preserves the next P1-A focus. | Exact-head push CI [#50386215812](https://github.com/lemgenda/star-eater-retro/actions/runs/50386215812) and PR CI [#50386230582](https://github.com/lemgenda/star-eater-retro/actions/runs/50386230582) passed on `f2b7f76091077b173da366dc9c0e62de5852b702`; merged at `99087efe41041375ea92a0e72deebb94c1d98a67`. Merge-commit CI [#50389587279](https://github.com/lemgenda/star-eater-retro/actions/runs/50389587279), cPanel [#50389311897](https://github.com/lemgenda/star-eater-retro/actions/runs/50389311897), and Pages [#50389311865](https://github.com/lemgenda/star-eater-retro/actions/runs/50389311865) all passed.|
| [#151](https://github.com/lemgenda/star-eater-retro/pull/151) | Documentation-only handover update. | Exact-head push CI [#50389621349](https://github.com/lemgenda/star-eater-retro/actions/runs/50389621349) and PR CI [#50389635997](https://github.com/lemgenda/star-eater-retro/actions/runs/50389635997) passed; merged at `30891b4785eadcc814b19691fc52924b0665b07a`. Merge-triggered cPanel [#50395461227](https://github.com/lemgenda/star-eater-retro/actions/runs/50395461227) and Pages [#50395461461](https://github.com/lemgenda/star-eater-retro/actions/runs/50395461461) passed. |
| [#152](https://github.com/lemgenda/star-eater-retro/pull/152) | Production Black Hole telegraph/live presentation correction: hatched footprint and dashed TELEGRAPH boundary while winding up; active singularity gradient and solid DANGER boundary only while live. | Exact-head push CI [#50399309269](https://github.com/lemgenda/star-eater-retro/actions/runs/50399309269) and PR CI [#50399317294](https://github.com/lemgenda/star-eater-retro/actions/runs/50399317294) passed on `8b8a86c51149f1cc28a3b18a33f326013758af8e`; merged at `09c03bf7323d86ff0b5e724abd5c4761a587bd07`. cPanel [#50401788712](https://github.com/lemgenda/star-eater-retro/actions/runs/50401788712) and Pages [#50401788659](https://github.com/lemgenda/star-eater-retro/actions/runs/50401788659) passed. |
| [#153](https://github.com/lemgenda/star-eater-retro/pull/153) | Boss-hazard presenter regression coverage for remaining boss hazard types. | Exact-head push CI [#50404360683](https://github.com/lemgenda/star-eater-retro/actions/runs/50404360683) and PR CI [#50404370519](https://github.com/lemgenda/star-eater-retro/actions/runs/50404370519) passed on `4ba26bdfaf54be9ee602634de52beec83bc33e2e`; merged at `7344a0c421947415d19d3919437f8d51abf15360`. cPanel [#50407405975](https://github.com/lemgenda/star-eater-retro/actions/runs/50407405975) and Pages [#50407406018](https://github.com/lemgenda/star-eater-retro/actions/runs/50407406018) passed. |
| [#154](https://github.com/lemgenda/star-eater-retro/pull/154) | Documentation-only handover update. | Exact-head push CI [#50407584205](https://github.com/lemgenda/star-eater-retro/actions/runs/50407584205) and PR CI [#50407599348](https://github.com/lemgenda/star-eater-retro/actions/runs/50407599348) passed on `cc1872f1ad02d39b3fb0f7fb5a85486a8159dc56`; merged at `0f6d817c063aa88a12bd2c35d84ca4f5b186e207`. |
| [#155](https://github.com/lemgenda/star-eater-retro/pull/155) | Boss-owned Cosmic Ray beam telegraph/live presenter regression: warning stroke/dashes/width and live violet glow/white core styling. Test-only. | Exact-head push/PR CI passed on `7b0b481c8a6c9305484d4b9d1b52ca80664827ad`; merged at `a0de45d504d05c42f23b99f9ce41d89c615661c3`. Merge-triggered cPanel [#50411612244](https://github.com/lemgenda/star-eater-retro/actions/runs/50411612244) and Pages [#50411612299](https://github.com/lemgenda/star-eater-retro/actions/runs/50411612299) passed. |
| [#156](https://github.com/lemgenda/star-eater-retro/pull/156) | Documentation-only attempt to record PR #155 and advance P1-A. Its merged file did not contain the intended reconciliation; superseded by this handover update. | Exact-head push CI [#50411754193](https://github.com/lemgenda/star-eater-retro/actions/runs/50411754193) and PR CI [#50411763236](https://github.com/lemgenda/star-eater-retro/actions/runs/50411763236) passed on `4864065f75fdd83c81784aeb4a8e55d17b5ccc47`; merged at `672e43671b85e894dc470a9acf9065ee7e63fa5d`. Merge-triggered cPanel [#50412868581](https://github.com/lemgenda/star-eater-retro/actions/runs/50412868581) and Pages [#50412868769](https://github.com/lemgenda/star-eater-retro/actions/runs/50412868769) passed. |
| [#157](https://github.com/lemgenda/star-eater-retro/pull/157) | Production runtime regression for boss-owned Cosmic Ray lifecycle: moving owner origin snapshots, smooth tracking during telegraph, and retirement after owner death. Test-only; no production behavior changed. | Exact-head push CI [#50411821144](https://github.com/lemgenda/star-eater-retro/actions/runs/50411821144) and PR CI [#50411830024](https://github.com/lemgenda/star-eater-retro/actions/runs/50411830024) passed on `cf3eaba3b94dff97078eb5e59b9a5b6155abb4ed`; merged at `3097fce7335b9c6bae2a1f034eb4d72929e9a9f7`. Merge-triggered cPanel [#50412914185](https://github.com/lemgenda/star-eater-retro/actions/runs/50412914185) and Pages [#50412914182](https://github.com/lemgenda/star-eater-retro/actions/runs/50412914182) passed.|
| [#158](https://github.com/lemgenda/star-eater-retro/pull/158) | Documentation-only reconciliation of PRs #155–#157 and correction of the stale current-main pointer. | Merged at `a0191abd6fc9256e92813e1a1ed2d287d6804c01`; cPanel [#50419820020](https://github.com/lemgenda/star-eater-retro/actions/runs/50419820020) and Pages [#50419819936](https://github.com/lemgenda/star-eater-retro/actions/runs/50419819936) passed. |
| [#159](https://github.com/lemgenda/star-eater-retro/pull/159) | Big Meteor split lifecycle regression plus production snapshot iteration fix: split children start moving on the next tick rather than during their creation tick. | Exact-head push CI [#50418649959](https://github.com/lemgenda/star-eater-retro/actions/runs/50418649959) and PR CI [#50418655531](https://github.com/lemgenda/star-eater-retro/actions/runs/50418655531) passed on `70b4b1612e84e49a77a240f97b2bfe5628ba9ecc`; merged at `7a47e406adbe29d6c097fd9d04b4a478d41ee250`. cPanel [#50419862135](https://github.com/lemgenda/star-eater-retro/actions/runs/50419862135) and Pages [#50419862214](https://github.com/lemgenda/star-eater-retro/actions/runs/50419862214) passed on the merge SHA. |
| [#160](https://github.com/lemgenda/star-eater-retro/pull/160) | Missile-guidance runtime regressions: configured turn-rate limiting, player retargeting, speed preservation, default 90°/s fallback, and shortest-arc steering across ±π. Test-only; no production behavior changed. | Exact-head push CI [#50420425012](https://github.com/lemgenda/star-eater-retro/actions/runs/50420425012) and PR CI [#50420436147](https://github.com/lemgenda/star-eater-retro/actions/runs/50420436147) passed on `ff80f4994911179796200214c47f0cc82a3f2f4d`; merged at `419c97d043d0c8b6026b778c63bd55a6997c769e`. cPanel [#50421164019](https://github.com/lemgenda/star-eater-retro/actions/runs/50421164019) and Pages [#50421164008](https://github.com/lemgenda/star-eater-retro/actions/runs/50421164008) passed. |
| [#161](https://github.com/lemgenda/star-eater-retro/pull/161) | Documentation-only handover update recording PR #158–#159 and a next step that was superseded by PR #160 before this documentation commit reached main. | Exact-head push CI [#50420548003](https://github.com/lemgenda/star-eater-retro/actions/runs/50420548003) and PR CI [#50420556967](https://github.com/lemgenda/star-eater-retro/actions/runs/50420556967) passed; merged at `2634d4f24b24a7e32052840784fdb5d9ebba74d5`. cPanel [#50421301154](https://github.com/lemgenda/star-eater-retro/actions/runs/50421301154) and Pages [#50421301030](https://github.com/lemgenda/star-eater-retro/actions/runs/50421301030) passed. This update supersedes its stale current-main pointer and next-session instruction. |
| [#162](https://github.com/lemgenda/star-eater-retro/pull/162) | Documentation-only reconciliation: corrects the stale PR #161 current-main pointer, records PR #160–#161, and sets Freeze projectile lifecycle as the next focused P1-A audit. | Exact-head push CI [#50421908277](https://github.com/lemgenda/star-eater-retro/actions/runs/50421908277) and PR CI [#50421914853](https://github.com/lemgenda/star-eater-retro/actions/runs/50421914853) passed; merged at `c75e1ddfe03223021a06b3aec4798cf2fc096ed4`. cPanel [#50422846429](https://github.com/lemgenda/star-eater-retro/actions/runs/50422846429) and Pages [#50422846533](https://github.com/lemgenda/star-eater-retro/actions/runs/50422846533) passed. |
| [#163](https://github.com/lemgenda/star-eater-retro/pull/163) | Production-runtime Freeze regressions for all five enemy projectile kinds: position/previous position, velocity, age, lifetime, and liveness pause; missile guidance and Big Meteor splitting resume after thaw. Test-only; no production behavior changed. | Exact-head push CI [#50421955975](https://github.com/lemgenda/star-eater-retro/actions/runs/50421955975) and PR CI [#50421966332](https://github.com/lemgenda/star-eater-retro/actions/runs/50421966332) passed on `bb4e48dae03c785fb49aad81296411464a9bc78d`; merged at `7e1982707a02cda882b562c64f8cf89de59c9a19`. cPanel [#50422881935](https://github.com/lemgenda/star-eater-retro/actions/runs/50422881935) and Pages [#50422882049](https://github.com/lemgenda/star-eater-retro/actions/runs/50422882049) passed.|
| [#164](https://github.com/lemgenda/star-eater-retro/pull/164) | Documentation-only handover reconciliation after PR #162/#163; advances the current-main pointer, records Freeze projectile coverage, and identifies active-beam cancellation as the next focused P1-A audit. | Exact-head push CI [#50423498100](https://github.com/lemgenda/star-eater-retro/actions/runs/50423498100) and PR CI [#50423504409](https://github.com/lemgenda/star-eater-retro/actions/runs/50423504409) passed on `cc5fc6789029ba856a06e4268cd6dfe9dce5673d`; merged at `e3040443af1324293932789d024477f9be76051b`. cPanel [#50426073071](https://github.com/lemgenda/star-eater-retro/actions/runs/50426073071) and Pages [#50426073120](https://github.com/lemgenda/star-eater-retro/actions/runs/50426073120) passed. |
| [#165](https://github.com/lemgenda/star-eater-retro/pull/165) | Production-runtime Freeze beam regressions: Green Star cancels an active regular enemy-owned beam and moves its attack into recovery; a boss-owned Cosmic Ray remains active while age and rotation advance at the configured 50% boss speed. Test-only; no production behavior changed. | Exact-head push CI [#50423571430](https://github.com/lemgenda/star-eater-retro/actions/runs/50423571430) and PR CI [#50423575091](https://github.com/lemgenda/star-eater-retro/actions/runs/50423575091) passed on `cff14ed90ae78358090c05c7b1e91fdf8911cb99`; merged at `491ab681039e3f7a6f0f911e98c554d55c77231b`. cPanel [#50426128647](https://github.com/lemgenda/star-eater-retro/actions/runs/50426128647) and Pages [#50426128762](https://github.com/lemgenda/star-eater-retro/actions/runs/50426128762) passed. |
| [#166](https://github.com/lemgenda/star-eater-retro/pull/166) | Documentation-only reconciliation after PRs #164–#165. | Exact-head push CI [#50428977168](https://github.com/lemgenda/star-eater-retro/actions/runs/50428977168) and PR CI [#50428981251](https://github.com/lemgenda/star-eater-retro/actions/runs/50428981251) passed on `bb6a8da067e23830dcf367c79c5141ec97871629`; merged at `d205830b200a504fbaf30efb7fada0b1b580d1fa`. cPanel [#50429841635](https://github.com/lemgenda/star-eater-retro/actions/runs/50429841635) and Pages [#50429841695](https://github.com/lemgenda/star-eater-retro/actions/runs/50429841695) passed. |
| [#167](https://github.com/lemgenda/star-eater-retro/pull/167) | Boss Freeze runtime parity: full configured Freeze duration; boss movement and attack scheduler at 50%; in-progress attacks preserved; boss-owned Black Hole pull and attack-linked eye lifetimes slowed; timer countdown moved after simulation systems with floating-point residue clamped. | Exact-head push CI [#50430494969](https://github.com/lemgenda/star-eater-retro/actions/runs/50430494969) and PR CI [#50430499364](https://github.com/lemgenda/star-eater-retro/actions/runs/50430499364) passed on `ba431ca21a0aebb0bd34b3b933af06b0aaffaec4`; merged at `18a840bb5c8326a589b0bae5fc83bb01853e65a1`. Merge-triggered Pages [#50431177440](https://github.com/lemgenda/star-eater-retro/actions/runs/50431177440) and cPanel [#50431177458](https://github.com/lemgenda/star-eater-retro/actions/runs/50431177458) passed on the merge SHA. |

PR #76 was closed unmerged as a superseded predecessor; it is not completed work.

## 6. Required GitHub workflow

1. Start from latest `main`; verify its SHA before branching.
2. Follow Section 4 strictly top to bottom. Do not start a later parent item while the current parent remains open.
3. Use one focused branch and one coherent audit/fix per PR where practical.
4. Make the smallest root-cause implementation and regression test together.
5. Check push CI and PR CI against the exact same latest head SHA.
6. On failure, inspect the failing job and relevant logs, identify the first actionable failure, fix it, push and rerun. A green run on an older SHA does not validate a newer commit.
7. Keep PRs open until the user explicitly merges. Never merge on the user's behalf.
8. After merge, verify the merge commit and merge-triggered cPanel/Pages runs against that exact SHA.
9. Update this document after every meaningful merge. Verify the merged document content on `main`; do not assume a documentation PR's intended changes persisted.
10. Update the top status, ordered checklist and register together. Remove superseded next-task instructions rather than appending contradictory history.
11. Report PR URL, branch, exact head SHA, exact-head CI results, merge SHA, deployment results and remaining blockers. Never report green from partial evidence.

## 7. Project references

- Repository: https://github.com/lemgenda/star-eater-retro
- Game design specification: `docs/game-design-spec.md`
- Shared ship presentation: [PR #54](https://github.com/lemgenda/star-eater-retro/pull/54)
- Shared mount geometry/rendering: [PR #55](https://github.com/lemgenda/star-eater-retro/pull/55)
- Sandbox/production appearance schema: [PR #56](https://github.com/lemgenda/star-eater-retro/pull/56)
- Retro hull painter: [PR #88](https://github.com/lemgenda/star-eater-retro/pull/88)
- Modern production progression runtime test: [PR #91](https://github.com/lemgenda/star-eater-retro/pull/91)
- Futuristic production progression-column runtime test: [PR #92](https://github.com/lemgenda/star-eater-retro/pull/92)
- Futuristic partial shield-opacity runtime test: [PR #93](https://github.com/lemgenda/star-eater-retro/pull/93)

## 8. Next-session instruction

Start from `main` at `18a840bb5c8326a589b0bae5fc83bb01853e65a1`. The next and only active task is **P1 / Workstream A / A1: complete the cross-style production/sandbox runtime audit for Retro, Modern and Futuristic**. Do not start A2 until A1 is closed. Do not start Workstream B, P2, P3 or P4 before the P1-A exit criteria are satisfied.

For A1, first inspect the current shared presentation contract, production adapter, sandbox adapter and actual rendering entry points. Build the production-versus-sandbox state matrix before making code changes. Identify and document each mismatch; then fix one mismatch at a time with focused tests. Do not infer visual equivalence from shared helpers or unit tests. No screenshot/pixel-diff or full browser visual sign-off is currently claimed.
