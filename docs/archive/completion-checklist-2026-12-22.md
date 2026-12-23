# Modular Ship Project Completion Checklist

> **Historical record, not a work instruction.** This is the completion
> checklist as it stood on 2026-12-22, archived on 2026-12-23. Its wording is
> unchanged; long lines were wrapped and wide tables became lists. "Current",
> "latest" and "next" mean that date. The current document is
> `docs/MODULAR-SHIP-PROJECT-COMPLETION-CHECKLIST.md`.

Snapshot: 2026-12-22 (PR #176 audit branch; not release sign-off)  
Base branch: `main`  
Merged release PR: [#36](https://github.com/lemgenda/star-eater-retro/pull/36)  
Merge commit: `68b2a7500d57ca2b71cfa4cfec2f0b4feefd7fcd`

Deployment evidence: the post-merge cPanel build/deploy, D1/Worker deploy, and
GitHub Pages deploy workflows all completed successfully (run IDs `49703018135`,
`49703018106`, and `49703018164`). The Worker workflow applied remote D1
migrations before deploying the Worker. This confirms workflow completion, not
authenticated production gameplay or account-persistence behaviour.

Status meanings:

- [x] Implemented in the branch; this does not imply browser or release
  verification.
- [ ] Still requires implementation, owner input, or verification.

## 1. Sandbox and preset configuration

- [x] Keep Hull/Base Colour and Decal Colour hidden in Futuristic 3D.
- [x] Show Hull/Base Colour and Decal Colour in Retro and Modern 2D.
- [x] Show 3D Chassis Preset only in Futuristic 3D.
- [x] Save Sheet Orientation and other sandbox settings independently per
  preset.
- [x] Apply Sheet Orientation to the hull element only.
- [x] Rotate the Futuristic Black shield sprite by 180 degrees without rotating
  the hull.
- [x] Guard imported/incomplete sprite-sheet state so missing cell centres do
  not crash rendering.
- [x] Playwright browser gate verifies visibility rules and all five presets
  (White, Black, Cherry, Blue, 8-Bit), including the bundled sheets.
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
- [ ] Futuristic ship editor: choose blaster, beam and Ion Burst VFX from
  validated dedicated libraries under
  `assets/images/styles/futuristic/ships/vfx/`; validate file references and
  persist the selections in the versioned production ship-appearance
  configuration consumed by the game.
- [ ] Reconcile the current VFX asset layout before wiring selectors: player VFX
  currently sit under `ships/player/vfx/`, while shared beam and ion-burst
  libraries sit under `ships/vfx/`; inspect and correct the `vfx_beam.webp.webp`
  double-extension filename without breaking references.
- [ ] Keep Santa ship settings outside the editable player-ship VFX selector; do
  not silently inherit or overwrite its seasonal configuration.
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

## 2. Production ship rendering and gameplay

- [ ] Visual smoke-test Retro and Modern.
- [ ] Visual smoke-test all four Futuristic designs: White/Gunmetal, Black/Gold,
  Blue/Orange, Cherry/Chrome.
- [ ] Verify all six Futuristic sprite-sheet rows, top-down and both banked
  views, all ten upgrade tiers, and correct layer/mount alignment.
- [ ] Verify upgrades, weapon states, shield, Ion Pulse, exhaust, damage
  effects, and reduced-motion behaviour.
- [ ] Verify ship-style changes do not alter hitboxes, weapon balance, score
  bounds, or simulation state.
- [ ] Confirm mount positions A-F against approved final artwork.

## 3. Account access and persistence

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

## 4. Remaining production art

Use `docs/assets/asset-generation-briefs.md`; add every delivered asset to the
manifest and style matrix in the same change.

### Modern 2D

- [ ] M-1: five ship layers, ten variations each.
- [ ] M-2: arena background at 1280x720 and 2560x1440.
- [ ] M-3: small and large eight-frame explosion flipbooks.
- [ ] M-4: restyle the 17 drawn collectables.
- [ ] M-5: ten Modern achievement badges.

### Futuristic 3D

- [x] F-1: four fixed player-ship PNG designs are integrated, each with top-down
  and left/right banked views; final owner visual approval remains outstanding.
- [x] F-2: six modular sheet rows with ten tiers per design are integrated into
  production rendering; final mount/layer alignment review remains outstanding.
- [x] F-3: the 49-file Futuristic style sprite set is present; visual review
  remains outstanding.
- [ ] F-4: small and large six-frame explosion flipbooks (currently code-drawn
  effects).
- [ ] F-5: shield, Ion Pulse, beam and hit effects (currently code-drawn; add
  replacement art only where visual review identifies a gap).
- [ ] F-6: dedicated arena background (currently CSS starfield and code grid).
- [ ] Keep the complete Futuristic art pack under 1.5 MiB and verify the
  production sheet payload.

### Other assets

- [ ] Complete Retro ship-layer artwork.
- [ ] Replace or clear the seven synth-only sound recordings if approved
  style-specific sound recordings are still required.

## 5. Open design and owner decisions

- [x] D-07 instrumentation: the scripted bot can target and fire an unlocked
  Nose Beam; telemetry records actual weapon-fire events and includes controlled
  Nose Beam and Shield Regulator measurement fixtures. Integration assertions
  pass in CI.
- [ ] D-07 balance review: use representative natural-play telemetry to
  set/confirm mastery thresholds and realistic play-time estimates; the
  controlled fixtures validate measurement, not natural unlock time or long-term
  mastery balance.
- [ ] D-16: establish source and licence for the 25 sound recordings (75 encoded
  files), or replace them.
- [ ] Establish source and licence for the 32 achievement badge icons, or
  replace them with project-owned art.
- [ ] Establish source and licence for all 192 Futuristic style assets,
  including player-weapon VFX and boss/enemy VFX, or replace uncleared assets.
- [ ] Establish source and licence for all 101 Modern style assets, including
  the new background/parallax artwork, or replace uncleared assets.
- [ ] Approve or revise mount marks A-F.
- [ ] Decide whether Dual Laser wing beams should originate at the visual
  wing-tip mounts; this changes gameplay hit positions.
- [ ] Decide whether the additional blaster mounts should fire; this changes
  weapon balance and score bounds.
- [ ] Confirm the shield colour rule (hull-coloured shield versus the former
  green default).
- [ ] Resolve the missing `Futuristic3D.jpg` reference or formally accept the
  supplied replacement reference sheets.
- [ ] Review Retro fractional pixel scaling and the Exo 2 font fallback.

## 6. Asset inventory and licensing

- [x] Reconcile the asset inventory README totals with the current 325-file
  manifest.
- [x] Reconcile the current 514-entry manifest: 400 entries remain flagged with
  missing licence evidence (75 audio files, 32 badge icons, 192 Futuristic
  assets and 101 Modern assets).
- [x] Add tests that keep every unrecorded licence flagged for owner review.
- [x] Review all 31 `adapt` entries and the manifest's `unused`, `duplicate`,
  and `referenced` groups against current code; the two unused entries are font
  licence texts, the duplicate is the HUD top-star SVG, and the 32 badge icons
  are loaded by the stats panel but still lack recorded provenance.
- [x] Regenerate the detailed asset catalogue from the current manifest and
  refresh the usage map for the active-style registry, badge icons, Futuristic
  ship sheets, audio loaders and code-drawn presentation.
- [ ] Record owner decisions and supporting licence/source evidence for every
  flagged group; do not mark assets cleared based on assumptions.
- [x] Update `docs/assets/asset-licensing.md` to the 2026-12-22 manifest counts;
  all 400 flagged entries remain unresolved pending evidence.

## 7. Validation and release gates

- [x] Run `npm run validate:all` on the final feature-branch head after the
  account-access and persistence tests; the push and pull-request validation
  runs passed before merge.
- [ ] Confirm coverage remains at or above the established 91.05% baseline.
- [x] TypeScript, ESLint, Knip, Stylelint, HTML, unit/integration, W3C and
  Playwright checks passed in the final feature-branch validation workflows.
- [x] Push and pull-request GitHub Actions passed on the prior reviewed PR #176
  head `a2d8d70e7d4407ddc1e64e958449005783c5bd73` (runs `50986722239` and
  `50986729769`; this validates CI only). Subsequent documentation corrections
  require fresh validation on the updated head.
- [ ] Browser-test desktop, tablet and mobile layouts; inspect console and
  network failures.
- [ ] Re-run the production-vs-Sandbox evidence matrix after the admin ship
  editor and boss/enemy showrooms are available.
- [x] Review the PR diff and confirm migration `0010_futuristic_ship_design.sql`
  is included.
- [x] Post-merge deployment workflow applied remote D1 migrations before
  deploying the Worker (run `49703018106`).
- [ ] Verify production access, saved preferences, all styles, and server-side
  profile persistence after deployment.
- [ ] Update changelog and release notes if a release-note destination is
  established; no root- or `docs/`-level changelog file was present in the
  inspected repository listing.

## Definition of done

The project is ready for release only when the implementation and visual/access
checks pass, owner-dependent design and licensing decisions are resolved, the
final validation workflow is green on the final branch head, and the production
migration/deployment path is verified. Browser verification and owner approvals
cannot be inferred from code review alone.
