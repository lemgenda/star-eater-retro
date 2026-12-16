# Star Eater Retro — Ship Architecture Handover

<!-- markdownlint-disable MD013 MD032 MD060 MD034 -->

**Last updated:** 2026-12-16  
**Repository:** [lemgenda/star-eater-retro](https://github.com/lemgenda/star-eater-retro)  
**Working branch:** feature branches only; keep `main` protected from direct task commits.  
**Current gate:** PR #57 is CI-green but remains open and unmerged.

This document is the continuation point for the ship architecture, appearance, rendering, and sandbox parity work. It records what has been completed, what remains, the design constraints that must not regress, and the required GitHub workflow.

---

## 1. Immediate status and next action

### PR #57 — validation passed; merge still required

- **PR:** [#57 — Expand ship rendering parity coverage](https://github.com/lemgenda/star-eater-retro/pull/57)
- **Branch:** `feature/ship-render-parity-tests`
- **Latest head:** `97b5d53dc759b03ef226778405cf15f64088b43a`
- **Latest CI run:** [49885470720 — success](https://github.com/lemgenda/star-eater-retro/actions/runs/49885470720)
- **State at handover:** open, draft, mergeable, not merged.

The latest run validates the exact current PR head SHA. PR #57 adds:
- Loader coverage for all nine production Futuristic design IDs, including aliases.
- Coverage proving six Futuristic ship components select independent sheet rows and upgrade columns.
- A browser gate checking the nine design IDs and five canonical sheet assets.
- A Retro painter assertion confirming the recolourable pixel hull does not request ship sprites.

**Next action:** the user should merge PR #57. Do not merge it on the user's behalf. After the user confirms the merge, fetch the new `main` head and start the next task from that updated base.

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
| #57 | Expand ship rendering parity coverage | **CI green; awaiting user merge.** See Section 1. |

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

### P0 — Complete the current PR

- [ ] Merge PR #57 after the user's approval.
- [ ] Confirm the merge commit and refresh local/remote `main` state before starting follow-up work.
- [ ] Confirm the PR's changes are present on `main`; do not rely only on the PR page's previous green status.

### P1 — Runtime rendering parity audit

The architecture and tests have been brought together, but the next substantive task is to verify the actual runtime output across the supported styles and ensure the shared rules are applied consistently.

- [ ] Audit the production game renderer and sandbox renderer side by side for **Retro**, **Modern**, and **Futuristic 3D**.
- [ ] Verify each style uses the same shared layer order, component visibility, mount geometry, component tint, variation selection, and animation/presentation rules.
- [ ] Verify all six ship components progress independently. No global ship-level value may flatten component-specific progression.
- [ ] Verify that a component's upgrade level selects its own correct sheet row/column or style-specific equivalent.
- [ ] Verify that aliases resolve to their intended canonical Futuristic sheet assets in both the sandbox and the game.
- [ ] Verify all five canonical Futuristic assets load in the deployed/static asset layout used by the game and sandbox.
- [ ] Check that appearance selection and saved player appearance remain compatible with existing profile data and legacy IDs.
- [ ] Check that sandbox import/export round-trips the complete production schema without dropping fields or resetting unrelated settings.

### P2 — Visual and gameplay-facing effect verification

Verify the following requirements in the actual game, not only in unit tests or the sandbox preview.

#### Retro 8-bit

- [ ] Ship hull is rendered as recolourable pixel-native canvas geometry; it must not use ship image sprites.
- [ ] Main/hull colour is applied consistently to the player ship presentation.
- [ ] Shield is a solid CSS ring, not a sprite. Base thickness responds to shield HP; upgrade level adds thickness; current HP depletion makes the ring thinner.
- [ ] Projectile visuals are simple solid dots/pixels.
- [ ] Laser is a solid expanding line; thickness responds to the laser-width upgrade.
- [ ] Ion pulse is a solid expanding ring; thickness responds to the ion-pulse-width upgrade.
- [ ] Confirm shield depletion and shield-off states visually match the damage state.

#### Modern 2D

- [ ] Ship is rendered from recolourable Iconify SVG artwork.
- [ ] Main/hull colour and decal colour are independently adjustable and applied correctly.
- [ ] Shield and projectile colour/brightness treatments remain subtle and readable.
- [ ] Laser is a solid expanding effect.
- [ ] Ion pulse dissipates/expands as intended.
- [ ] Component progression and module mounts remain consistent with the shared presentation contract.

#### Futuristic 3D / sprite-sheet style

- [ ] All five canonical top-down presets load correctly.
- [ ] All nine selectable IDs (five canonical plus four aliases) resolve correctly.
- [ ] The six sheet rows remain independently mapped to the six ship components.
- [ ] Each component uses its own upgrade/progression column; no single global level drives the whole ship.
- [ ] Shield sprite fades/responds to current shield HP.
- [ ] Futuristic projectile sprites load and render correctly.
- [ ] Laser and ion effects retain the intended Modern-style solid effects.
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
- [ ] Exercise all nine Futuristic IDs in the sandbox and confirm there are no failed image requests or console errors attributable to the ship renderer.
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
- Current pending PR: https://github.com/lemgenda/star-eater-retro/pull/57
- Latest green CI run for PR #57: https://github.com/lemgenda/star-eater-retro/actions/runs/49885470720
- Shared presentation work: https://github.com/lemgenda/star-eater-retro/pull/54
- Shared mount geometry/rendering: https://github.com/lemgenda/star-eater-retro/pull/55
- Sandbox/production appearance schema parity: https://github.com/lemgenda/star-eater-retro/pull/56

---

## 8. First instruction for the next session

**Do not start new implementation on top of PR #57 while it is still unmerged.** First confirm that the user has merged it, refresh `main`, then begin the P1 runtime rendering parity audit. The immediate objective is to prove that the shared architecture produces the intended result in the real game and sandbox for all three visual styles and all six independently progressed ship components.
