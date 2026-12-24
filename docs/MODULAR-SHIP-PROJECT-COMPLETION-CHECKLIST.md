# Completion Checklist

This is the only list of open work for the ships, the three visual styles, the
sandbox and their assets. The current state, the style contract and the rules
for evidence are in `docs/SHIP-ARCHITECTURE-HANDOVER.md`.

Baseline: `main` at `bf81063` (v0.54.5), reviewed 2026-12-24. Milestone state,
evidence and release readiness are summed up in
`docs/tracking/completion-report.md`.

A checked box means implemented or decided, with the evidence named in the item.
It does not imply visual sign-off. An empty box means that the item still needs
implementation, owner input or verification.

## 1. Order of work

Work through Section 2 from top to bottom. Finish and verify one parent item
before starting the next. Do not jump to a later item because it has an easier
isolated test or because a related PR was merged. Sections 3 and 4 follow.

| Item                             | State on 2026-12-24                  |
| -------------------------------- | ------------------------------------ |
| A1 Style audit, game and sandbox | In progress                          |
| A2 Visibility and colours        | Partly tested; visual review open    |
| A3 Animation and loading         | Partly tested; visual review open    |
| A4 Weapon art and placement      | Partly tested; visual review open    |
| A5 Beam origins                  | Partly tested; visual review open    |
| A6 Rank-10 sweep                 | Built; visual review open            |
| A7 Visual review of the game     | Not started; screenshots exist       |
| A8 Deployed loading and cache    | Live files verified; load tests open |

## 2. Workstream A: Game and sandbox runtime

### A1. Cross-style production/sandbox runtime audit

What still departs from the style contract:

- **Modern** draws ship modules, projectiles, beams, enemies, collectables and
  most gameplay effects through Canvas 2D; the contract requires SVG/Iconify or
  CSS for objects and HTML/CSS for effects. In production five effects are
  painted by the SVG effects layer (`modern-effects-layer.ts`). Two are
  owner-approved deviations: the purple wave and the boss glow. The ion ring,
  the boss transition ring and the wrecks are not approved, and the wrecks also
  embed a raster image (see P5). The sandbox remains on canvas.
