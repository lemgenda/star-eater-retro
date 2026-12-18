# Star Eater Retro — Ship Architecture Handover

<!-- markdownlint-disable MD013 MD032 MD060 MD034 -->

**Last audited:** 2026-12-18  
**Repository:** [lemgenda/star-eater-retro](https://github.com/lemgenda/star-eater-retro)  
**Production path:** `/merry-fucking-xmas/` on `www.lemgenda.hr`  
**Branch policy:** work on focused feature branches; do not commit task work directly to protected `main`.

## 1. Current repository and audit status

- **Current main:** `c7c346f0e7e36fec3b4c3ab0356c8380093e8235` (PR #118 merge commit; includes PRs #116–#118).
- **Current work branch:** none; next focused branch should be created from main `c7c346f0e7e36fec3b4c3ab0356c8380093e8235`. PRs #100–#118 are merged.
- **Latest merged implementation:** PR #117 closes focused Ion Pulse production/sandbox lifecycle gaps: fixed arena-space activation origin, pulse-before-player-contact ordering, hostile-projectile clearing, boss vulnerability scaling, and the exact secondary-pulse delay/half-strength behavior. PR #115 adds focused production runtime/presentation coverage for all enemy projectile kinds across Retro, Modern, and Futuristic, and the regular enemy-beam telegraph/live/follow-owner/end lifecycle. PR #113 adds production runtime tests comparing actual starter and dual-beam segment origins with every visual style's configured mounts. PR #111 adds shared active-module mount-centroid geometry and uses it to position Futuristic projectile and beam sheet artwork in production and sandbox, with unit and browser-rendered anchor-shift regression coverage. PR #109 adds bounded sandbox bundled-sheet retry and browser recovery/animation coverage. PR #107 covers the production Futuristic pending-sheet fallback transitioning to processed sheet rows; PR #106 fixes retry after transient decode failure; PR #105 covers loader deduplication, caching, and retry; PR #104 covers module variation/progression draw output. Earlier gameplay changes include PR #98's actual Endless StarBlaster projectile spawning at progression mount anchors and PR #97's rank-10 dual-beam power-down sweep. PR #96 brings the sandbox beam preview closer to production with configured nose/wing-tip mounts, mastery-driven beam extension, first-drone clipping, and enemy-projectile clearing.
- **PR #96 validation:** exact PR head `7647b94400b2b80fb940eed642829bc6d7e02422`; push CI [#50174361786](https://github.com/lemgenda/star-eater-retro/actions/runs/50174361786) and PR CI [#50175414395](https://github.com/lemgenda/star-eater-retro/actions/runs/50175414395) both passed on that exact head.
- **PR #96 merge:** [PR #96](https://github.com/lemgenda/star-eater-retro/pull/96) merged at `075adfedf0c59317bd97e171737576092d58d919`.
- **PR #96 merge-triggered release:** cPanel build [#50176451186](https://github.com/lemgenda/star-eater-retro/actions/runs/50176451186), GitHub Pages deployment [#50176451193](https://github.com/lemgenda/star-eater-retro/actions/runs/50176451193), and leaderboard Worker deployment [#50176450995](https://github.com/lemgenda/star-eater-retro/actions/runs/50176450995) all completed successfully on merge commit `075adfedf0c59317bd97e171737576092d58d919`.
- **PR #95 resolved:** production beams clip against the nearest active environmental hazard or enemy/boss; damage only the first target; destroy enemy projectiles along the reached beam path without projectile occlusion; use configured nose/wing-tip mounts; and replace rather than add beam/blaster presentation mounts at progression milestones. The starter blaster mount is a single centre-nose point. PR #98 separately implements the corresponding actual StarBlaster projectile spawn progression.
- **Agreed beam behavior:** one centre-nose beam initially; at the independent Dual Laser mastery milestone, replace it with two wing-tip beams. Beam reach grows from the active mount at `reachSpeed`; it does not appear at maximum length. The beam stops at the first blocking enemy/boss or environmental obstacle. Enemy projectiles are destroyed along the reached path and do not block it. Crossing beams have no special interaction. At beam damage rank 10, releasing or otherwise ending the dual-beam firing cycle starts a visual-only power-down: the two wing beams sweep symmetrically in opposite directions toward the rear, each at 100°/s for one second. It is not a third forward beam and does not deal damage or consume energy. With Reduced Motion enabled, both beams stay in place and fade out over the same second.
- **Agreed projectile-blaster presentation progression:** one centre-nose blaster initially; at the next blaster mastery milestone replace it with two inner-wing blasters; at the final milestone retain the pair and add a third centre-nose blaster. Beam and projectile progression are independent.
- **Sandbox parity now covered by PR #96:** beam origins use configured mount tables; reach extends over time using the beam-speed control; a drone clips the beam and only the first drone is damaged; enemy projectiles on the reached path are cleared. The sandbox still has no environmental obstacle entities, so obstacle occlusion remains production-only. PR #96's DOM test is a source-contract check, not a browser-rendered visual test.
- **PR #97 merged:** merge commit `6b445a5c20b191a668273c90604c711ff23304d3`. Push CI [#50178237110](https://github.com/lemgenda/star-eater-retro/actions/runs/50178237110) and PR CI [#50181686836](https://github.com/lemgenda/star-eater-retro/actions/runs/50181686836) passed on exact PR head `76fb0ea86d1410a137d9a7195c2d4f72e8182c8d`; merge-commit CI [#50183012238](https://github.com/lemgenda/star-eater-retro/actions/runs/50183012238), cPanel build [#50182883634](https://github.com/lemgenda/star-eater-retro/actions/runs/50182883634), and GitHub Pages deployment [#50182883495](https://github.com/lemgenda/star-eater-retro/actions/runs/50182883495) all passed on the merge SHA. The release workflow set shown for PR #97 contains cPanel and Pages; do not infer a Worker deployment from it.
- **Important gameplay boundary:** projectile progression is one trigger pull / one round / one mastery use, with the physical projectile volley growing from one to two to three projectiles at the independently earned blaster milestones. The actual firing change is explicit gameplay scope, not a presentation-only change. Campaign retains one centre-nose projectile.
- **PR #100 merged:** [PR #100](https://github.com/lemgenda/star-eater-retro/pull/100) merged at `a0f86355bfa682e049dffac28c1ab7827ebb8a16`. Push CI [#50190236660](https://github.com/lemgenda/star-eater-retro/actions/runs/50190236660) and PR CI [#50190274302](https://github.com/lemgenda/star-eater-retro/actions/runs/50190274302) passed on exact PR head `4e6714d69618c646961f5bf88a1768bbfeef7aaa`. cPanel build [#50191178222](https://github.com/lemgenda/star-eater-retro/actions/runs/50191178222) and GitHub Pages deployment [#50191178227](https://github.com/lemgenda/star-eater-retro/actions/runs/50191178227) completed successfully on merge SHA `a0f86355bfa682e049dffac28c1ab7827ebb8a16`.
- **PR #101 merged:** [PR #101](https://github.com/lemgenda/star-eater-retro/pull/101) merged at `d7ee6900aefdbcdb73a6a1b296a1a5de34edb29e`. Push CI [#50192585245](https://github.com/lemgenda/star-eater-retro/actions/runs/50192585245) and PR CI [#50192590946](https://github.com/lemgenda/star-eater-retro/actions/runs/50192590946) both passed on exact PR head `7f568dac3a90289809d4a804e48592b5310f40f3`. The initial red run was caused by the new test fixture not enabling thrust, while asserting the conditional engine-glow gradient; the fixture was corrected to set `player.thrust = 1` for Retro and Modern. This was a test-fixture correction, not a production painter change. Merge-triggered cPanel build [#50193905852](https://github.com/lemgenda/star-eater-retro/actions/runs/50193905852) and GitHub Pages deployment [#50193905872](https://github.com/lemgenda/star-eater-retro/actions/runs/50193905872) completed successfully on the PR #101 merge SHA.
- **PR #102 merged:** [PR #102](https://github.com/lemgenda/star-eater-retro/pull/102) merged at `23bf5a03a4cbb507ab7017e8c016b0e437608f12`; documentation-only handover update recording PR #101 and its next P1 task.
- **PR #103 merged:** [PR #103](https://github.com/lemgenda/star-eater-retro/pull/103) merged at `db45051fd693b7680d4972aab0163e17fa6ca1d0`. Production `PlayerPainter` tests now assert Futuristic sheet-row visibility gates for all six canonical designs, including sprite-vs-CSS shield behavior. Push CI [#50194145468](https://github.com/lemgenda/star-eater-retro/actions/runs/50194145468) and PR CI [#50194163065](https://github.com/lemgenda/star-eater-retro/actions/runs/50194163065) passed on exact head `01849b96463030d91317969574704ec244310390`. Merge-triggered cPanel [#50195354973](https://github.com/lemgenda/star-eater-retro/actions/runs/50195354973) and GitHub Pages [#50195354996](https://github.com/lemgenda/star-eater-retro/actions/runs/50195354996) completed successfully on merge SHA `db45051fd693b7680d4972aab0163e17fa6ca1d0`. These are production painter draw-call assertions, not browser-rendered pixel evidence.
- **PR #104 merged:** [PR #104](https://github.com/lemgenda/star-eater-retro/pull/104) merged at `25fca5f9adab19a9c8e65af77ed7f9b28492bf8e`. It adds production `ship-module-painter` variation assertions for engine glow, engine, beam weapon, projectile weapon, Ion Core, and shield, plus all ten Retro hull detail ranks. Push CI [#50196764381](https://github.com/lemgenda/star-eater-retro/actions/runs/50196764381) and PR CI [#50196770688](https://github.com/lemgenda/star-eater-retro/actions/runs/50196770688) passed on exact head `244d6f2a5447de9858a16193c46d3227adc1abf6`. Merge-triggered cPanel [#50197727454](https://github.com/lemgenda/star-eater-retro/actions/runs/50197727454) and GitHub Pages [#50197727589](https://github.com/lemgenda/star-eater-retro/actions/runs/50197727589) completed successfully on merge SHA `25fca5f9adab19a9c8e65af77ed7f9b28492bf8e`. The variation tests are production draw-output assertions, not screenshot/pixel-diff evidence.
- **PR #105 merged:** [PR #105](https://github.com/lemgenda/star-eater-retro/pull/105) merged at `a25753270b1aa84adea12b0e30a8cebd177328d9`. It adds Futuristic sheet-loader tests for concurrent load deduplication, successful-result caching, and retry after decode failure. Push CI [#50197922888](https://github.com/lemgenda/star-eater-retro/actions/runs/50197922888) and PR CI [#50197938107](https://github.com/lemgenda/star-eater-retro/actions/runs/50197938107) passed on exact head `d45d50c11b9ec92674c986644dcb3bc0abc9f52b`. Merge-triggered cPanel [#50198858371](https://github.com/lemgenda/star-eater-retro/actions/runs/50198858371) and GitHub Pages [#50198858369](https://github.com/lemgenda/star-eater-retro/actions/runs/50198858369) completed successfully on the PR #105 merge SHA.
- **PR #106 merged:** [PR #106](https://github.com/lemgenda/star-eater-retro/pull/106) merged at `a635911243393cb26a33f62a7342c939a8107ae3`. It fixes `PlayerPainter`'s request guard so a transient Futuristic sheet decode failure can be retried, provided the failed design remains selected. Push CI [#50199975911](https://github.com/lemgenda/star-eater-retro/actions/runs/50199975911) and PR CI [#50199979177](https://github.com/lemgenda/star-eater-retro/actions/runs/50199979177) passed on exact head `083bf16232b7c5bc573b366e1f48ced4cfde4cfe`. Merge-triggered cPanel [#50200959456](https://github.com/lemgenda/star-eater-retro/actions/runs/50200959456) and GitHub Pages [#50200959415](https://github.com/lemgenda/star-eater-retro/actions/runs/50200959415) completed successfully on the PR #106 merge SHA.
- **PR #108 merged:** [PR #108](https://github.com/lemgenda/star-eater-retro/pull/108) merged at `e5a71ba689e06f8a3ad5c99dfb008ef48fb562da`. Push CI [#50204853956](https://github.com/lemgenda/star-eater-retro/actions/runs/50204853956) and PR CI [#50204864896](https://github.com/lemgenda/star-eater-retro/actions/runs/50204864896) passed on exact head `5bf1da04f63dc8d56894c31681d655f0c6712392`. GitHub Pages deployment [#50205833943](https://github.com/lemgenda/star-eater-retro/actions/runs/50205833943) completed successfully on merge SHA `e5a71ba689e06f8a3ad5c99dfb008ef48fb562da`. PR #108 is documentation-only.
- **PR #118 merged:** [PR #118](https://github.com/lemgenda/star-eater-retro/pull/118) merged at `c7c346f0e7e36fec3b4c3ab0356c8380093e8235`. It adds focused production runtime environmental-occlusion regression coverage for circular, rectangular, and band hazards; beam-width expansion; band safe-gap pass-through; and telegraph/live/expiry transitions. The band-gap geometry was already correct and was not changed. A small `rayCircleEntry` endpoint tolerance fixes target-hit resolution at a clipped segment boundary. Push CI [#50231140730](https://github.com/lemgenda/star-eater-retro/actions/runs/50231140730) and PR CI [#50231147928](https://github.com/lemgenda/star-eater-retro/actions/runs/50231147928) passed on exact head `3328427e9e5589baf63291f69c9dbc14edc1b0f6`. Sandbox environmental obstacle entities remain absent; no sandbox parity is claimed.
- **Current P1 focus:** PR #118 adds production runtime regression coverage for environmental beam occlusion: exact circular-hazard clipping with beam-width expansion; band-hazard blocking outside the safe gap and allowing a target through the gap; and telegraph/live/expiry transitions. It retains rectangle clipping and projectile-clearing coverage. The band safe-gap padding was already correct; no band-geometry change was made. A narrow `rayCircleEntry` endpoint tolerance was added so a target whose collision entry coincides with the rendered clipped endpoint is still resolved as a hit. PR #118 does not add sandbox environmental obstacle entities, and does not establish sandbox obstacle parity. PR #105–#107 cover production Futuristic sheet-loader and fallback lifecycle paths; PR #109 covers one transient sandbox image-load failure/retry/recovery path and continued animation; PR #111 covers code-level Futuristic weapon-sheet artwork placement against active mount groups in production and sandbox; PR #113 covers live starter and dual-beam gameplay origins against every supported visual-style mount table; PR #115 covers enemy projectile presenter paths across styles and the regular enemy-beam lifecycle/presentation; PR #117 covers the focused Ion Pulse lifecycle and enemy interactions. These focused tests do not constitute full screenshot/pixel-diff review, all-preset artistic alignment sign-off, or completion of the broader P1-A audit. Do not start P2/P3 while P1 remains open.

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
| [#109](https://github.com/lemgenda/star-eater-retro/pull/109) | Standalone sandbox retries transient bundled Futuristic sheet image-load failures (maximum three attempts with bounded delays); Playwright forces one `HTMLImageElement` load failure, verifies retry/recovery and processed Comet sheet drawing, and confirms animation frames continue while unavailable and after recovery. | Push CI [#50207448803](https://github.com/lemgenda/star-eater-retro/actions/runs/50207448803) and PR CI [#50207457157](https://github.com/lemgenda/star-eater-retro/actions/runs/50207457157) passed on exact head `66f74fa6283fdbeca7fe15fa9c8d88ccd068a0b0`; merged at `d4d57125c61426f30a62c69305d957cac19c1cc9`. GitHub Pages deployment [#50208390583](https://github.com/lemgenda/star-eater-retro/actions/runs/50208390583) and cPanel build [#50208390582](https://github.com/lemgenda/star-eater-retro/actions/runs/50208390582) both completed successfully. Browser coverage is one forced transient load error/retry path, not permanent outage coverage or screenshot/pixel-diff visual sign-off. |
| [#108](https://github.com/lemgenda/star-eater-retro/pull/108) | Handover reconciliation after PR #107; corrected merged-work register, exact main SHA, deployment status, and P1 evidence boundaries. | Documentation-only; push and PR CI passed on exact head `5bf1da04f63dc8d56894c31681d655f0c6712392`; merged at `e5a71ba689e06f8a3ad5c99dfb008ef48fb562da`. |
| [#110](https://github.com/lemgenda/star-eater-retro/pull/110) | Documentation-only reconciliation after PR #109: added the merged-work evidence and corrected deployment status, preserving the P1-A evidence boundaries. | Push CI [#50208732838](https://github.com/lemgenda/star-eater-retro/actions/runs/50208732838) and PR CI [#50208748351](https://github.com/lemgenda/star-eater-retro/actions/runs/50208748351) passed on exact head `6b010d2e18d6edea0f948eb99cdfc2c531241e69`; merged at `7d338b2a0f6dfcfa8a8970577fa72f104c778610`. cPanel [#50209551158](https://github.com/lemgenda/star-eater-retro/actions/runs/50209551158) and Pages [#50209551188](https://github.com/lemgenda/star-eater-retro/actions/runs/50209551188) completed successfully on the merge SHA. |
| [#111](https://github.com/lemgenda/star-eater-retro/pull/111) | Futuristic projectile/beam sheet artwork now anchors to the centroid of active physical mounts, in both production and sandbox, rather than fixed nose mounts. | Push CI [#50211488266](https://github.com/lemgenda/star-eater-retro/actions/runs/50211488266) and PR CI [#50211492417](https://github.com/lemgenda/star-eater-retro/actions/runs/50211492417) passed on exact head `e23829a75a1b1009804ef72dc69f36b18e8e7757`; merged at `56ffce3249dbb8bb72ba9dc2a67117ca4d30597a`. cPanel [#50212264909](https://github.com/lemgenda/star-eater-retro/actions/runs/50212264909), Pages [#50212264974](https://github.com/lemgenda/star-eater-retro/actions/runs/50212264974), and leaderboard Worker [#50212265019](https://github.com/lemgenda/star-eater-retro/actions/runs/50212265019) completed successfully on the merge SHA. Unit coverage verifies mount centroids for centre/wing/three-point projectile and nose/wing-tip beam configurations; Playwright verifies rendered weapon groups respond to uniform active-anchor shifts. This closes the specific code-level Futuristic artwork-anchor mismatch only; per-preset artistic review and full browser screenshot/pixel-diff sign-off remain open. |
| [#112](https://github.com/lemgenda/star-eater-retro/pull/112) | Documentation-only handover reconciliation after PR #111. | Push CI [#50212708023](https://github.com/lemgenda/star-eater-retro/actions/runs/50212708023) and PR CI [#50212723880](https://github.com/lemgenda/star-eater-retro/actions/runs/50212723880) passed on exact head `c4c9f1ddf4eae41c1fcf3e9d5bba2d2c1ee25806`; merged at `2cb4d5e5a1f1424f81c2e4f96bbbd1e916858d19`. cPanel [#50214584517](https://github.com/lemgenda/star-eater-retro/actions/runs/50214584517) and GitHub Pages [#50214584480](https://github.com/lemgenda/star-eater-retro/actions/runs/50214584480) completed successfully. |
| [#113](https://github.com/lemgenda/star-eater-retro/pull/113) | Adds production simulation/runtime regression coverage for actual starter nose-beam and rank-8 dual wing-beam segment origins against every supported visual-style mount table at rotated ship headings. No gameplay behavior changed. | Push CI [#50214700597](https://github.com/lemgenda/star-eater-retro/actions/runs/50214700597) and PR CI [#50214743791](https://github.com/lemgenda/star-eater-retro/actions/runs/50214743791) passed on exact head `8388489ae7d20d252acfe728c773587c67d7ad09`; merged at `1514c24025363c83525b5bf85321cd1c4376a6df`. The Futuristic mount table is style-level, not per-preset. Runtime coordinate tests are not screenshot/pixel-diff or artistic sign-off. |
| [#114](https://github.com/lemgenda/star-eater-retro/pull/114) | Documentation-only reconciliation after PR #113: records #112/#113 merge evidence and sets the remaining enemy projectile/beam/Ion Pulse audit as the next P1-A work. | Push CI [#50216252526](https://github.com/lemgenda/star-eater-retro/actions/runs/50216252526) and PR CI [#50216259044](https://github.com/lemgenda/star-eater-retro/actions/runs/50216259044) passed on exact head `62eb7ef77800ecd7dc923cb8effaf9233a9cc405`; merged at `196727e19d2cca335ef3edafb2c3e42ceafd2a51`. cPanel [#50218245825](https://github.com/lemgenda/star-eater-retro/actions/runs/50218245825) and Pages [#50218245923](https://github.com/lemgenda/star-eater-retro/actions/runs/50218245923) completed successfully on the merge SHA. |
| [#115](https://github.com/lemgenda/star-eater-retro/pull/115) | Adds focused production runtime/presentation tests for every enemy projectile kind across Retro, Modern, and Futuristic, plus regular enemy-beam telegraph creation, live owner-following, termination on owner disappearance, and telegraph/live ray rendering. No production gameplay or rendering behavior changed. | Push CI [#50217551896](https://github.com/lemgenda/star-eater-retro/actions/runs/50217551896) and PR CI [#50217556675](https://github.com/lemgenda/star-eater-retro/actions/runs/50217556675) passed on exact head `772a829efe255e776e948c9fb4db2221ce1a5f47`; merged at `9982e2cc446ee1ba3c856fe8ea4260e0931e70af`. cPanel [#50218346651](https://github.com/lemgenda/star-eater-retro/actions/runs/50218346651) and Pages [#50218346641](https://github.com/lemgenda/star-eater-retro/actions/runs/50218346641) completed successfully on the merge SHA. Ion Pulse remains a separate unverified path; these tests are not screenshot/pixel-diff sign-off. |
| [#116](https://github.com/lemgenda/star-eater-retro/pull/116) | Handover reconciliation after PR #115; records PR #114/#115 merges and advances Ion Pulse as next P1-A task. | Docs-only; exact-head push CI [#50219044493](https://github.com/lemgenda/star-eater-retro/actions/runs/50219044493) and PR CI [#50219056611](https://github.com/lemgenda/star-eater-retro/actions/runs/50219056611) passed; merged at `cfce8e4e728f2eb90bce633341c7e4db14135a6a`. |
| [#117](https://github.com/lemgenda/star-eater-retro/pull/117) | Ion Pulse fixed origin, update ordering, hostile-projectile clearing, boss vulnerability scaling, and secondary-pulse timing/strength parity in production and sandbox. | Focused production runtime tests and sandbox source-contract coverage; exact-head push CI [#50225256207](https://github.com/lemgenda/star-eater-retro/actions/runs/50225256207) and PR CI [#50225262768](https://github.com/lemgenda/star-eater-retro/actions/runs/50225262768) passed on `c330485aba1d7e6d80e2846c117c1e00798d13af`; merged at `8a9bdecbf4dbc56c58fee7556b659c34ddf6a0a6`. Merge-triggered deployments are not yet confirmed here. |

PR #76 was closed unmerged as a superseded predecessor. Do not list it as completed work.

## 5. Remaining work — truthful open checklist

The following items are **not** marked complete merely because related shared code or partial tests exist. Reassess each against the current source and evidence before closing it.

### P1 — Close remaining ship runtime and persistence parity gaps

This is one priority phase with two workstreams; the former duplicate P1 headings are consolidated here.

#### Workstream A — Production/sandbox runtime and weapon parity

- [ ] Complete a cross-style audit of actual production and sandbox output for Retro, Modern, and Futuristic. Shared helpers reduce divergence but do not prove every runtime path is equivalent.
- [x] First cross-style geometry guard (PR #100): verified that Retro, Modern, and Futuristic mount tables currently contain identical module/engine anchors. `tests/unit/ship-appearance.test.ts` locks this invariant while combat adapters use canonical Retro geometry. This is a parity invariant guard, not completion of the full runtime audit.
- [ ] Verify component visibility and tint/colour mapping across all styles and all six ship components, including decal and engine-glow behavior where applicable.
- [x] Partial regression coverage: production `shipLayers` and `PlayerPainter` consume the shared `buildShipPresentation` model; Retro uses the hull tint for attached layers, Modern separates hull and decal tints, and Futuristic sheet components remain untinted. Added production painter assertions for Retro/Modern engine glow and component colours plus sandbox source-contract checks for shared builder imports, style mapping, visibility gates, and style-specific hull rendering. Existing Futuristic production tests cover six sheet rows and independent ranks. This does not yet prove every visibility state or browser-rendered pixel parity; keep the parent item open.
- [x] Add production painter variation/progression assertions for engine glow, engine, beam weapon, projectile weapon, Ion Core, shield, and all ten Retro hull detail ranks (PR #104). Existing Modern SVG hull rank coverage and Futuristic six-row/six-column coverage remain separate evidence. This verifies selected draw output, not browser-rendered visual sign-off.
- [ ] Verify animation/presentation behavior and lifecycle (including loading/fallback states) in the actual game and sandbox. PR #105 covers production sheet-loader concurrency, caching, and decode retry; PR #106 covers the PlayerPainter retry guard; PR #107 verifies the production Futuristic fallback-to-processed-sheet transition. Full cross-design/permanent-failure coverage and browser-rendered game/sandbox sign-off remain open.
- [x] Cover one transient sandbox Futuristic bundled-sheet load failure, bounded retry, successful processed-sheet drawing, and continued animation frames in Playwright (PR #109). This is a focused browser lifecycle regression test, not full lifecycle coverage or visual sign-off.
- [ ] Verify mounted projectile and beam weapon artwork/placement across styles and presets, including Futuristic sheet cells against configured mount anchors. PR #111 closes the specific Futuristic active-mount centroid mismatch in production and sandbox, with unit and Playwright anchor-shift coverage; the broader cross-style/preset artistic alignment and visual-review item remains open.
- [x] Implement and unit-test actual StarBlaster projectile origins and volley progression: one centre-nose projectile; at blaster damage rank 3, replace it with two inner-wing projectiles; at rank 10, retain the pair and add the centre-nose third projectile. PR #98 tests exact configured spawn anchors, independent Endless progression, one ammo unit/trigger, and one mastery use/trigger. Campaign remains single-shot.
- [x] Keep the agreed actual projectile count progression separate from the presentation-only mount builder; explicit gameplay scope was confirmed. PR #98 enforces the configured `maxShots` cap against the full volley.
- [ ] Complete the beam progression origin and mount-selection audit across actual gameplay styles/presets. The simulation has no visual-style field and resolves gameplay beam mounts from the canonical Retro table; the shared appearance contract currently requires identical mount geometry across Retro, Modern, and Futuristic.
  - [x] PR #113 adds a production runtime regression test that fires the starter nose beam and the rank-8 dual wing beams at rotated headings, then compares their actual arena-space segment origins with the configured mount points for every supported style. This verifies the current style-table invariant at the live segment boundary, but does not provide per-Futuristic-preset geometry (the schema has one Futuristic style-level mount table), screenshot/pixel-diff evidence, or artistic visual sign-off; keep the broader audit open.
- [x] Add focused production presenter/runtime coverage for all enemy projectile kinds across Retro, Modern, and Futuristic, plus regular enemy-beam telegraph, live owner-following, owner-disappearance termination, and telegraph/live rendering states (PR #115). This does not cover every enemy effect or visual pixel parity.
- [x] Audit the separate Ion Pulse lifecycle and enemy interaction paths: fixed activation origin, enemy/projectile update ordering, all hostile projectile kinds, one-hit/push behavior, boss vulnerability, and secondary-pulse timing/statistics are covered by focused production runtime tests; sandbox parity/source-contract coverage is included (PR #117). This does not close the broader enemy-effect audit or visual sign-off.
- [x] Implement rank-10 production post-fire power-down sweep: two wing beams rotate symmetrically in opposite directions, reaching 100° from forward over one second, without damage or energy use; Reduced Motion fades them in place (PR #97).
- [ ] Perform in-game visual review of the rank-10 power-down sweep; automated lifecycle tests are not visual sign-off.
- [ ] Complete environmental-obstacle beam parity: production clipping supports circle, rectangle, and band hazards; current focused work fixes the band safe-gap edge so beam width is included in the inner-edge collision margin and adds exact stop-point plus telegraph/live/expiry tests. Decide whether sandbox environmental obstacle entities are required to exercise equivalent occlusion.
- [ ] Perform visual review of actual game output at representative sizes and states. Existing unit/DOM/browser tests are not screenshot/pixel-diff sign-off.
- [ ] Revisit production deployed asset loading/cache behavior if a deployment/CDN smoke test is required; PR #73 establishes repository paths and exercised loaders, not independent CDN cache verification.

#### Workstream B — Appearance and workbench round-trip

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
- [ ] Verify complete in-game beam and Ion Pulse expansion/progression behavior; shared player painters alone do not prove the full gameplay effect. PR #95 adds beam clipping and replacement-source tests; PR #97 adds lifecycle and Reduced Motion regression coverage for rank-10 power-down. In-game visual review remains open.
- [ ] Check any remaining enemy projectile/effect paths separately.

#### Modern 2D

- [x] Shared recolourable SVG hull/decal builder is used by production and sandbox (PR #61).
- [x] Production runtime maps all ten Structural Integrity levels to expected SVG ranks (PR #91).
- [x] Sandbox browser checks representative ranks 1 and 10, independent hull/decal colours, decal-off, and re-enable (PR #72).
- [ ] Complete actual in-game visual review of independent hull/decal colour controls and decal visibility.
- [ ] Verify shield and projectile colour/brightness treatments remain readable and consistent with intended style.
- [ ] Verify solid expanding laser and Ion Pulse presentation through complete gameplay progression. PR #97 implements and merges the rank-10 rear power-down sweep; in-game visual review remains open.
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

Start from main `c7c346f0e7e36fec3b4c3ab0356c8380093e8235` (PR #118 merge commit). PR #116 [#116](https://github.com/lemgenda/star-eater-retro/pull/116) reconciles the handover after PR #115 and merged at `cfce8e4e728f2eb90bce633341c7e4db14135a6a`. PR #117 [#117](https://github.com/lemgenda/star-eater-retro/pull/117) passed push CI [#50225256207](https://github.com/lemgenda/star-eater-retro/actions/runs/50225256207) and PR CI [#50225262768](https://github.com/lemgenda/star-eater-retro/actions/runs/50225262768) on exact head `c330485aba1d7e6d80e2846c117c1e00798d13af`; it merged at `8a9bdecbf4dbc56c58fee7556b659c34ddf6a0a6`. The two CI runs completed successfully. Do not claim merge-triggered deployments for #116/#117 until their exact merge-SHA deployment workflows are confirmed.

Continue P1 Workstream A in order. PR #118 is merged at `c7c346f0e7e36fec3b4c3ab0356c8380093e8235`; its exact PR head `3328427e9e5589baf63291f69c9dbc14edc1b0f6` passed push CI [#50231140730](https://github.com/lemgenda/star-eater-retro/actions/runs/50231140730) and PR CI [#50231147928](https://github.com/lemgenda/star-eater-retro/actions/runs/50231147928). It adds production runtime coverage for circular, rectangular, and band hazard clipping; beam-width expansion; safe-gap pass-through; and telegraph/live/expiry transitions. The band safe-gap expansion was already correct and was not changed. A narrow tolerance in `rayCircleEntry` preserves target-hit resolution when the target's entry point coincides with the clipped segment endpoint. Merge-triggered cPanel and GitHub Pages runs must be confirmed against the exact merge SHA before recording deployment success. The next task is the explicit sandbox parity decision: sandbox currently has no environmental obstacle entities. Inspect its architecture and add representative obstacle controls/entities only if they can exercise the same meaningful production occlusion contract; otherwise document the deliberate sandbox boundary and its limitations. Do not claim sandbox obstacle parity from production-only tests. After that, continue any remaining moving/changing hazard and nearest-blocker cases, then remaining enemy-effect gaps and the in-game visual review. Only after Workstream A is fully closed should Workstream B appearance/workbench round-trip audit begin. Do not start P2/P3 while P1 remains open.

PR #113 specifically verifies live gameplay beam origins: starter nose and dual wing-beam segment origins are compared against configured mount anchors in every supported visual-style table at rotated ship headings. Gameplay simulation remains style-agnostic and uses the canonical Retro mount table; the shared appearance invariant requires identical point values across styles. This is runtime coordinate coverage, not screenshot/pixel-diff or artistic alignment sign-off.

PR #111 specifically corrected Futuristic sheet artwork placement: production and sandbox derive projectile/beam artwork positions from the centroid of active physical mounts represented by each presentation layer. Unit tests cover centre/wing/three-point projectile and nose/wing-tip beam configurations; Playwright verifies that shifting all physical anchors shifts the rendered weapon group. This is code-level rendered anchor response, not full screenshot/pixel-diff sign-off, all-preset artistic review, or completion of the broad mounted-weapon parity audit.

PR #115 specifically covers all current enemy projectile kinds through `FirePresenter` for Retro, Modern, and Futuristic, including sprite-cache selections and procedural skull/missile fallbacks. It also covers the regular enemy-beam telegraph/live lifecycle and presenter ray styling. It does not test all gameplay damage/collision outcomes for every projectile kind or browser screenshot/pixel-diff parity.

PR #117 specifically covers the Ion Pulse fixed activation origin, pulse/collision ordering, all current hostile projectile kinds, one-hit/push behavior, Endless boss vulnerability scaling, fixed-source damage without double scaling, and the full secondary-pulse delay/half-strength contract. Its sandbox checks are source-contract coverage; the slider-derived preview radius/cooldown curves are not claimed numerically identical to production mastery curves.

Previously evidenced P1-A work remains distinct: cross-style mount-table geometry invariant (PR #100); partial Retro/Modern tint/visibility and sandbox shared-builder checks (PR #101); Futuristic sheet-row visibility (PR #103); production module variation/progression draw-output assertions (PR #104); production loader deduplication/cache/retry (PR #105); PlayerPainter retry guard (PR #106); production fallback-to-processed-sheet transition (PR #107); sandbox transient load failure/retry/recovery and continued animation frames (PR #109); focused Futuristic active-mount artwork placement (PR #111); live starter/dual-beam segment-origin checks (PR #113); enemy projectile/regular enemy-beam presenter coverage (PR #115); and Ion Pulse runtime/sandbox parity (PR #117). Browser screenshot/pixel-diff visual sign-off remains outstanding.

The P1-A parent, full cross-style runtime audit, broad animation/lifecycle audit, broad mounted-weapon audit, broader beam-origin audit, complete enemy-effect audit, environmental-obstacle parity and sandbox-scope decision, and in-game visual sign-off remain unchecked. Keep each checkbox tied to its exact evidence; do not promote partial tests into completion of a broader parent item.
