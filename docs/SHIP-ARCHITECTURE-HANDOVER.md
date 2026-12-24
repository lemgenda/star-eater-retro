# Star Eater Retro: Project Handover

This is the only current handover. It holds the state of the project, the
approved style contract, the architecture rules and the rules for evidence.

- **Last reviewed:** 2026-12-24, against `main` at `bf81063` (v0.54.5)
- **Repository:**
  [lemgenda/star-eater-retro](https://github.com/lemgenda/star-eater-retro)
- **Production:** `/merry-fucking-xmas/` on `www.lemgenda.hr`

Where to find the rest:

- **Open work, A1 to A8 and later:**
  `docs/MODULAR-SHIP-PROJECT-COMPLETION-CHECKLIST.md`. It sets the order of
  work.
- **Game rules and numbers:** `docs/game-design-spec.md`.
- **Assets:** `docs/assets/README.md` for the inventory and
  `docs/assets/asset-licensing.md` for origin and licence.
- **Milestones, evidence and release readiness:**
  `docs/tracking/completion-report.md`.
- **History:** `docs/archive/`. The archived documents are evidence, not
  instructions.

If two documents disagree, the game design specification decides the game rules,
Section 2 below decides how a style looks, and the checklist decides what is
open. Report the contradiction and correct the losing document.

## 1. Current state

- **Version on `main`:** 0.54.5, from `bf81063`, the merge of PR
  [#183](https://github.com/lemgenda/star-eater-retro/pull/183). The production
  check below was made for 0.54.2 and has not been repeated.
- **Production check, 2026-12-23:** all 474 public files on `www.lemgenda.hr`
  were identical to the built files (`deploy` branch commit `3b98987`). GitHub
  Pages serves 0.54.2 as well.
- **Leaderboard:** the build variable `LEADERBOARD_URL` points to
  `https://lemgenda.hr/merry-fucking-xmas/api`, and scores load on both sites.
  Signing in and saving a score were not tested there.
- **Validation of 0.54.2, 2026-12-23:** 1,195 tests passed and 1 is marked todo
  (the Futuristic size budget); 90.14% of lines are covered (the gate is 80%);
  28 of 28 browser scenarios passed; lint, build, W3C and audit were clean.
- **Active phase:** Workstream A. None of A1 to A8 is closed. A1 comes first.
- **Style contract:** no style fully meets Section 2 yet. Version 0.55.0 adds
  the prepared-image HUD, collectables and boss projectiles of Futuristic. The
  checklist names the gaps under A1.
- **Assets:** 710 files, 33.42 MiB. 580 of them have no recorded licence, so the
  collection is not legally cleared.

### Open pull requests

- #184 to #189 (v0.55.0 to v0.59.0) are in `main`: the owner merged #189 on
  2026-12-24, which contains the others. GitHub Pages and the Worker, with the
  migration `0012_weapon_loadout.sql`, were deployed. The web host had not
  fetched the build yet: it still served the one of 2026-12-23, 01:13 UTC, so its
  cron job (`docs/hosting-lemgenda.md`, Section 5) needs a check.
- The owner decided on 2026-12-24 to close the drafts #173 and #175. Their useful
  parts were saved in v0.58.1; their branches stay. Not taken over: the audio
  replacement and its register, the HUD atlas and the reports, which newer work
  has overtaken.
- #190 (v0.60.0) is in `main`, and `lemgenda.hr` serves it: on 2026-12-24 all 16
  pages, scripts and style sheets were identical to the built files. Modern
  projectiles and collectables are the icons the owner chose on 2026-12-24, and
  Retro draws pixel bitmaps of the same subjects.
- #191 (v0.61.0) is in `main`. It rebuilds the Futuristic HUD as the owner marked
  it for the campaign.
- The pull request of v0.62.0 follows. It gives Endless its missions and the
  matching Futuristic HUD. The owner wants the same HUD work for Modern and Retro
  next. The Worker and the game must be deployed together, because the limits for
  plausible scores change.

### Files to protect

`scripts/headless_bridge.mjs` and `public/models/shooter_agent_gru.onnx` belong
to the owner's training of an AI player and enemy admiral. Version 0.54.3 brings
the versions saved on the branch `claude/ai-training-snapshot` (`3d6827d`) into
the project. Do not delete either file, and replace them only with files the
owner supplies.

## 2. Scope, architecture and invariants

### Definitive visual-style contract — owner-approved 2026-12-19

These definitions are the authority for implementation, asset decisions and
visual acceptance. The reference games below communicate visual direction only;
do not copy their art or assets. All three styles retain the same
gameplay/simulation rules. They are distinct rendering and UI systems, not
interchangeable colour themes.

#### Retro 8-bit — Galaga-like arcade pixel art

- **Ship, game sprites, objects and gameplay effects:** pixel-art forms drawn
  directly on canvas; no dependency on prepared hull/component sprite sheets.
- **Animation and cut-scenes:** gameplay-like, integrated with play rather than
  separate cinematic sequences.
- **HUD:** canvas-drawn as much as practical, including icons, meters, counters,
  panels and decorative UI. HTML/CSS may remain where needed for semantic
  controls, keyboard/accessibility behavior, text input or robust layout; this
  is an implementation accommodation, not the preferred visual renderer.
- **Fonts and dialogs:** retro pixelated arcade styling, including pixel-style
  icons and typography.
- **Visual reference:** Galaga.

#### Modern 2D — Nova Drift-like clean vector presentation

- **Ship components, game sprites and objects:** Iconify SVG or pure CSS only.
  No additional raster or other prepared image assets (including PNG, WebP, JPEG
  or image-sheet animation frames), except the approved background files below.
- **Approved exception, confirmed by the owner on 2026-12-23:** the Modern
  background WebP tiles and galaxy objects are permitted. They are the 42 files
  in `assets/images/styles/modern/background/`. The exception covers no other
  artwork: ships, components, enemies, projectiles, collectables, effects, HUD
  and dialogs stay SVG or CSS.
- **Effects:** HTML/CSS only (including CSS animation); no canvas-drawn,
  raster-image or image-sheet effects. The owner approved two SVG deviations on
  2026-12-22: the purple wave and the boss glow. No other effect has that
  approval (Section 4).
- **Animation and cut-scenes:** gameplay-like.
- **HUD and dialogs:** HTML/CSS, clean and sharp, with straight lines and solid
  colours. Gradients are not allowed.
- **Icons:** Iconify SVG or CSS equivalents; preserve each icon's meaning and
  accessible label.
- **Visual reference:** Nova Drift.

#### Futuristic 3D — AstroMenace-like futuristic presentation

- **Ship components, game sprites and game objects:** prepared WebP image-sheet
  sprites.
- **Effects:** prepared WebP image sheets for major/complex effects. Small
  transient effects (for example brief muzzle flashes, impact sparks and
  shield-hit flashes) may use CSS or code-generated rendering; they do not
  require WebP sheets.
- **Animation and cut-scenes:** gameplay-like.
- **HUD:** prepared image elements are required throughout the HUD, not merely
  for backgrounds or framing. This includes buttons, meters, counters, panels
  and modal controls.
- **Fonts and dialogs:** futuristic typography and presentation, with prepared
  image elements used as backgrounds.
- **Visual reference:** AstroMenace.

#### Cross-style rules

- Do not use the visual reference games as asset sources; create or license
  original project assets.
- Keep gameplay, hitboxes, damage, firing, movement, score bounds and
  progression independent of visual style.
- Dynamic gameplay state must continue to drive the correct visual state; a
  prepared image must not become a substitute for live gameplay data.
- The owner-approved exceptions above are deliberate: Retro HUD is canvas-first
  but may retain functional DOM controls; Modern has no additional image assets
  apart from its background WebP tiles and galaxy objects; Futuristic small
  transient effects may be CSS/code-generated.

### Canonical Futuristic designs

- Standard designs: `comet`, `hunter`, `shadow`, `striker`, `thunder`.
- Seasonal design: `santa`.
- Legacy aliases: `white` → `hunter`, `black` → `shadow`, `blue` → `comet`,
  `cherry` → `striker`.
- Santa uses the top-down six-layer/ten-level sheet structure. Seasonal
  availability is inclusive from December 15 through January 15 and must use the
  shared availability helper.
- Do not reintroduce obsolete left/right/three-view sheet dependencies.

### Six independent ship components

1. Engine
2. Shield
3. Hull / Structural Integrity
4. Projectile weapon
5. Beam weapon
6. Ion Core

Progression columns are independent. Do not conflate component visibility, rank
selection, tint, animation, or shield state.

### Architecture ownership

- Shared ship-presentation contract owns layer order, visibility, tint,
  variation, animation/presentation rules and mount data.
- Shared geometry and painter helpers should be consumed by production and
  sandbox wherever possible.
- Production adapters map live progression/mastery and appearance state into the
  shared contract.
- Sandbox imports/exports the production appearance schema and workbench
  settings; it must not maintain parallel rules.
- Retro hull uses shared normalized pixel-native `retroHull()`; Modern hull uses
  `buildModernShipSvg()`; Futuristic uses `PlayerPainter` and top-down sheets.
- Player Ion Pulse, projectile tracer and beam-segment rendering have shared
  production/sandbox helpers. This does not imply enemy-effect parity.

### Non-negotiable invariants

1. Preserve all six independent component progression tracks.
2. Preserve canonical Futuristic IDs and deliberate legacy normalization; an
   unknown legacy design must not invalidate unrelated valid appearance fields.
3. Preserve player appearance/profile data and unrelated settings when importing
   or defaulting one field.
4. Keep hull and shield orientation independent.
5. Preserve complete asymmetric mount tables and point ordering through every
   persistence/import/export route.
6. Keep shared layer order and sheet-row mapping authoritative.
7. Presentation-only changes must not alter simulation, damage, firing, movement
   or progression.
8. Enforce the complete owner-approved style contract in Section 2: Retro
   canvas/pixel-art with canvas-first HUD; Modern Iconify SVG or CSS only with
   no additional images (apart from the approved background tiles and galaxy
   objects) and no gradients; Futuristic WebP-sheet ship/object art and complete
   prepared-image HUD, with CSS/code permitted for small transient effects.
9. Modern ship components and game objects must not acquire raster-image
   fallbacks. Modern decal output remains part of the shared SVG/component
   rendering; do not add a duplicate decal overlay.
10. Retro HUD implementation should use canvas wherever practical while
    retaining accessible/semantic DOM controls where functionally required.
11. Futuristic prepared-image HUD coverage includes buttons, meters, counters,
    panels and modal controls; it is not satisfied by image-backed backgrounds
    alone.
12. Shield capacity/upgrade, current shield pool, sprite opacity, CSS fallback
    thickness, geometry and compositing are distinct concerns.
13. Never treat asset existence, source-contract tests, unit tests, DOM tests,
    browser tests, screenshot/pixel-diff review and deployed-CDN smoke tests as
    interchangeable evidence.

### Collectable catalogue — implemented and planned scope

This catalogue is the authoritative inventory of pickup kinds currently
registered in `COLLECTABLE_KINDS`, implemented in `PICKUP_EFFECTS`, and
configured in `data/game.json`. “Implemented” means the kind has a registered
runtime effect; it does not imply that it uses the normal timed spawn table.
Spawn eligibility is conditional: the shared spawn rules prevent
duplicate/pending drops and require that a pickup can still help.

- Collectable: Gold Star
  - Status: Implemented
  - Effect on collection: Adds 1 level-progress point and awards Gold Star
    score; participates in the campaign pickup combo.
  - Acquisition / eligibility: Generated by the level's gold/progress system,
    not one of the five normal timed-table entries.
- Collectable: Green Star
  - Status: Implemented
  - Effect on collection: Freezes enemies and slows the boss for the configured
    freeze duration; awards score and participates in the combo.
  - Acquisition / eligibility: Normal timed table from campaign level 4 (rarity
    2); also boss encounter drops.
- Collectable: Blue Star
  - Status: Implemented
  - Effect on collection: Activates Star Power for its configured duration;
    awards score and participates in the combo.
  - Acquisition / eligibility: Normal timed table from level 6 (rarity 3); also
    boss encounter drops from the configured phase.
- Collectable: Purple Star
  - Status: Implemented
  - Effect on collection: Starts the Purple Wave from the pickup position;
    awards per-enemy wave score and participates in the combo.
  - Acquisition / eligibility: Awarded by the configured kill-streak condition
    without taking damage; Endless streak threshold is configured in
    `data/endless.json`.
- Collectable: Red Rocket
  - Status: Implemented
  - Effect on collection: Adds one life, up to the player's maximum lives.
  - Acquisition / eligibility: Normal timed table from level 13 (rarity 7);
    refused by spawn eligibility when already at max lives.
- Collectable: Azure Bomb
  - Status: Implemented
  - Effect on collection: Damages the active boss by the configured share of its
    maximum HP; awards score and participates in the combo.
  - Acquisition / eligibility: Boss-linked bomb drops; not a normal timed-table
    entry.
- Collectable: StarBlaster
  - Status: Implemented
  - Effect on collection: Equips/unlocks the StarBlaster weapon.
  - Acquisition / eligibility: Weapon unlock pickup; marked as a rare-cue item.
- Collectable: Bullet
  - Status: Implemented
  - Effect on collection: Adds 1 bullet to the magazine.
  - Acquisition / eligibility: Normal timed table from level 61 (rarity 4);
    eligible only when magazine has room. Also appears through configured bullet
    drops.
- Collectable: Ammo Storage
  - Status: Implemented
  - Effect on collection: Raises magazine capacity by one component level in
    Endless; applies the legacy fixed capacity increase in Campaign.
  - Acquisition / eligibility: Normal timed table from level 61 (rarity 6); only
    while capacity can still grow.
- Collectable: Welding Set
  - Status: Implemented
  - Effect on collection: Repairs 30 hull HP, capped at hull maximum.
  - Acquisition / eligibility: Endless repair pickup; only eligible while hull
    is damaged.
- Collectable: Hull Plate
  - Status: Implemented
  - Effect on collection: Raises maximum hull by 10 and adds the same 10 HP to
    current hull, capped by the hull maximum.
  - Acquisition / eligibility: Endless health upgrade; only while hull maximum
    is below its cap.
- Collectable: Shield Upgrade
  - Status: Implemented
  - Effect on collection: Raises shield capacity by 10 (and fills that increase)
    and increases shield regeneration by 0.4 HP/s, each up to its cap.
  - Acquisition / eligibility: Endless health upgrade; only while capacity or
    regeneration can still grow.
- Collectable: Bullet Pack
  - Status: Implemented
  - Effect on collection: Adds 5 bullets.
  - Acquisition / eligibility: Endless consumable; only while the magazine has
    room.
- Collectable: Battery Pack
  - Status: Implemented
  - Effect on collection: Adds 50 energy, capped at energy capacity.
  - Acquisition / eligibility: Endless consumable; only while energy has room
    and the beam is unlocked.
- Collectable: Battery Bank
  - Status: Implemented
  - Effect on collection: Raises energy-cell capacity by one component level in
    Endless; applies the legacy fixed capacity increase in Campaign.
  - Acquisition / eligibility: Endless capacity upgrade; only while capacity can
    still grow.
- Collectable: Save Token
  - Status: Implemented
  - Effect on collection: Adds one Save Token to the run/account handoff, up to
    the token cap.
  - Acquisition / eligibility: Only for signed-in Ace accounts with token
    capacity available.
- Collectable: Load Token
  - Status: Implemented
  - Effect on collection: Adds one Load Token to the run/account handoff, up to
    the token cap.
  - Acquisition / eligibility: Only for signed-in Ace accounts with token
    capacity available.
- Collectable: Structural Element
  - Status: Implemented
  - Effect on collection: Raises Structural Integrity by one level; increases
    maximum hull from 100 to 1,000 across 10 upgrades.
  - Acquisition / eligibility: Endless component pickup; one per level, rarity
    rises from 4 to 12; stops spawning at level 10.
- Collectable: Armour Plate
  - Status: Implemented
  - Effect on collection: Raises Armour Plating by one level; reduces hull
    damage by 0.9 per level, from 0 to 9.
  - Acquisition / eligibility: Endless component pickup; rarity rises from 6 to
    15; stops spawning at level 10.
- Collectable: Shield Generator
  - Status: Implemented
  - Effect on collection: Raises shield absorption by 1 per level and hull
    repair on a fully absorbed shield hit by 1 per level.
  - Acquisition / eligibility: Endless component pickup; rarity rises from 5 to
    15; stops spawning at level 10.
- Collectable: Engine Parts
  - Status: Implemented
  - Effect on collection: Raises Maneuvering Thrusters by one level; reduces
    coasting drift by 0.05 per level, up to 0.50.
  - Acquisition / eligibility: Endless component pickup; rarity rises from 6 to
    15; stops spawning at level 10.
- Collectable: Star Energy
  - Status: Implemented
  - Effect on collection: Restores 50 shield HP, capped at shield maximum.
  - Acquisition / eligibility: Endless shield resource pickup.
- Collectable: Alien Laser
  - Status: Implemented
  - Effect on collection: Unlocks the Nose Beam once per Endless run.
  - Acquisition / eligibility: Endless-only, one-time unlock; eligible once
    Structural Integrity reaches the configured level (currently level 5).

**Normal timed-table rarity and unlock levels:** Green Star 2 / level 4; Blue
Star 3 / level 6; Red Rocket 7 / level 13; Bullet 4 / level 61; Ammo Storage 6 /
level 61. Other acquisition methods are described under "Acquisition /
eligibility" in each entry above; do not infer a timed-table rarity for them.
Endless component pickups use their component's next-upgrade rarity rather than
a fixed rarity. Quartermaster shifts Endless consumables toward more common
rarity; it does not alter component upgrade rarity.

**Planned items:** No additional named, unimplemented collectable kinds are
specified in the current handover or current collectable-kind registry. The 23
entries above are all registered and have runtime effects. Future proposals must
be added here as **Planned** (with an explicit effect and acquisition rule)
before implementation; do not label an implemented pickup as planned merely
because its spawn route or visual integration still needs audit. Boss rewards
such as Radar, Shield, Ion Pulse, Extended Power, Endless, Ammo Storage and
Energy Storage are reward/unlock events, not additional collectable kinds unless
a separate pickup kind is explicitly introduced.

## 3. Evidence and completion policy

- A checklist parent item is complete only when all acceptance criteria written
  under that item are satisfied.
- A focused PR closes only its stated regression. It does not automatically
  close the broader audit item containing it.
- Unit tests and draw-call assertions prove selected runtime outputs, not
  browser-rendered appearance.
- DOM/source-contract tests prove source integration/structure, not actual
  canvas pixels.
- Playwright browser tests prove only the states, sizes, presets and
  interactions they actually exercise.
- Visual sign-off requires reviewing actual rendered game and sandbox output.
  Screenshot/pixel-diff evidence must be identified separately from visual
  judgement.
- Deployment workflow success proves the workflow completed on the recorded
  commit; it does not by itself prove CDN cache behavior or every production
  asset URL.
- If the design specification is silent (notably same-target overlap stacking
  for dual wing beams), record the decision as unresolved. Do not invent
  gameplay semantics.

## 4. Decisions that wait for the owner

The checklist holds the details, under P5 and A1.

- Origin of the 162 images added on 2026-12-23 and of the 16 enemy shot and beam
  images replaced on 2026-12-24.
- Licences of the audio, the achievement badges and the style artwork, and
  whether to credit Game-icons.net on the public pages.
- Whether two wing beams on one target should both deal damage, as they do
  today.
- The balance of the two- and three-shot blaster volleys in Endless Mode.
- Modern effects in SVG: the ion ring and the boss transition ring. The purple
  wave and the boss glow are already approved.
- Modern boss wrecks: the SVG layer that shows them, and separately the raster
  boss image embedded in it.
- Any new or replacement Retro background. None is approved; the existing one
  stays until the owner supplies or approves a replacement.
- Mount marks A to F, the mastery goals (D-07) and the missing
  `Futuristic3D.jpg` reference.
- Retro fractional pixel scaling and the Exo 2 font fallback.
- Whether the Santa season in `docs/events/santa-season-2026.md` is still
  wanted, and its six open decisions. The Santa ship is available until
  January 15.
- Whether the Futuristic beam weapon should be drawn above the hull, as draft
  #173 proposed. Today the hull covers it.

## 5. Required GitHub workflow

1. Start from latest `main`; verify its SHA before branching.
2. Follow the completion checklist strictly top to bottom. Do not start a later
   parent item while the current parent remains open.
3. Use one focused branch and one coherent audit/fix per PR where practical.
4. Make the smallest root-cause implementation and regression test together.
5. Check push CI and PR CI against the exact same latest head SHA.
6. On failure, inspect the failing job and relevant logs, identify the first
   actionable failure, fix it, push and rerun. A green run on an older SHA does
   not validate a newer commit.
7. Keep PRs open until the user explicitly merges. Never merge on the user's
   behalf.
8. After merge, verify the merge commit and merge-triggered cPanel/Pages runs
   against that exact SHA.
9. Update this document after every meaningful merge. Verify the merged document
   content on `main`; do not assume a documentation PR's intended changes
   persisted.
10. Update the state in Section 1, the completion checklist and the pull request
    register (Section 7) together. Remove superseded next-task instructions
    rather than appending contradictory history.
11. Report PR URL, branch, exact head SHA, exact-head CI results, merge SHA,
    deployment results and remaining blockers. Never report green from partial
    evidence.

## 6. Project references

- Repository: <https://github.com/lemgenda/star-eater-retro>
- Game design specification: `docs/game-design-spec.md`
- Shared ship presentation:
  [PR #54](https://github.com/lemgenda/star-eater-retro/pull/54)
- Shared mount geometry/rendering:
  [PR #55](https://github.com/lemgenda/star-eater-retro/pull/55)
- Sandbox/production appearance schema:
  [PR #56](https://github.com/lemgenda/star-eater-retro/pull/56)
- Retro hull painter:
  [PR #88](https://github.com/lemgenda/star-eater-retro/pull/88)
- Modern production progression runtime test:
  [PR #91](https://github.com/lemgenda/star-eater-retro/pull/91)
- Futuristic production progression-column runtime test:
  [PR #92](https://github.com/lemgenda/star-eater-retro/pull/92)
- Futuristic partial shield-opacity runtime test:
  [PR #93](https://github.com/lemgenda/star-eater-retro/pull/93)

## 7. Pull request register

PRs #52 to #170 are recorded with their evidence in
`docs/archive/ship-handover-2026-12-20.md`, Section 5. Later ones:

- [#171](https://github.com/lemgenda/star-eater-retro/pull/171): reconciled the
  Futuristic asset inventory and the A1 audit baseline. Merged at `a5ea9d2`.
- [#172](https://github.com/lemgenda/star-eater-retro/pull/172): shared style
  assets and randomised Futuristic backgrounds. Merged at `46698a7`.
- [#174](https://github.com/lemgenda/star-eater-retro/pull/174): fixed an asset
  inventory drift that blocked CI. Merged at `7077d3b`.
- [#176](https://github.com/lemgenda/star-eater-retro/pull/176): reconciled the
  Modern and Futuristic style assets. Merged at `a792e4a`.
- [#177](https://github.com/lemgenda/star-eater-retro/pull/177): repaired the
  browser gate, the style layers and the asset provenance records (v0.53.3).
  Merged at `b92c807`.
- [#178](https://github.com/lemgenda/star-eater-retro/pull/178): single space
  objects and reworked HUD art (v0.54.0 and v0.54.1). Merged at `5d8a8ed`.
- [#179](https://github.com/lemgenda/star-eater-retro/pull/179): asset notes
  point to the shared assets folder (v0.54.2). Merged at `9f79ada`.
- [#180](https://github.com/lemgenda/star-eater-retro/pull/180):
  consolidated the handover and the checklist.
  Merged at `12b5011`.
- [#181](https://github.com/lemgenda/star-eater-retro/pull/181):
  campaign rules in the training simulator (v0.54.3).
  Merged at `865844f`.
- [#182](https://github.com/lemgenda/star-eater-retro/pull/182):
  tests for saves, scores, accounts and combat (v0.54.4).
  Merged at `ac94b3d`.
- [#183](https://github.com/lemgenda/star-eater-retro/pull/183):
  British English in the editor spell checker (v0.54.5).
  Merged at `bf81063`.

## 8. Next session

1. Read this document, then the checklist.
2. Check the SHA of `main` against Section 1. If it moved, update Section 1
   first.
3. Continue with A1. Do not start A2 until A1 is closed.
4. Do not infer visual equivalence from shared helpers or unit tests. No full A1
   visual sign-off exists.