- **Retro** paints the HUD values on a canvas over the semantic DOM HUD in
  production (`retro-hud-layer.ts`, PR #177). The sandbox telemetry is still a
  DOM overlay, and no visual review of the canvas HUD is recorded.
- **Futuristic** has prepared images on its HUD and dialogs, 23 collectables
  and four boss projectiles since v0.55.0, and explosions since v0.56.0, and
  enemy shots and beams since v0.57.0, and the player's own weapon effects
  since v0.59.0, without an owner review yet. 29 VFX files are not integrated,
  and the sandbox has no matching HUD.
- Image metadata, frame geometry, transparency and licences remain unverified
  for much of the Futuristic inventory.
- Full production/sandbox state parity and reviewed visual evidence across
  representative viewports remain outstanding.

In a sample of the browser-gate screenshots of 2026-12-23, Futuristic enemies
and collectables were hard to see against the dark background. This is an
observation for the review, not a measured contrast failure.

The dated A1 traces, the state matrix and the asset inspections are kept in
`docs/archive/ship-handover-2026-12-20.md`, Section 4. Their file counts are
historical.

- [ ] Complete a cross-style audit of actual production and sandbox output for
  Retro, Modern and Futuristic. Shared helpers reduce divergence but do not
  prove every runtime path is equivalent.
  - [x] PR #100: guard that Retro, Modern and Futuristic mount tables currently
    share identical module/engine anchors. This is a geometry invariant guard
    only; not a full runtime parity audit.
  - [x] Create the initial source-level production-versus-sandbox matrix for
    default/progression, movement/thrust, shield, weapon, damage/effect,
    style-switch and loading/fallback paths. This is a structural audit
    baseline, not completed runtime/visual parity evidence.
  - [ ] Complete every matrix cell with reproducible live state, production and
    sandbox observations, and browser-rendered evidence at representative
    viewport sizes.
  - [x] Trace the principal production and sandbox entry points and record
    confirmed contract mismatches above; detailed per-state tracing and visual
    review remain open.
  - [ ] Trace each remaining matrix case through both adapters to actual
    rendered output; identify additional bypass paths or different defaults.
- [x] Reconcile the asset manifest against the tracked Git tree: 710 files, 312
  of them Futuristic (manifest status: 167 active, 12 unused, 14 referenced by a
  stylesheet, 114 under review; 25 of the 114 are background tiles that the game
  loads). `tests/unit/asset-manifest.test.ts` fails on a missing, stale or
  resized file; the current totals are kept in `docs/assets/README.md`.
- [x] Correct the generic Futuristic registry test and adapter to map the five
  boss and 16 enemy WebP images to the logical IDs consumed by
  `data/bosses.json` and `data/enemies.json`; preserve full-colour artwork
  instead of applying a second gameplay tint.
- [x] Route the six Futuristic player/Xmas chassis sheets through the shared
  nested style-asset paths in production and sandbox, with focused source-path
  regression tests.
- [x] Align the Futuristic missing-sheet shield fallback to the shared
  production canvas `shield()` painter in sandbox; add a focused regression
  assertion. Browser-rendered comparison remains pending.
- [x] Extend the browser gate with a dedicated mocked-Ace build that selects
  Retro, Modern and Futuristic in the production style picker and captures
  gameplay at 1280×800 and 390×844. Capture sandbox workbench output at
  1440×1000 and 390×844 for Retro, Modern and Futuristic Comet. The initial gate
  passed exact-head CI on `99612ceefdb876716a2b679d431308b07ca0a5c9` (run
  [#50470169518](https://github.com/lemgenda/star-eater-retro/actions/runs/50470169518))
  and its initial screenshots were reviewed. Expanded rank/boss/retry browser
  fixtures passed exact-head CI on `d0e1fe743498a41301f8a6e3e0e7fe48f9708981`
  (run
  [#50496883439](https://github.com/lemgenda/star-eater-retro/actions/runs/50496883439));
  artifact `browser-gate-screenshots` (112 files, 24.9 MB) was reviewed. The
  review confirms the captured fixtures render and the corrected Futuristic
  shield remains behind the hull; it also confirms the shared HTML/DOM HUD
  persists in all three styles, including Futuristic, and therefore fails the
  approved HUD contracts. Full state-by-state visual sign-off remains open. The
  latest handover-only head `1f6d962ea04ba66a1fd44d573e0082a27d946017` also
  passed exact-head CI on run
  [#50499570424](https://github.com/lemgenda/star-eater-retro/actions/runs/50499570424);
  its 112-file screenshot artifact (24.86 MB) was downloaded and inspected as a
  contact sheet with full-resolution checks of representative gameplay captures.
  The subsequent source-audit commit `c9acdf3c76e8a4e295faad506ecaadf6c351f9b1`
  maps the unintegrated VFX effect families to their production presenter owners
  and candidate nested assets; exact-head CI run
  [#50511348364](https://github.com/lemgenda/star-eater-retro/actions/runs/50511348364)
  (#2310) passed `npm run validate:all` on that commit. This green run validates
  the audit/test baseline only; it does not resolve the recorded
  runtime/style-contract gaps. The latest Futuristic gameplay capture again
  shows the shared DOM HUD (score/level/resource rows, power controls and status
  panels) rather than prepared-image HUD elements. This confirms the known
  Futuristic HUD contract failure persists on the latest head; the new artifact
  does not close any previously open visual matrix cells.
- [x] Bring the integrated Futuristic payload under the recorded cap, or obtain
  explicit owner approval for a revised cap. The owner set 15 MiB on 2026-12-24;
  the 167 active files are 13.82 MiB. `tests/unit/futuristic-style.test.ts`
  enforces it.
- [x] Audit every raster image and repair the damaged ones, at the owner's
  request of 2026-12-24 (127 files, v0.57.0). The painted close button is gone
  from the main dialog window, which now frames the dialogs.
- [x] Replace the common dialog buttons by icon buttons in all three styles and
  give the dialogs a close button in the frame, at the owner's request of
  2026-12-24 (v0.58.0). Owner review of the look is open. Buttons without a
  matching icon, such as deleting an account, keep their text.
- [ ] Integrate the 103 Futuristic files that the game does not show yet (89 of
  the 114 under review, and 14 button images of seven icons without a control)
  into their intended production and sandbox rendering paths, with focused
  tests. 23 collectables and four boss projectiles are mapped since v0.55.0, and
  the shots and beams of all enemy colours since v0.57.0. Preserve base fallback
  only where an intentional exception is documented.
- [ ] Complete binary-level dimension, alpha/transparency, orientation and
  frame-layout inspection for the 312 Futuristic files. Dimensions and
  transparency of all 312 were measured on 2026-12-24. Frame counts are recorded
  for the 73 VFX files and unknown for the other 234, and none has a recorded
  licence.
- [ ] Complete source-resolution visual inspection of all 73 current VFX files
  (all measured on 2026-12-24; only the explosion strips were also viewed at
  full size); the prior review covered 47 files of an earlier tree. Preliminary
  classification: many explosion/projectile/boss effects are horizontal
  multi-stage strips; player `vfx_beam.webp.webp` is a multi-row beam atlas;
  several boss/enemy beam files are long beam textures rather than ordinary
  frame strips.
- [x] Review the new production rank screenshots and sandbox preset screenshots.
  This exposed a Futuristic composition defect: the sprite-backed shield row was
  drawn last and obscured the prepared hull. Move the shield row to the
  first/back-most position in `FUTURISTIC_SHEET_LAYER_ORDER` so the hull remains
  visible; add a browser-gate assertion that the shield row precedes the hull.
  The corrected rank 1/5/10 production captures in run #50496883439 were
  reviewed after the layer-order fix; the shield no longer obscures the hull in
  the captured states. Other viewport/state combinations remain open.
- [ ] Repair/re-export VFX assets before runtime integration: many strips
  visibly contain opaque coloured rectangular/line artifacts in areas expected
  to be transparent. Specific confirmed examples include Biohazard Titan
  acid/pod/cloud effects, Cosmic Horror black-hole/reality-warp/void-blast
  effects, Meteor Commander effects, all three Skull Reaper effects, The Machine
  effects, multiple enemy projectile variants and the organic explosion. This is
  a source-art integrity blocker, not a renderer fallback issue. Measured on
  2026-12-24 in all 73 current files: no sheet has an opaque background. In the
  strips at most 4 % of the pixels on a frame border are visible, so the finding
  belongs to the earlier tree. Close it when the other strips have been viewed.
- [ ] Correct VFX variant identity before mapping. The 2026-12-19 review found
  that `enemies/shooter/vfx/vfx_proj_pink.webp` contained the green projectile,
  that `vfx_proj_tieal.webp` was a white/blue starburst matching the player
  blaster art, and that the teal enemy beam had visible magenta strip artifacts.
  The misspelled file is no longer in the tree. Seen on
  2026-12-24: `vfx_proj_pink.webp` is a white/blue needle and
  `vfx_proj_teal.webp` is green, so the owner must say which file belongs to
  which enemy colour.
  Byte-identical VFX pairs remain and need the owner's confirmation
  (`docs/assets/asset-gaps.md`).
- [ ] Establish frame order, frame rate and runtime role for each VFX sheet.
  Frame rectangles were measured on 2026-12-24: strips have six square frames,
  beam sheets ten rows of 256 x 128. Fire and plasma explosions are done
  (`js/modules/render/blast-presenter.ts`).
- [x] Visually inspect the nine Futuristic HUD atlases. The atlas set includes a
  clean transparent frame strip, but several general/game/dialog sheets visibly
  carry a grey textured backplate, and labeled reference variants bake
  descriptive text into the pixels; the empty/fillings sheets are not
  individually isolated production sprites.
- [ ] Use the 72 HUD elements in `futuristic/hud/hud-elements/` (added in
  v0.54.0) instead of slicing the grey-backed atlases; five uncut sheets stay in
  `hud/uncut/` as source art. Keep baked labels out of production UI, and map
  every required HUD/control surface and responsive state. Since v0.55.0 the
  game uses 35 of them (`css/components/hud-futuristic.css`), reviewed by the
  agent at 1280, 768, 390 and 320 px. Version 0.61.0 rebuilds the campaign HUD
  as the owner marked it on 2026-12-24 and uses 41; v0.62.0 does the same for
  Endless and uses 44. Open: owner review of the Endless HUD and the sandbox HUD.
- [x] Visually inspect representative background families: the untiled
  galaxy/space maps are full-scene backgrounds; the central/extension tiles and
  planet/star parallax tiles are separate full-square background layers; the two
  galaxy-object sheets are spawnable-object atlases.
- [x] Visually inspect representative extras atlases: `resources.png` and
  `selectors.png` are 3×3 icon/selector grids; `ships-fraction-a.png` is a 3×3
  ship/station grid. These sheets visibly retain a grey textured backplate
  around the artwork and are not clean transparent individual sprites as
  currently exported.
- [ ] Verify edge continuity for the central/extension and parallax tiles,
  define scroll speeds/blend order and choose which scene maps belong to which
  level/sector.
- [x] Replace the two grey-backed spawnable-object atlases: since v0.54.0 each
  style has 18 single transparent objects in `background/spawnable-objects/`,
  drawn by `js/modules/ui/parallax.ts`. The `extras` atlases (resources,
  selectors, ships) are no longer in the tree.
- [ ] Inspect the remaining backgrounds visually and map their intended gameplay
  roles and responsive/runtime loading rules.
- [ ] Verify provenance/licensing for all 312 Futuristic files (184
  owner-confirmed origin, 112 unverified; none has a recorded licence) and
  confirm the duplicate files with the owner; metadata inspection is not licence
  clearance.
- [ ] Record each remaining mismatch with reproducible state, expected output,
  observed output and owning module; fix each mismatch with focused regression
  coverage.
- [ ] Verify actual game and sandbox rendering in browser for each style and
  representative viewport sizes. Keep visual observations separate from
  automated assertions.
- [ ] Close only after all three styles have a reviewed comparison record and
  all identified discrepancies are fixed or explicitly accepted as intentional.

### A2. Component visibility and tint/colour mapping

- [ ] Verify component visibility and tint/colour mapping across all styles and
  all six ship components, including decal and engine-glow behaviour where
  applicable.
  - [x] PR #101: production Retro/Modern attached-component tint assertions and
    sandbox shared-contract integration guards.
  - [x] PR #103: Futuristic sheet visibility gates across six canonical designs,
    including projectile/beam gates and sprite-vs-CSS shield behavior.
  - [x] PR #104: production variation/progression draw assertions for engine
    glow, engine, beam weapon, projectile weapon, Ion Core, shield and all ten
    Retro hull detail ranks.
  - [ ] Verify every component's visible/hidden state and tint/colour mapping in
    actual production and sandbox output for all three styles.
  - [ ] Verify Modern hull/decal independence, Retro hull tint and applicable
    attached-component tint, and Futuristic preset/rank-specific decal and
    engine-glow treatment.
  - [ ] Close only with a complete style × component × visibility/colour
    evidence matrix and browser-rendered review.

### A3. Animation, presentation and lifecycle

- [ ] Verify animation/presentation behavior and lifecycle (including
  loading/fallback states) in the actual game and sandbox.
  - [x] PR #105: production Futuristic sheet-loader concurrent-load
    deduplication, successful-result caching and retry after decode failure.
  - [x] PR #106: PlayerPainter request-guard correction so transient decode
    failures can be retried while the failed design remains selected.
  - [x] PR #107: production Futuristic temporary fallback-to-processed-sheet
    transition.
  - [x] PR #109: focused sandbox bundled-sheet transient load failure, bounded
    retry, processed-sheet recovery and continued animation-frame coverage.
  - [ ] Complete cross-design and permanent-failure coverage for production and
    sandbox, including fallback persistence, retry exhaustion, design switching
    during load and recovery after failure.
  - [ ] Review actual browser-rendered loading, fallback, animation and recovery
    states in game and sandbox.
  - [ ] Keep the parent item open until the lifecycle matrix and visual review
    are complete.

### A4. Mounted projectile and beam artwork/placement

- [ ] Verify mounted projectile and beam weapon artwork/placement across styles
  and presets, including Futuristic sheet cells against configured mount
  anchors.
  - [x] PR #111: closes the specific Futuristic active-mount centroid mismatch
    in production and sandbox, with unit and Playwright anchor-shift coverage.
  - [x] PR #98: verifies actual StarBlaster projectile spawn progression and
    configured origins (centre nose; inner-wing pair; then pair plus centre
    nose).
  - [ ] Verify every active weapon mount, artwork cell, orientation, scale and
    offset across Retro, Modern and all Futuristic presets.
  - [ ] Verify configured mount anchors against actual rendered artwork
    bounds/centroids, not only configured coordinates.
  - [ ] Review representative firing states in the actual game and sandbox;
    record any intentional style-specific differences.

### A5. Beam progression origin and mount selection

- [ ] Complete the beam progression origin and mount-selection audit across
  actual gameplay styles/presets. Simulation has no visual-style field and
  resolves gameplay beam mounts from the canonical Retro table; the shared
  appearance contract currently requires identical mount geometry across Retro,
  Modern and Futuristic.
  - [x] PR #113: fires starter nose and rank-8 dual wing beams at rotated
    headings and compares actual arena-space segment origins with configured
    mount points for every supported style.
  - [ ] Verify all supported gameplay progression ranks, style switching and
    Futuristic preset presentation against the shared mount contract.
  - [ ] Review actual rendered segment origins and mounts; PR #113 does not
    provide screenshot/pixel-diff evidence or artistic visual sign-off.
  - [ ] Do not introduce per-preset simulation geometry unless the design/schema
    is deliberately changed.

### A6. Rank-10 power-down sweep visual review

- [x] PR #97 implements the production rank-10 visual-only power-down: two wing
  beams sweep symmetrically in opposite directions toward the rear at 100°/s for
  one second; no damage or energy use; Reduced Motion fades in place.
- [ ] Perform in-game visual review of the rank-10 power-down sweep. Automated
  lifecycle tests are not visual sign-off.
- [ ] Verify the same presentation remains correct at representative viewport
  sizes and with Reduced Motion enabled.

### A7. Actual game-output visual review

- [ ] Perform visual review of actual game output at representative sizes and
  states. Existing unit/DOM/browser tests are not screenshot/pixel-diff
  sign-off.
- [ ] Review Retro, Modern and Futuristic in the live game, including
  representative hull/component ranks, shield states, thrust, weapons,
  damage/effects, loading/fallback and style switching.
- [ ] Record viewport, style/preset, progression state, expected result,
  observed result and disposition for each review case.
- [ ] Keep this separate from sandbox review and automated test results.

### A8. Deployed asset loading/cache verification

- [ ] Revisit production deployed asset loading/cache behavior and decide
  whether an independent deployment/CDN smoke test is required.
  - [x] 2026-12-23, v0.54.2 on `https://www.lemgenda.hr/merry-fucking-xmas/`:
    all 474 public files matched the `deploy` branch build `3b98987` byte for
    byte, and the five root pages opened in Chromium without a failed file
    request.
  - [x] Same check, response headers of one file per type: HTML `no-store`;
    hashed JavaScript and fonts `max-age=2592000, immutable`; hashed images
    `max-age=31536000, immutable`; Opus audio `max-age=3600` and not stored by
    the CDN.
  - [ ] Measure a cold-cache load against a repeat load, and recovery after a
    failed request.
  - [ ] Decide whether hashed audio should be cached like the other hashed
    files.
- [ ] PR #73 establishes repository asset paths and exercised loaders; it is not
  independent CDN cache verification.
- [ ] If required, verify deployed asset URLs, content types, cache
  headers/versioning, cold-cache load, repeat load and recovery after a failed
  request on the production path. Record exact URL and observed response
  evidence.
- [ ] Close as not required only with a documented reason and explicit
  acceptance; do not mark complete merely because deployment workflows passed.

### A9. Cross-cutting P1-A runtime and weapon regressions already covered

These are completed focused regression scopes, not substitutes for A1–A8 or a
reason to reorder them:

- [x] PR #95: production Nose Beam clipping/first-blocker behavior,
  enemy-projectile clearing, configured origins and weapon presentation
  replacement.
- [x] PR #96: sandbox beam preview mounts, reach growth, first-drone clipping
  and enemy-projectile clearing; sandbox has no environmental obstacle entities,
  so obstacle occlusion is not claimed there by this PR.
- [x] PR #98: actual StarBlaster projectile spawn progression, ammo/mastery
  accounting and volley cap.
- [x] PR #115: focused enemy projectile/beam fire-path and presenter regressions
  across styles; does not cover every enemy effect or pixel parity.
- [x] PR #117: focused Ion Pulse lifecycle and enemy interaction paths, with
  sandbox parity/source-contract coverage.
- [x] PRs #118, #121 and #122: production environmental beam occlusion, shared
  geometry and sandbox obstacle controls, plus multiple-blocker/transition
  regressions.
- [x] PRs #125, #127, #129 and #130: focused swept projectile/beam contact,
  moving/rotating beam geometry and active-window boundaries.
- [x] PR #133: hostile projectile sweeps against the player's extending/moving
  Nose Beam.
- [x] PRs #136, #138 and #141: focused moving-hazard contact and active-window
  damage regressions.
- [x] PRs #143 and #145: Nose Beam blocker ordering, boss vulnerability and
  boss-blocker death/target advancement.
- [x] PR #147: dual wing-emitter damage and energy accounting. Same-target
  overlap stacking remains unspecified.
- [x] PRs #148 and #149: Nose Beam exposure/partial-energy timing and
  sweep-duration boundary.
- [x] PR #152: Black Hole telegraph/live presenter correction.
- [x] PR #153 and #155: boss-hazard and Cosmic Ray presentation regressions.
- [x] PR #157: boss-owned Cosmic Ray owner-following, telegraph tracking and
  owner-death retirement.
- [x] PR #159: Big Meteor split lifecycle and next-tick child movement.
- [x] PR #160: missile guidance turn-rate, retargeting, speed and shortest-arc
  regressions.
- [x] PR #163: all five in-flight enemy projectile kinds freeze/resume
  correctly, including missile steering and Big Meteor split deferral.
- [x] PR #165: Green Star cancels a regular enemy-owned beam; boss-owned Cosmic
  Ray remains active and advances at 50% boss speed.
- [x] PR #167: boss Freeze duration, 50% movement/scheduler, preserved
  in-progress attack, Black Hole pull and eye lifetime scaling. The exact scope
  is in `docs/archive/ship-handover-2026-12-20.md`, Section 1.

**Exit criteria for Workstream A:** A1–A8 are either completed with their stated
evidence or explicitly accepted as not applicable; all identified runtime
mismatches are resolved; actual game and sandbox visual reviews are recorded;
same-target dual-wing beam overlap policy is decided by the product/design owner
or explicitly left out of scope with no invented behavior. Only then may
Workstream B begin.

### Workstream B: Appearance and workbench round-trip

Blocked until Workstream A closes.

- [ ] Audit every production appearance field against sandbox import, export,
  local save/restore and downloadable workbench-config import/export. Verify
  unknown/older optional fields and defaults without resetting unrelated
  settings.
- [x] PRs #82 and #85: independent hull/shield orientation persistence and
  asymmetric mount-table round-trips through production appearance and local
  browser persistence.
- [x] PR #86: downloadable workbench-config asymmetric mount-table round-trip.
- [ ] Verify remaining asset assignments and per-preset mapper settings survive
  all round-trip paths.
- [ ] Reconcile stale workbench/art documentation against the actual shared
  schema and runtime loader. `docs/architecture/ship-workbench.md` (v0.54.2) and
  the Futuristic section of `docs/assets/asset-generation-briefs.md`
  (2026-12-23) now describe the current one-top-down-WebP-sheet-per-design
  structure (six rows × ten tiers) and the canonical design IDs/aliases; the
  three-view PNG instructions are gone. Before marking complete, verify every
  remaining statement against `shared/ship-appearance.ts`,
  `js/modules/render/futuristic-ship-sheets.ts` and the sandbox.
- [ ] Verify custom uploaded image assignments after import. Workbench JSON
  stores filenames/assignments, not image binary data; confirm the UI clearly
  requires the custom files to be uploaded again and that re-uploaded files
  reconnect to the intended assignments without resetting unrelated settings.
- [ ] Verify all five standard Futuristic designs plus seasonal Santa through
  selection, save/restore, import/export and style switching. Do not infer Santa
  coverage from tests that enumerate only standard presets.

### P2: Visual and gameplay-facing verification

Deferred until Workstreams A and B close.

- [ ] **Retro:** confirm complete in-game hull colour application; CSS shield
  thickness against base HP/upgrade/depletion; shield-off/depleted/zero-capacity
  visuals and damage routing; full beam/Ion Pulse progression; remaining enemy
  effects.
- [ ] **Retro HUD conformance:** audit every HUD surface and draw it on canvas
  wherever practical (icons, meters, counters, panels and decorative UI). Retain
  HTML/CSS only where required for semantic/accessibility behavior, text input,
  keyboard operation or robust controls; verify the result still has the
  pixelated arcade aesthetic.
- [ ] **Modern:** review independent hull/decal colour and decal visibility
  in-game; shield/projectile colour and brightness; complete laser/Ion Pulse
  progression; component progression and mounts.
- [ ] **Modern no-image conformance:** inventory all Modern ship, object,
  collectable, badge, background, HUD and effect rendering. Replace or remove
  any raster/prepared-image dependency; ship components and game objects must
  use Iconify SVG or pure CSS, and effects must use HTML/CSS only. Verify no
  gradients and no image fallback path remains. Existing raster assets are not
  grandfathered in by the older asset brief. The approved background WebP tiles
  and galaxy objects are the only exception.
- [ ] **Futuristic:** verify mounted projectile/beam artwork; decal and
  engine-glow tint/variation; seasonal Santa in-game; confirm obsolete
  three-view assets are not loaded.
- [ ] **Futuristic HUD coverage:** inventory every HUD and modal element,
  including buttons, meters, counters, panels and modal controls; verify each
  has the required prepared-image treatment in all relevant states and layouts.
  Background-only image coverage does not satisfy this requirement.
- [ ] **Futuristic effects:** use prepared WebP sheets for major/complex
  effects; small transient effects may remain CSS/code-generated. Review actual
  output and do not commission sheets for exempt transient effects without a
  demonstrated visual need.
- [ ] **Animation/cut-scene conformance:** verify all three styles keep
  animations and cut-scenes gameplay-like while using their own rendering
  technologies.
- [ ] Verify changing ship style/design does not alter hitboxes, weapon balance,
  score bounds or simulation state; presentation-only differences must remain
  presentation-only.
- [ ] Do not start until Workstreams A and B are closed.

### P3: Sandbox controls and asset tooling

Deferred.

- [ ] Re-test Bot tab controls: bot HP, shield HP/capacity, shield
  enable/disable, projectile damage, beam DPS and Ion Pulse damage.
- [ ] Verify shield-first damage routing, overflow to hull, disabled/depleted
  shield behavior and zero-capacity edge cases.
- [ ] Verify shield visuals respond to HP and upgrade level for each relevant
  style.
- [ ] Verify sandbox settings change actual preview/effects, not only displayed
  controls.
- [ ] Confirm shared production schema, geometry and presentation logic remain
  authoritative.
- [ ] Audit Asset Mapper layout: remove “Pick folder/files” and “Download
  PNG/Export SVG”; place three Export buttons on one row; put Import/Reset
  below; remove explanatory help text while preserving required behavior.
- [ ] Check desktop/mobile sandbox control and preview layouts.
- [ ] Verify custom uploaded image assignments after importing workbench JSON;
  JSON does not contain the image bytes, so test the documented re-upload/relink
  workflow and its failure messaging.
- [ ] Recheck browser console and long `requestIdleCallback` tasks after
  incremental image/sheet processing changes. Treat this as a performance
  investigation; do not claim a regression without measured evidence.

### P4: Regression and release gates

Deferred. These gates also apply to every release until then.

- [ ] Run complete CI on exact latest PR head; inspect failed job logs and fix
  root causes.
- [ ] Confirm type-check, lint, unit, DOM, build and browser validation stages
  pass where included.
- [ ] Report source-contract, production runtime, sandbox browser, visual review
  and deployment smoke evidence separately.
- [ ] Regression-test saved appearance, profile API/database compatibility and
  progression persistence after appearance changes.
- [ ] Regression-test gameplay controls, movement, weapon firing and shield/hull
  damage after renderer changes.
- [ ] Confirm measured coverage remains at or above the established 91.05%
  baseline; if the baseline is no longer applicable, record the current baseline
  and rationale rather than silently changing the threshold. Measured on
  v0.54.2: 90.14% of lines, which is below that baseline. The enforced gate is
  80% (`vite.config.ts`).
- [ ] Browser-test desktop, tablet and mobile layouts; inspect console errors,
  failed network requests and relevant asset responses.
- [ ] After deployment, verify real account access for each tier, saved
  style/design preferences, all styles, and server-side profile persistence.
  Workflow success and integration tests alone do not prove this production
  smoke test.
- [ ] Verify the complete Futuristic art pack remains under 15 MiB and record
  the actual production sheet payload/transfer size. The folder is 26.46 MiB on
  2026-12-24; see the A1 payload item for the part the game loads.
- [ ] Update changelog/release notes if an established destination is
  identified; do not create an arbitrary release-note destination just to close
  this item.
- [ ] Record deferred issues explicitly. Performance warnings remain deferred
  unless reproducible blockers.
- [ ] Verify merge-triggered cPanel and GitHub Pages workflows complete on the
  actual merge commit.

### P5: Art delivery, licensing and owner decisions

Deferred; it must not interrupt the order of Workstream A.

#### Style assets and older briefs

The older Modern M-1 through M-5 briefs prescribe image assets or image-sheet
effects and are superseded wherever they conflict with the definitive style
contract in `docs/SHIP-ARCHITECTURE-HANDOVER.md`, Section 2. They are **not**
approval to generate Modern raster art.

- [ ] **Modern M-1 (redefined):** replace the proposed five raster ship-layer
  families with Iconify SVG or pure-CSS ship-component rendering and ten
  progression variations where the design requires them. No additional images.
- [ ] **Modern M-2 (superseded):** do not generate the proposed arena background
  images. The approved background WebP tiles and galaxy objects are the Modern
  background; the exception does not extend to other images.
- [ ] **Modern M-3 (superseded):** do not generate explosion flipbooks.
  Implement Modern effects with HTML/CSS only.
- [x] **Modern M-4 (redefined):** audit all 23 collectable kinds in the current
  registry (`collectables.kinds` in `data/game.json`) and ensure each Modern
  rendering is Iconify SVG or pure CSS; no raster artwork. The historical M-4
  brief of 2026-12-14 covered only the 17 icons drawn in this repository. Done
  in v0.60.0: all 23 kinds are solid Iconify SVGs chosen by the owner
  (`tests/dom/presentation-styles.test.ts`).
- [ ] **Modern M-5 (redefined):** audit achievement badges and ensure Modern
  presentation uses Iconify SVG or pure CSS; no raster artwork.
- [ ] **Modern existing-asset migration:** the former 32-file WebP sprite pack
  is no longer in the tree and `asset-registry.ts` loads no Modern raster
  sprite. The Modern folder now holds 117 SVG and 42 WebP files; the WebP files
  are the approved background tiles and galaxy objects, which stay (see "Modern
  WebP backgrounds" below). Remove or replace every other raster-image
  dependency that violates the approved contract, including the rasterised wreck
  sprite, and update the manifest, style-asset matrix and relevant documentation
  to reflect the SVG/CSS implementation. Do not mark this complete until runtime
  references and browser output are verified.
- [ ] **Futuristic F-4 (conditional):** review major/complex explosion
  presentation. Commission WebP sheets only if the actual output has a
  demonstrated gap; small transient effects may remain CSS/code-generated.
- [ ] **Futuristic F-5 (conditional):** review shield, Ion Pulse, beam-start and
  hit effects. Major/complex effects may use WebP sheets; small transient
  effects may remain CSS/code-generated. Add art only for demonstrated gaps.
- [ ] **Futuristic F-6 (optional):** decide whether the CSS starfield/code grid
  needs a dedicated arena background after reviewing actual gameplay output;
  this is separate from the mandatory prepared-image HUD.
- [ ] **Futuristic HUD asset coverage:** inventory and provide prepared-image
  coverage for every HUD element, including buttons, meters, counters, panels
  and modal controls. Include all required visual states and responsive/layout
  variants identified during implementation; a background-only treatment is
  insufficient.

The Futuristic F-1 hull designs (five standard designs and Santa), the F-2
six-row modular sheets and the F-3 boss and enemy sprites (21 files; the earlier
49-file set was removed in commit `60775342`) are already integrated. Their
outstanding owner visual/mount review is tracked in A1, A2, A4 and A7; do not
reopen their implementation as if the assets were absent.

### Asset provenance and sound decisions

- [ ] Resolve licensing for the **25 logical recorded sound effects (75 encoded
  files across Opus, M4A and MP3)**. Origin: the owner confirmed on 2026-12-22
  that ChatGPT generated them; no generation record exists. Licence: none
  recorded, so the manifest keeps `needs-licence`. Record evidence and any
  required legal-page attribution, or replace the recordings.
- [ ] Resolve licensing for the **32 referenced achievement badge SVGs**.
  Origin: the owner confirmed the Game-icons.net Space group; no single icon has
  been matched to its source page. Licence: none recorded. The site publishes
  its icons under CC BY 3.0, which asks for author credit, and the public pages
  do not credit it today. Match each icon and record its author, licence and
  attribution, or replace it with a project-owned icon; update manifest status
  only with evidence.
- [ ] Obtain the owner's origin statement for the **162 images added on
  2026-12-23** (112 Futuristic, 32 Modern and 18 Retro, listed in
  `docs/assets/asset-provenance.json`); 54 of them, the space objects, are
  already shown in the game. Do not infer an origin.
- [ ] Establish source and licence for the 312 Futuristic and 161 Modern style
  files, or replace uncleared assets. The figures per status are in
  `docs/assets/asset-licensing.md`.
- [ ] Reconcile the legacy checklist's separate reference to **seven synth-only
  sound recordings** with the current 25-recording inventory. Establish whether
  these are a distinct requirement or stale wording before
  commissioning/replacing anything; do not count them as seven additional assets
  without evidence.
- [ ] Record the owner's decisions and supporting evidence in the asset
  licensing/inventory documentation; a manifest flag or an unverified assumption
  is not licence clearance.

#### Open gameplay, presentation and product-owner decisions

- [x] **D-07 instrumentation:** the scripted bot can target and fire an unlocked
  Nose Beam; telemetry records actual weapon-fire events and includes controlled
  Nose Beam and Shield Regulator measurement fixtures.
- [ ] **D-07 balance:** review representative natural-play telemetry to confirm
  mastery thresholds and realistic play-time estimates. Existing controlled
  telemetry fixtures validate measurement only, not natural unlock time or
  long-term balance.
- [ ] **Mount marks A–F:** approve the final artwork mount marks or provide
  revised coordinates; reconcile approved artwork with configured mount anchors
  and visual review in A4/A5.
- [x] **Dual Laser wing-beam origin:** resolved in PR #95. `beamSegments` in
  `js/modules/weapons/nose-beam.ts` starts the wing beams at the `wingTipLasers`
  mounts (mark E), so the hit positions follow the mounts.
- [x] **Shield colour rule:** settled by proposal P-17, which the owner approved
  on 2026-12-13 (`docs/game-design-spec.md`, Sections 20.8 and 20.9): hull
  colour with a light core rim. `LAYER_COLOUR.shield` in
  `shared/ship-presentation.ts` is `hull`. The Futuristic designs draw their own
  shield art.
- [x] **Additional blaster mounts:** they fire. The owner's milestones
  (`docs/game-design-spec.md`, Section 20.5) add the inner-wing blasters at
  projectile damage rank 3 and the third nose blaster at rank 10; `firingMounts`
  in `js/modules/weapons/star-blaster.ts` starts one projectile per active mount
  in Endless Mode, and one volley uses one unit of ammunition. PR #98 built and
  tested it. The Campaign keeps the nose mount only.
- [ ] **Additional blaster balance:** confirm the balance and the score bounds
  of the two- and three-shot volleys. PR #98 kept full damage per projectile,
  and no owner decision on that is on record.
- [x] **Modern purple wave and boss glow in SVG:** the contract says HTML/CSS
  only; the owner accepted these two effects as SVG deviations on 2026-12-22.
- [ ] **Modern ion ring and boss transition ring in SVG:** both are built in the
  SVG effects layer, but no owner approval is on record. Approve them or move
  them to HTML/CSS.
- [ ] **Modern boss wreck effect:** the SVG effects layer also shows the wrecks.
  No owner approval is on record; this is separate from the two rings.
- [ ] **Modern wreck artwork:** each wreck embeds a raster picture.
  `SpriteCache` draws the boss sprite on a canvas and `toDataURL()` puts it in
  the SVG. The contract allows no raster effects and the approved WebP exception
  does not cover it, so approving the SVG layer would not settle it.
- [ ] **Retro background:** no replacement tiles and no new background are
  approved. Keep the existing files (24 WebP tiles and 18 space objects) until
  the owner supplies or approves a replacement. Their use, origin and review are
  recorded in `docs/assets/asset-usage-map.md`.
- [ ] **Futuristic3D.jpg reference:** locate the intended reference or formally
  accept the supplied replacement reference sheets; do not treat a missing
  reference as an implementation defect if the replacements are approved.
- [ ] **Retro fractional pixel scaling and Exo 2 fallback:** review fractional
  scaling in Retro and the Exo 2 font fallback in Modern/Futuristic; record
  accepted behaviour or a reproducible defect before changing rendering/font
  logic.
- [ ] **Dual wing-beam same-target overlap:** the design specification does not
  define whether overlapping wing-beam hits on one target stack. Today each beam
  burns its own first target, so two beams on one target both deal damage
  (`burn` in `nose-beam.ts`). Obtain an explicit design decision or document the
  accepted policy; do not invent damage semantics.
- [x] **Modern WebP backgrounds:** approved exception, confirmed by the owner on
  2026-12-23. The Modern background WebP tiles and galaxy objects (42 files) are
  permitted; no other Modern artwork is. The comment in
  `css/components/starfield.css` agrees.
- [x] **Futuristic art-pack budget:** 15 MiB for the files in use, set by the
  owner on 2026-12-24.

## 3. Sandbox, accounts and production checks

### Sandbox and preset configuration

- [x] Keep Hull/Base Colour and Decal Colour hidden in Futuristic 3D.
- [x] Show Hull/Base Colour and Decal Colour in Retro and Modern 2D.
- [x] Show 3D Chassis Preset only in Futuristic 3D.
- [x] Save Sheet Orientation and other sandbox settings independently per
  preset.
- [x] Apply Sheet Orientation to the hull element only.
- [x] Rotate the Futuristic Black (now Shadow) shield sprite by 180 degrees
  without rotating the hull.
- [x] Guard imported/incomplete sprite-sheet state so missing cell centres do
  not crash rendering.
- [x] Playwright browser gate verifies visibility rules and the presets,
  including the bundled sheets. The older names White, Black, Blue and Cherry
  are aliases of Hunter, Shadow, Comet and Striker.
- [x] Playwright browser gate verifies export/import/reset, preset switching,
  and reload persistence.
- [ ] Verify custom uploaded images after import; exported JSON stores
  filenames/assignments, not image binary data, so custom images must be
  uploaded again.
- [ ] Recheck the console for long `requestIdleCallback` tasks after the
  incremental processing changes.

### Admin configuration and behavior showrooms (supporting Sandbox work)

These tools must use production data, movement/attack strategies, renderers and
validated configuration contracts. They are audit instruments, not substitutes
for production browser verification.

- [ ] Futuristic ship editor: for each production player ship except Santa,
  allow admins to position individual modules and edit the back-to-front layer
  order; preview every change against the real production renderer.
- [ ] Keep presentation offsets/order separate from combat mount coordinates:
  the existing mount contract is used for physical weapon/beam origins, so
  visual alignment must not silently change hit positions, balance or
  simulation.
- [x] Futuristic ship editor: choose blaster, beam and Ion Burst VFX from
  `assets/images/styles/futuristic/ships/vfx/`. Done in v0.59.0: the Hangar
  saves the choice in the player's profile, and the sandbox offers the same
  effects from the same modules. Effects that enemies use are not offered.
- [ ] Reconcile the VFX asset layout (the selectors of v0.59.0 read `ships/vfx/`
  only; `ships/player/vfx/` is unused): player VFX
  currently sit under `ships/player/vfx/`, while shared beam and ion-burst
  libraries sit under `ships/vfx/`; inspect and correct the `vfx_beam.webp.webp`
  double-extension filename without breaking references.
- [x] Keep Santa ship settings outside the editable player-ship VFX selector; do
  not silently inherit or overwrite its seasonal configuration. Done in v0.59.0
  (`SANTA_WEAPONS` in `shared/weapon-loadout.ts`).
- [ ] Boss showroom: select every boss, select each configured phase, trigger
  each phase-eligible attack individually, and demonstrate the production
  movement and attack patterns. Render it in Retro, Modern and Futuristic using
  each theme's actual presentation path.
- [ ] Enemy showroom: select every enemy variant and demonstrate its production
  movement and attack state machine in all three themes.
- [ ] Staff Tools: add a Sandbox launch control visible to authenticated staff
  after MFA; open the Sandbox in a new tab. Permit preview access to staff, but
  enforce admin authorization server-side for production configuration writes.
- [ ] Production configuration save: validate the complete schema and asset
  references, record actor/version/time in an audit trail, and preserve a
  recoverable prior version. A browser-local save or JSON download alone does
  not update production configuration.
- [ ] Game-interface file links: audit all links to manuals, specifications,
  downloadable files and other external documents; open those in a new tab with
  safe opener isolation. Keep ordinary in-app navigation in the current tab.
- [x] Main game interface: Manual and Game specification links now open in a new
  tab with `rel="noopener"`.

### Account access and persistence

- [x] Tourist: Retro only (covered by style-access and style-picker tests).
- [x] Pilot: Retro and Modern; Modern decal customisation available (covered by
  style-access and ship-colour-picker tests).
- [x] Ace and Moderator: all styles; the fixed-design selector is available to
  accounts with `styleFuturistic` access (Ace, Moderator and Admin).
- [x] Unit and integration tests cover server-side tier rejection and client
  fallback for unauthorised style selections.
- [x] Unit tests cover signed-out device preference and signed-in profile
  preference.
- [x] Integration tests verify the saved Futuristic design survives a fresh
  sign-in; browser/device refresh and cross-device verification remain release
  checks.
- [x] Unit/integration tests cover style fallback when access is
  revoked/restored and safe fallback for unknown saved style/design IDs.

### Production ship rendering and gameplay

- [ ] Visual smoke-test Retro and Modern.
- [ ] Visual smoke-test all Futuristic designs: Comet, Hunter, Shadow, Striker,
  Thunder and the seasonal Santa. (The older list named four designs under their
  alias names.)
- [ ] Verify all six Futuristic sprite-sheet rows, all ten upgrade tiers, and
  correct layer/mount alignment. (The banked left and right views were removed
  with the one-sheet-per-design structure and must not return.)
- [ ] Verify upgrades, weapon states, shield, Ion Pulse, exhaust, damage
  effects, and reduced-motion behaviour.
- [ ] Verify ship-style changes do not alter hitboxes, weapon balance, score
  bounds, or simulation state.
- [ ] Confirm mount positions A-F against approved final artwork.

### Remaining production art

The older raster briefs for Modern (M-1 to M-5) are superseded; P5 holds their
redefined form. Add every delivered asset to the manifest and the style matrix
in the same change.

- [ ] Complete Retro ship-layer artwork. The contract asks for pixel art drawn
  on the canvas, not image files.
- [ ] Replace or clear the seven synth-only sound recordings if approved
  style-specific sound recordings are still required.
- [ ] F-4 to F-6 and the HUD: see P5.

### Asset inventory

- [x] Reconcile the asset inventory README totals with the current manifest (710
  entries; 580 without a recorded licence).
- [x] Add tests that keep every unrecorded licence flagged for owner review.
- [x] Review all 31 `adapt` entries and the manifest's `unused`, `duplicate` and
  `referenced` groups against current code; the two unused entries are font
  licence texts and the duplicate is the HUD top-star SVG.
- [x] Regenerate the detailed asset catalogue from the current manifest and
  refresh the usage map.
- [ ] Record owner decisions and supporting licence/source evidence for every
  flagged group; do not mark assets cleared based on assumptions.

### Validation and release

- [x] Full validation of v0.54.2 before its merge (2026-12-23): 1,195 tests
  passed and 1 todo, 90.14% line coverage, 28 of 28 browser scenarios, W3C,
  lint, build and audit clean. The gates ran one by one, not as one
  `validate:all` command. GitHub CI passed on `3c7548c`.
- [x] Post-merge deployment workflow applied remote D1 migrations before
  deploying the Worker (run `49703018106`), and migration
  `0010_futuristic_ship_design.sql` is included.
- [ ] Browser-test desktop, tablet and mobile layouts; inspect console and
  network failures.
- [ ] Re-run the production-vs-Sandbox evidence matrix after the admin ship
  editor and boss/enemy showrooms are available.
- [ ] Verify production access, saved preferences, all styles, and server-side
  profile persistence after deployment.
- [ ] Update changelog and release notes if a release-note destination is
  established. The changelog is `README.md`.

## 4. Definition of done

The project is ready for release only when the implementation and visual/access
checks pass, owner-dependent design and licensing decisions are resolved, the
final validation workflow is green on the final branch head, and the production
migration/deployment path is verified. Browser verification and owner approvals
cannot be inferred from code review alone.
