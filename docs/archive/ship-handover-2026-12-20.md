# Star Eater Retro — Ship Architecture Handover (SSOT)

> **Historical record, not a work instruction.** This is the ship handover as it
> stood on 2026-12-20, archived on 2026-12-23. The recorded text is unchanged;
> long lines were wrapped, wide tables became lists and the P5 heading was
> split. Passages marked "Archive note", and the words in brackets in the
> headings of Sections 6 and 8, were added on 2026-12-23.
>
> "Current", "latest", "active" and "next" mean 2026-12-20 throughout, including
> the task order in Sections 1 and 4. No test, workflow run or deployment
> recorded here closes a current A1 to A8 item.
>
> The current documents are `docs/SHIP-ARCHITECTURE-HANDOVER.md` (state and
> rules) and `docs/MODULAR-SHIP-PROJECT-COMPLETION-CHECKLIST.md` (open work).

**Last audited:** 2026-12-20  
**Repository:**
[lemgenda/star-eater-retro](https://github.com/lemgenda/star-eater-retro)  
**Production path:** `/merry-fucking-xmas/` on `www.lemgenda.hr`  
**Status authority:** This file is the single source of truth for the remaining
ship-architecture audit. The ordered checklist in Section 4 controls task
sequencing. Historical PR entries are evidence, not permission to skip ahead.

## 1. Current repository state

**A1 branch status — verified 2026-12-20:** latest head
`bc06f02a6971801d8f4da454475c90133097eb76` passed exact-head push CI
[#50560318990](https://github.com/lemgenda/star-eater-retro/actions/runs/50560318990)
and PR CI
[#50560322232](https://github.com/lemgenda/star-eater-retro/actions/runs/50560322232).
The branch's asset reconciliation records 375 tracked files under `assets/`,
including 99 nested Futuristic images; the 375-entry manifest has zero missing
paths, stale paths or size mismatches. Of the 99 Futuristic images, 27 are
integrated ship/boss/enemy sprites and 72 remain outside runtime presentation
(52 VFX, nine HUD atlases and 11 background/spawnable-object images). PR #171
remains draft. Green CI validates this head's tests and build, not the
outstanding rendering-contract, asset-integrity, runtime-parity or
visual-evidence requirements.

- **Current `main`:** `3d57d00a4670840192b3e9f3679a5b5565743760` (verified from
  the live branch ref on 2026-12-20).
- **Latest merged PR:**
  [PR #170](https://github.com/lemgenda/star-eater-retro/pull/170),
  `docs: record initial A1 cross-style runtime matrix`; subsequent image cleanup
  is commit `a4f3a7037626e56f84343e97e5074da450df00ff`.
- **PR #169 exact-head validation:** initial checks failed at
  `a1c74c4a49b52407a616f2eb026853f37b506cc3` on Markdown ordered-list lint;
  corrected at `9807194e9435edcbec4a18b341aeec1d0c77b8df`, then merged.
- **PR #169 merge:** `769f53b1d29ad8f0fb542f0251912a5f836b3124`.
- **PR #170 merge-triggered deployment:** GitHub Pages
  [#50448215023](https://github.com/lemgenda/star-eater-retro/actions/runs/50448215023)
  and cPanel
  [#50448215017](https://github.com/lemgenda/star-eater-retro/actions/runs/50448215017)
  completed successfully on merge SHA
  `d8aa518235c73bbb998f78b13335d6ebe5f50539`.
- **Latest `main` push validation:** Pages
  [#50451559970](https://github.com/lemgenda/star-eater-retro/actions/runs/50451559970)
  and cPanel
  [#50451559980](https://github.com/lemgenda/star-eater-retro/actions/runs/50451559980)
  failed on `60775342ba3e12f34d6666b23191f76fa9374cfa`; `npm run check` exposed
  the obsolete generic Futuristic registry expectation and the manifest's 49
  stale/108 missing asset paths. The current A1 branch addresses those
  inventory/test failures; exact-head CI is still required.
- **Current audit phase:** P1-A — production/sandbox runtime and weapon parity.
  P1-A remains open. P1-B, P2, P3 and P4 are not the active workstream.
- **Immediate next task:** P1-A / Workstream A / item 1 remains open. Continue
  closing the source-level rendering-contract gaps in both production and
  sandbox: Modern Canvas2D ship/projectile/beam/effect paths, Retro canvas-first
  HUD coverage, and Futuristic prepared-image HUD/effect/object coverage. Do not
  start item 2 until item 1 is closed with implementation and visual evidence.
- **Active implementation branch:** `feature/a1-runtime-audit`, with draft PR
  [#171](https://github.com/lemgenda/star-eater-retro/pull/171) still open and
  not ready to merge. Earlier branch snapshots recorded 95 nested Futuristic
  images and 371 total assets; those counts are historical and superseded by the
  current verified 375-asset / 99-Futuristic-image inventory above. The current
  head includes the manifest reconciliation, shared nested chassis-sheet loading
  in production and sandbox, boss/enemy logical-ID mapping, and the shared
  Futuristic shield fallback. Exact-head browser-gate evidence and the remaining
  source-level mismatches are detailed in the A1 audit below. Do not merge this
  draft.

### What PR #167 actually closed

PR #167 closes the focused boss-side Freeze runtime questions it tested and
corrected:

- Freeze and boss-slow timers now expire after all systems have observed the
  tick's starting active state, preserving the complete configured duration.
- Timer residue at floating-point boundaries is clamped to zero.
- Boss movement and attack scheduler cadence are verified at 50% speed; an
  in-progress attack is preserved rather than canceled.
- Boss-owned Black Hole pull displacement and attack-linked eye lifetimes are
  scaled by the configured boss slow.
- A boss-owned in-flight missile remains frozen for the complete configured
  duration and resumes after thaw.

This does **not** close the ordered cross-style production/sandbox audit, actual
visual sign-off, the full remaining enemy-effect audit, or P1-A as a whole. Boss
enrage, vulnerability windows and phase-transition clocks remain real-time
pending an explicit design rule; do not alter them speculatively.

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
  or image-sheet animation frames).
- **Effects:** HTML/CSS only (including CSS animation); no canvas-drawn,
  raster-image or image-sheet effects.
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
  but may retain functional DOM controls; Modern has no additional image assets;
  Futuristic small transient effects may be CSS/code-generated.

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
   no additional images and no gradients; Futuristic WebP-sheet ship/object art
   and complete prepared-image HUD, with CSS/code permitted for small transient
   effects.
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
level 61. Other acquisition methods are described in the final column; do not
infer a timed-table rarity for them. Endless component pickups use their
component's next-upgrade rarity rather than a fixed rarity. Quartermaster shifts
Endless consumables toward more common rarity; it does not alter component
upgrade rarity.

> **Archive note, 2026-12-23:** "the final column" above means the last column
> of the original collectables table. That table is now the list above, so the
> text is under "Acquisition / eligibility" in each entry.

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

## 4. Remaining work — authoritative ordered checklist

**Execution rule:** Work strictly top to bottom. Finish and verify one parent
item before starting the next. Do not jump to a later item because it has an
easier isolated test or because a related PR was merged.

### P1 — Workstream A: Production/sandbox runtime and weapon parity

#### A1. Cross-style production/sandbox runtime audit — CURRENT TASK

##### A1 current branch checkpoint — 2026-12-20

The active branch is `feature/a1-runtime-audit`, head
`bc8353ac721a56b55f32f3ebab4e6b22b32bb7ca`, tracked by draft PR
[#171](https://github.com/lemgenda/star-eater-retro/pull/171). Exact-head push
CI run
[#50599365200](https://github.com/lemgenda/star-eater-retro/actions/runs/50599365200)
completed successfully. This confirms the current automated checks only; it does
not close A1.

The latest branch asset reconciliation supersedes the older 375-file /
99-Futuristic-file snapshots below: **462 tracked asset files**, including **156
nested Futuristic files**. The manifest contains 462 entries with exact path and
byte-size parity (zero missing and zero stale paths). The Futuristic inventory
currently classifies **27 assets active** and **129 needs-review**. The 129
review entries are not approved for runtime use merely because they are present
in the manifest.

The remaining acceptance blockers are unchanged:

- Modern still routes ship modules, projectiles, beams, enemies, collectables
  and gameplay effects through Canvas2D; the approved Modern contract requires
  SVG/Iconify or CSS for objects/components and HTML/CSS for effects. Update
  2026-12-22: in production the purple wave, ion ring, boss glow, boss
  transition ring and wrecks are painted only by the SVG effects layer
  (`modern-effects-layer.ts`), like the overlay effects. Wrecks still embed a
  rasterised sprite; the other classes above, and the sandbox, remain on canvas.
- Retro production HUD and sandbox telemetry are still DOM overlays rather than
  canvas-first presentation; accessible semantic controls may remain DOM.
- Futuristic prepared HUD atlases and the nested VFX/object assets are not
  comprehensively mapped to production and sandbox runtime states; projectile
  and collectable fallbacks remain.
- Image metadata, frame geometry, transparency and provenance remain unverified
  for substantial parts of the Futuristic inventory. The active integrated image
  payload is still above the 1.5 MiB cap.
- Full production/sandbox state parity and browser-rendered visual evidence
  across representative viewports remain outstanding.

Do not start A2 or merge PR #171 until these acceptance blockers are resolved
and evidenced.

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
    confirmed contract mismatches below; detailed per-state tracing and visual
    review remain open.
  - [ ] Trace each remaining matrix case through both adapters to actual
    rendered output; identify additional bypass paths or different defaults.

##### A1 latest asset-tree delta — 2026-12-19

A fresh recursive Git-tree comparison at head
`f8714b4626e2987b24ca3c07aa3f4bf73ff761ac` supersedes the earlier 384/108 and
371/95 inventory snapshots: 375 tracked asset files, 99 nested Futuristic files,
and 375 manifest entries with exact path and byte-size parity. The current
manifest therefore passes inventory reconciliation, but this is not a substitute
for re-measuring invalidated image metadata or approving the art.

The latest merged image delta includes four additional ten-row beam sheets
(`ships/vfx/beams/vfx_beam_alien.webp`, `vfx_beam_electric7.webp`,
`vfx_beam_ice.webp`, `vfx_beam_void.webp`) and updated Santa green/red beam
sheets. The six sheets remain unapproved for runtime use: previews show
horizontal rectangular bands or blocks, and native alpha bounds, row geometry,
per-row widths and edge continuity have not been verified. Their manifest
entries intentionally retain unknown dimensions/frame/alpha metadata pending
binary measurement. No VFX binary was changed by this reconciliation.

A schema-level metadata audit of the current 99 Futuristic manifest entries
found 74 with unknown dimensions, all 99 with unknown frame counts, 90 with
unknown transparency, 99 without a verified licence, and 72 still marked for
usage review. These are explicit open data-quality/provenance gaps, not inferred
image properties. In particular, do not treat the prior historical statement
that all 108 files had measured dimensions as valid for the current 99-file
tree.

##### A1 Futuristic asset visual inspection — 2026-12-19

Inspection was performed against the actual WebP binaries at A1 head
`85a42bb95be53823e81174d3cf22a6c773d27dcf`, not just filenames or manifest
metadata. These are source-art observations, not runtime integration or visual
sign-off.

- **Confirmed visibly corrupted / requires source repair before slicing or
  integration:** `ships/vfx/explosions/vfx_explosion_fire.webp` (bright
  horizontal bars/rectangular breaks cross the frame strip);
  `ships/bosses/biohazard-titan/vfx/vfx_biohazard_acid_puddle.webp` (long dark
  horizontal bands and white rectangular gaps);
  `ships/bosses/the-machine/vfx/vfx_machine_laser_grid.webp` (repeated
  horizontal bars and block gaps); `ships/player/vfx/vfx_ion_burst.webp`
  (horizontal bars/gaps cut through all rings);
  `ships/bosses/cosmic-horror/vfx/vfx_cosmic_black_hole.webp` (dark striping and
  rectangular breaks);
  `ships/bosses/cosmic-horror/vfx/vfx_cosmic_reality_warp.webp` (horizontal
  striping and breaks);
  `ships/bosses/meteor-commander/vfx/vfx_orbital_strike.webp` (white/black
  rectangular interruptions between and across frames);
  `ships/bosses/skull-reaper/vfx/vfx_death_spiral.webp` (strong red/grey
  horizontal striping through frames);
  `ships/bosses/the-machine/vfx/vfx_machine_rotating_lasers.webp` (multiple
  horizontal bars and rectangular breaks);
  `ships/xmas/vfx/vfx_xmas_wreath_burst.webp` (large multicolour horizontal
  bands through the animation).
- **Beam sheets:** direct binary inspection confirms
  `ships/player/vfx/vfx_beam.webp.webp` and
  `ships/vfx/beams/vfx_beam_plasma.webp` are byte-identical (same Git blob SHA
  `502b9bde17fd14b5d5b1cd06928172be1e23d854`); retain one canonical source and
  correct the duplicate `.webp.webp` naming before integration. The
  player/plasma sheet visibly contains ten stacked horizontal beam variants, but
  the preview does not establish ten distinct gameplay widths or equal row/frame
  rectangles; measure alpha bounds and row geometry before mapping progression.
  `vfx_beam_tachyon.webp` also contains ten stacked horizontal rows with a
  moving energy node; its rows and left/right edge continuity remain unverified.
  A direct visual preview of enemy `vfx_beam_blue.webp` shows a very narrow
  horizontal strip with large blank margins, while `vfx_beam_teal.webp` has an
  irregular/jagged upper edge and visible green banding. These are source-review
  flags, not proof of alpha values; pixel-level alpha bounds and tileability
  tests are still required for every colour and enemy family before slicing.
- **Latest main beam additions (merge
  `5e6deb38deb2f710cf53e52242f61ea15dff3038`, main parent
  `3d57d00a4670840192b3e9f3679a5b5565743760`):** four new ten-row beam sheets
  are now present under `ships/vfx/beams/` (`alien`, `electric7`, `ice`,
  `void`); the two Santa ten-row sheets
  (`ships/xmas/vfx/vfx_xmas_beam_green.webp` and `...red.webp`) were updated.
  The actual WebP previews show ten horizontal rows for each of these six files.
  However, the alien/electric7/ice and both Santa sheets retain conspicuous
  horizontal black/grey/green rectangular breaks or bands at row edges; the void
  sheet also shows repeated bright green blocks/bands along its lower edge.
  These are visible source-art integrity flags. Do not mark the sheets clean,
  tileable, or runtime-ready based on the ten-row appearance. Verify decoded
  alpha bounds and exact per-row dimensions, confirm ten distinct widths per
  row, and test left/right edge continuity after source cleanup. The four new
  beam files and two updated Santa files are included in the manifest with
  refreshed byte sizes and deliberately invalidated dimensions/frame/alpha
  metadata pending measurement.
- **Orientation sample:** the five boss avatar samples and four enemy avatar
  samples inspected are top-down compositions, generally facing toward the
  bottom of the image; no corrective rotation is approved from this sample.
  Verify every variant and projectile independently before accepting the entire
  family.
- **Projectile sample:** blue destroyer/shooter projectile sheets show a central
  electrical projectile, but the preview alone does not establish a consistent
  down-facing axis or transparent bounds; verify alpha bounds and orientation
  from decoded pixels.
- **Further inspected:** Biohazard Summon Pod and Toxic Cloud, Cosmic
  Eye/Ray/Void Blast, Big Meteor Split and Meteor Spread, Reaper Sweep Beam and
  Skull Barrage, Machine Missile Barrage, and Santa green beam. Summon Pod,
  Toxic Cloud, Void Blast and Wreath Burst also show horizontal
  striping/rectangular interruptions; these need source repair. Cosmic Eye, Big
  Meteor Split, Meteor Spread, Skull Barrage and Machine Missile Barrage appear
  as individual top-down sprites in the preview and do not show the same strip
  defect. Cosmic Ray, Reaper Sweep and Santa red/green beams are horizontal beam
  strips; their edge continuity and alpha bounds remain unverified. The blue
  enemy projectile sample is visually centered but the sprite's axis/bounds are
  not yet proven. The blue beam-shooter, Destroyer, Rammer and Shooter avatar
  samples are top-down; the five boss samples are also top-down. This is only a
  representative sample, not approval of all color variants.
- **Orientation correction implemented:** `EntityPresenter` previously applied
  simulation enemy headings directly to all sprite sources, although the
  inspected Futuristic enemy avatars face down (+y) at rest while base/Modern
  vehicle art uses +x. `enemySpriteRotation()` now converts only the Futuristic
  render angle by -π/2; simulation headings remain unchanged. Unit coverage
  verifies Futuristic, Modern and Retro basis behavior. This is a source-level
  correction; browser-rendered visual confirmation remains required.
- **Source integration finding:** `js/modules/render/asset-registry.ts`
  currently globs only boss/enemy root-level `*.webp` files and maps those to
  logical boss/enemy IDs. It excludes all nested `vfx/` folders, `ships/vfx/`,
  and `ships/xmas/vfx/`. The current Fire/Boss/Entity presenters consume
  SpriteCache logical sprite IDs; they do not consume the new VFX sheets.
  Therefore the VFX collection is still inventory-only, not integrated into
  gameplay. The player beam's `vfx_beam.webp.webp` is a ten-row candidate, but
  it must be reconciled with the duplicate-content
  `ships/vfx/beams/vfx_beam_plasma.webp` before selecting a canonical source.
- **Explosion-family inspection:** the Electric, Gas, Ice, Fire and Plasma
  explosion strips all show repeated horizontal coloured bars/rectangular
  interruptions through the animation frames; treat all five as source-corrupt
  pending pixel-level alpha inspection and repair. Organic explosion is
  comparatively clean in the preview, but its frame spacing, alpha bounds and
  dimensions still need verification. The initial six-frame visual impression
  does not prove equal frame cells.
- **Enemy beam/projectile variants:** Pink, Silver and Teal beam strips have
  visible dark/green banding or irregular top/bottom edges; all four enemy beam
  colours need alpha/edge continuity repair or explicit acceptance after
  pixel-level inspection. The Pink/Silver/Teal projectile samples appear
  distinct and vertically oriented, with the point toward the bottom; Blue is a
  centered electrical burst and needs an explicit orientation rule rather than
  blind rotation. Do not infer the remaining enemy family from one colour
  variant.
- **Not yet inspected:** remaining colour variants, all player/Santa ship-sheet
  frames, HUD/background atlases and every individual projectile. No source
  binary has been modified. Do not slice, normalize or integrate the affected
  sheets until the complete image-family audit records native dimensions, frame
  count/layout, alpha/transparency, orientation and edge continuity.

#### A1 initial source-level comparison matrix — 2026-12-19

This matrix records what current main source establishes. “Source confirmed” is
not a claim that browser output has been visually inspected. Production and
sandbox are separate runtime paths; shared helpers alone do not establish
parity.

- State / path: Default ship and progression
  - Retro — production vs sandbox: Production shipLayers adapts world state;
    sandbox builds presentation from local demo state. Both use shared
    presentation contract and Retro hull painter.
  - Modern — production vs sandbox: Production uses shipLayers plus generated
    SVG hull; sandbox uses its own state adapter plus generated SVG hull.
    Attached layers still use canvas painters in both.
  - Futuristic — production vs sandbox: Production and sandbox now load the same
    six chassis sheets from
    `assets/images/styles/futuristic/ships/{player,xmas}`. The generic registry
    maps five nested boss and 16 enemy sprites to the logical IDs in game data.
    The other 72 nested Futuristic images (52 VFX, nine HUD and 11
    background/spawnable-object files) are not loaded by a gameplay presenter.
    Projectiles and collectables still fall back to base design SVGs.
  - Evidence status: Source paths confirmed; full rank-by-rank rendered
    comparison pending. The generic-sprite fallback is a confirmed contract
    mismatch.
- State / path: Movement, thrust and braking
  - Retro — production vs sandbox: Production nozzle, brake nozzles and exhaust
    particles are canvas-drawn; sandbox has its own movement/preview loop and
    canvas effects.
  - Modern — production vs sandbox: Same production canvas nozzle/brake/exhaust
    path; sandbox uses its own canvas loop. Conflicts with approved Modern
    SVG/CSS-only rule.
  - Futuristic — production vs sandbox: Production uses canvas transient
    thrust/exhaust effects around sheet-backed ship; sandbox also uses canvas
    transient effects. Small transient effects are allowed.
  - Evidence status: Source paths confirmed; matching state/output review
    pending.
- State / path: Shield
  - Retro — production vs sandbox: Production and sandbox use shared canvas
    shield painter.
  - Modern — production vs sandbox: Production and sandbox use shared canvas
    shield painter. Confirmed Modern contract violation.
  - Futuristic — production vs sandbox: Production uses the selected sheet
    shield when configured as sprite, otherwise the shared canvas fallback.
    Sandbox now uses the same shared canvas shield painter when the sheet
    fallback is required.
  - Evidence status: Fallback source path now shared; browser output comparison
    pending.
- State / path: Ship-mounted weapons and live fire
  - Retro — production vs sandbox: Production and sandbox use shared canvas
    module painters and shared canvas projectile/beam segment drawing.
  - Modern — production vs sandbox: Production and sandbox use canvas module
    painters and canvas projectile/beam segment drawing. Confirmed Modern
    contract violation.
  - Futuristic — production vs sandbox: Ship-mounted components use WebP sheet
    rows; live projectile/beam visuals use shared canvas drawing. Major-effect
    inventory remains open.
  - Evidence status: Source paths confirmed; all ranks/mounts and effect states
    pending.
- State / path: Damage, hit and transient effects
  - Retro — production vs sandbox: Production overlay/player effects are
    canvas-rendered; sandbox uses its own canvas demo effects.
  - Modern — production vs sandbox: Production overlay/player effects are
    canvas-rendered; sandbox uses its own canvas demo effects. Classify each
    path against Modern SVG/CSS-only rule.
  - Futuristic — production vs sandbox: The remaining nested inventory includes
    52 VFX images, but source inspection found no runtime references to these
    files. Their use as major/complex effects is not yet implemented or visually
    verified.
  - Evidence status: Effect-by-effect classification and visual review pending;
    nested Futuristic VFX integration is a confirmed gap.
- State / path: HUD and controls
  - Retro — production vs sandbox: Production HUD is DOM/HTML with external SVG
    icon files; sandbox HUD is a separate HTML overlay. Neither is canvas-first
    as required for Retro.
  - Modern — production vs sandbox: Production uses DOM/HTML HUD with SVG file
    icons; sandbox uses HTML HUD. Iconify provenance and complete icon/state
    coverage are not established.
  - Futuristic — production vs sandbox: Nine nested Futuristic HUD images are
    now present in the asset inventory, but production and sandbox HUD code does
    not load them; both still use common HTML/DOM HUD structures.
  - Evidence status: Source-level contract mismatches recorded; visual/HUD asset
    inventory pending.
- State / path: Style switch and loading/fallback
  - Retro — production vs sandbox: Production switches sprite cache/style and
    enables pixel-grid rendering; sandbox changes its own style and presentation
    path.
  - Modern — production vs sandbox: Production changes canvas renderer style and
    uses generated inline SVG hull while other layers remain canvas; sandbox
    switches between canvas layers and HTML SVG hull.
  - Futuristic — production vs sandbox: Production requests sheets
    asynchronously and retries failed loads; sandbox has separate
    processed-sheet cache and silhouette/CSS shield fallback.
  - Evidence status: Lifecycle differences identified; transition and
    failure-state browser tests pending.

##### A1 production renderer source trace — source inspection, not visual sign-off

- Production path: `js/modules/render/renderer.ts`
  - Rendered responsibility: Owns one Canvas 2D surface and invokes Arena,
    Entity, Boss, Fire, Player and Overlay presenters back-to-front.
  - Modern contract impact: The entire scene is currently a Canvas 2D
    composition; an inline SVG hull does not make the Modern scene SVG/CSS-only.
  - Sandbox comparison still required: Sandbox has a separate canvas loop and
    must be compared for equivalent state/defaults, not just shared painter
    calls.
- Production path: `arena-presenter.ts`
  - Rendered responsibility: Draws hazards, enemy/boss beam telegraphs and live
    beams, black holes and radar cues with Canvas paths, gradients and text.
  - Modern contract impact: These are gameplay objects/effects rendered on
    canvas; classify each as SVG/CSS migration work.
  - Sandbox comparison still required: Trace the sandbox obstacle/beam preview
    and radar equivalents against the same states.
- Production path: `entity-presenter.ts` + `collectable-painter.ts`
  - Rendered responsibility: Draws regular enemies and collectables using
    SpriteCache plus Canvas glow, gradients, rings, transforms and twinkles.
  - Modern contract impact: Modern currently depends on image-backed sprites and
    Canvas effects; collectable animation is not HTML/CSS.
  - Sandbox comparison still required: Sandbox demo objects and pickup states
    need equivalent per-kind coverage.
- Production path: `boss-presenter.ts`
  - Rendered responsibility: Draws boss sprites, eyes, transition rings and
    wrecks; wreck motion/opacity is Canvas-driven.
  - Modern contract impact: Boss art is image-backed through SpriteCache;
    transition/wreck presentation uses Canvas.
  - Sandbox comparison still required: Verify every boss type, phase,
    vulnerability and death/wreck state in both runtimes.
- Production path: `fire-presenter.ts`
  - Rendered responsibility: Draws hostile projectile sprites, player
    StarBlaster shots, Nose/Dual Laser beam segments and Purple Star waves.
  - Modern contract impact: Player shots/beams and waves are Canvas effects;
    projectile sprites use SpriteCache and currently have a base fallback where
    no Futuristic mapping exists.
  - Sandbox comparison still required: Compare each projectile kind, weapon rank
    and beam state in sandbox, including first-blocker clipping.
- Production path: `player-presenter.ts` + `player-painter.ts` +
  `ship-module-painter.ts`
  - Rendered responsibility: Draws exhaust, Ion Pulse, ship layers, engine/brake
    nozzles, weapon modules and shields. Modern hull is generated as SVG but
    loaded/drawn into the Canvas; attached modules and transient effects remain
    Canvas-drawn.
  - Modern contract impact: The complete Modern ship and effects do not meet the
    SVG/CSS-only contract.
  - Sandbox comparison still required: Compare all six component tracks,
    visibility, rank changes, tint, mounts and fallback transitions.
- Production path: `overlay-presenter.ts` + `effects.ts`
  - Rendered responsibility: Draws particles, shock rings, score popups, pickup
    flyers, rare markers, fallback ring, hit tint, boss flash and warp border.
  - Modern contract impact: These effects are Canvas-only today; the Modern
    contract requires HTML/CSS effects.
  - Sandbox comparison still required: Sandbox has separate demo effects;
    compare movement, timing, reduced motion and failure cases.
- Production path: `js/modules/ui/hud.ts` + production HTML
  - Rendered responsibility: Binds score, level, lives, shield/hull/energy
    meters, ammo, boss bar, power states and touch controls to DOM elements.
  - Modern contract impact: The HUD is DOM-driven, but Futuristic prepared-image
    coverage is not wired; Retro is not canvas-first.
  - Sandbox comparison still required: Sandbox `#hud` is a separate HTML
    telemetry overlay; compare visible fields and controls at desktop/mobile
    sizes.

This source trace narrows the Modern/Retro/Futuristic mismatch owners and paths.
It does not mark a matrix cell complete: each row still needs controlled
live-state fixtures, actual production/sandbox browser captures, observed-output
notes and mismatch remediation.

##### A1 sandbox adapter source trace — source inspection, not visual sign-off

- `sandbox/starship-sandbox.html` imports the production
  `buildShipPresentation`, `ship-module-painter.ts` helpers, mount geometry and
  flight-physics helper. This is genuine shared-contract use for ship
  progression and component painting, but not a shared production world adapter:
  the sandbox synthesizes demo state from its own controls and runs its own
  `loop(now)`.
- The sandbox `loop(now)` maps `8bit/2d/3d` to `retro/modern/futuristic`, builds
  the ship presentation from local slider state, derives a local mount table,
  steps its own flight state, and spawns its own thrust/brake particles. It
  draws its own demo weapon fire, beam preview, Ion Pulse, drones, obstacles,
  floaters and shields into the sandbox canvas.
- Sandbox HUD/telemetry is a DOM overlay (`#hud` / `#telemetry`), not part of
  the production `Hud` class. Its current visible telemetry reports preset,
  selected sheet, view and velocity; it does not represent the full production
  score/progression/power/boss HUD.
- Futuristic player sheets are separately processed by the sandbox sheet cache
  and frame loop. The fallback shield now calls the production `drawShipShield`
  painter, but sheet loading, failure recovery, cache lifecycle and the demo
  state adapter remain sandbox-owned.
- Therefore production/sandbox parity is presently strongest at the shared
  ship-presentation contract, mount helpers and selected painter calls.
  Movement, fire/effect simulation, HUD, image processing and state defaults
  remain separate and must be fixture-tested independently.
- **Sandbox render-path detail (verified in the current file):** the sandbox
  creates its own 2D context from `#gameCanvas` and performs a monolithic render
  loop. That loop draws its own grid, Ion Pulse and particles, environmental
  obstacle telegraphs/live shapes, beam preview segments, hostile-projectile
  dots, drone links/rings/health bars, and sheet-backed or silhouette ship
  output. It invokes the shared player-shot and beam-segment painters, and
  shared engine/engine-glow/beam/projectile/shield module painters for the
  relevant styles, but those calls sit inside independently computed demo state
  and independently rendered surrounding effects. The Futuristic path slices
  prepared sheet rows for hull/components; when no sheet is available it draws a
  CSS-independent Canvas silhouette. The sandbox also retains its own CSS shield
  element for its separate presentation path. These facts mean shared painter
  calls do not establish whole-scene parity.
- **Case-level consequence for Modern:** production's `ArenaPresenter`,
  `EntityPresenter`, `BossPresenter`, `FirePresenter`, `PlayerPresenter` and
  `OverlayPresenter` all receive a Canvas 2D context. The sandbox independently
  draws equivalent demo categories into Canvas 2D. Thus the SVG/CSS-only rule is
  violated not just by the hull-adjacent modules but by
  hazards/telegraphs/radar, enemy and boss sprites, collectables/glows,
  hostile/player projectiles, beams, pulse waves, ship exhaust and attached
  modules, particles, shock rings, pickup flyers, hit/defeat/warp overlays.
  `SpriteCache.get()` additionally rasterizes loaded images into tinted
  HTMLCanvasElements, so image-backed scene sprites still enter the Canvas
  composition even when the source art is SVG or WebP. This is a complete
  category-level source finding, not a visual equivalence finding.
- **Case-level consequence for Retro:** production's `Renderer` applies a
  pixel-grid buffer to the game scene, but that buffer only contains presenter
  output. The visible production HUD remains separate DOM; sandbox grid/gameplay
  is a separate canvas while its telemetry/control overlay remains DOM.
  Therefore the canvas-first requirement is not satisfied by the pixelated scene
  alone. The visible HUD needs a style-specific canvas presentation while
  retaining accessible semantic controls as explicitly scoped exceptions.
- **Case-level consequence for Futuristic:** the production renderer still sends
  most scene categories through Canvas presenters; only selected ship layers,
  boss/enemy sprite assets and sheet-backed ship components use prepared
  imagery. The sandbox similarly combines sheet slicing with Canvas primitives
  and its own HTML telemetry. The nine HUD atlases and 52 VFX files have no
  current gameplay presenter references. Prepared asset presence is therefore
  not equivalent to runtime coverage, and the per-element HUD and VFX gaps
  remain open.

##### A1 effect-class mapping — source references checked against current runtime

- Effect family: Boss attack VFX
  - Production owner / current implementation: `arena-presenter.ts` renders
    hazard/beam telegraphs, live beams, black-hole gradients and arena cues;
    boss attack state originates in boss definitions/attack runtime.
  - Futuristic nested asset candidates: Boss-specific VFX under
    `ships/bosses/*/vfx/` (acid puddle, summon pod, toxic cloud, black hole,
    eye, cosmic ray, reality warp, void blast, meteor split/spread/orbital
    strike, death spiral, reaper sweep, skull barrage, machine laser
    grid/missile barrage/rotating lasers).
  - A1 finding: No current presenter reference to these files; attack visuals
    remain code/Canvas primitives. Per-attack asset-to-state mapping and
    source-art repair are required before integration.
- Effect family: Enemy beam/projectile VFX
  - Production owner / current implementation: `fire-presenter.ts` and
    `arena-presenter.ts` render hostile projectile sprites and beam paths;
    SpriteCache supplies enemy projectile imagery.
  - Futuristic nested asset candidates:
    `ships/enemies/beam-shooter/vfx/vfx_beam_{blue,pink,silver,teal}.webp`;
    `ships/enemies/destroyer/vfx/vfx_beam_*.webp`, `vfx_proj_*.webp`;
    `ships/enemies/shooter/vfx/vfx_proj_*.webp`.
  - A1 finding: Candidate images are inventoried but not referenced by active
    presenter code. Known wrong-colour/strip artefacts prevent safe use pending
    corrected exports and mapping.
- Effect family: Player weapons
  - Production owner / current implementation: `fire-presenter.ts` calls
    `drawPlayerShot` and `drawBeamSegment`; `ship-module-painter.ts` paints
    mounted weapon hardware.
  - Futuristic nested asset candidates: `ships/player/vfx/vfx_beam.webp`,
    `vfx_blaster.webp`; Christmas beam/projectile variants under
    `ships/xmas/vfx/`.
  - A1 finding: Runtime still uses Canvas primitives; prepared player weapon VFX
    are not wired. These are transient/major effect classes that need explicit
    style-specific decisions and browser checks.
- Effect family: Ion Pulse / explosion
  - Production owner / current implementation: `player-painter.ts` paints Ion
    Pulse and ship effects; `ship-module-painter.ts` paints the Ion Pulse ring;
    `effects.ts` owns effect state.
  - Futuristic nested asset candidates: `ships/player/vfx/vfx_ion_burst.webp`;
    six `ships/vfx/explosions/vfx_explosion_*.webp` sheets.
  - A1 finding: No current presenter references. Need identify exact event
    types, atlas frame bounds and timing, and distinguish permitted small
    transient effects from major prepared-image effects.
- Effect family: Exhaust / engine effects
  - Production owner / current implementation: `exhaust.ts` owns exhaust state;
    `player-painter.ts` draws engine/exhaust output and gradients.
  - Futuristic nested asset candidates: No dedicated exhaust image in the
    current 52-file VFX inventory; ship chassis sheets include engine rows.
  - A1 finding: Current effects remain procedural Canvas. Do not infer a
    suitable asset from unrelated ship rows; either retain only explicitly
    permitted small transient exhaust or source/approve a dedicated asset.
- Effect family: Collectable / pickup effects
  - Production owner / current implementation: `collectable-painter.ts` paints
    halos, rings, sprite imagery and pickup animation; `arena-cues.ts` draws
    rare markers and pickup flyers.
  - Futuristic nested asset candidates: No dedicated collectable image in the
    nested VFX group; `extras/resources.png` is a possible atlas but has a grey
    backplate and no verified slice map.
  - A1 finding: Base design SVG fallback and procedural halo/flyer effects
    remain. Extras atlas cannot be treated as clean transparent sprites without
    extraction and visual verification.
- Effect family: Screen / player feedback
  - Production owner / current implementation: `overlay-presenter.ts` draws
    hit/defeat/warp overlays, fallback rings, rare markers and flyers;
    `effects.ts` stores effect lifetimes.
  - Futuristic nested asset candidates: General explosion sheets and selected
    boss/player VFX may apply only after event-role mapping.
  - A1 finding: No one-to-one mapping established. Must verify every overlay
    state, reduced-motion branch, opacity and compositing mode before claiming
    coverage.

**Asset-to-runtime reference audit:** searched the production render modules
`arena-presenter.ts`, `entity-presenter.ts`, `boss-presenter.ts`,
`fire-presenter.ts`, `collectable-painter.ts`, `player-presenter.ts`,
`player-painter.ts`, `ship-module-painter.ts`, `effects.ts`, `exhaust.ts` and
`arena-cues.ts`. The current nested VFX assets are not imported by those
presenters; the prepared images' presence in the manifest is inventory only.
This table is a source-level mapping, not approval of any candidate asset or
proof of rendered parity.

##### A1 confirmed source-level mismatches requiring resolution

1. **Modern is not SVG/CSS-only in either runtime.** Production Renderer is a
   Canvas 2D scene renderer; PlayerPainter and ship-module-painter draw attached
   engine, beam, projectile, Ion Core and shield components on canvas.
   FirePresenter draws player projectiles and beams on canvas. Sandbox calls the
   same canvas module/weapon painters for Modern. Generated inline SVG hull does
   not make the complete Modern ship or game SVG/CSS-only. SpriteCache also
   loads/tints raster assets for scene entities. Inventory these conflicts by
   game-object/effect class before remediation.
2. **Retro HUD is not canvas-first.** Production HUD is DOM-driven
   (js/modules/ui/hud.ts) and index.html supplies HTML HUD elements and SVG file
   icons. Sandbox controls/telemetry are also HTML (#hud).
   Functionality/accessibility exceptions must be deliberately scoped.
3. **Futuristic HUD prepared-image coverage is not implemented in the inspected
   shared HUD structure.** Production uses the common DOM HUD and SVG icon
   files; sandbox has a generic HTML telemetry overlay. The prepared-image
   requirement applies to every HUD element, not only panel backgrounds.
   Complete the asset/state inventory before implementation planning.

   **A1 HUD source trace (confirmed on the current branch):** `index.html` owns
   the shared production presentation: `.topbar-actions` pause/mute buttons;
   `.hud` score, level, lives, shield/hull meters, stars/quota, ammo, energy,
   combo and mini-boss values; `.powers` status rows for Star Power, Radar,
   Shield, Ion Pulse, Nose Beam/heat and Endless; `#boss-bar-wrap`;
   `.touch-controls` stick and shield/ion/fire/beam buttons; plus `.cutscene`
   and `#notice` overlays. Static icon `<img>` elements point to
   `assets/images/branding/*.svg`. `js/modules/ui/hud.ts` binds live world
   values directly into these existing DOM nodes and toggles visibility/status;
   it does not select a style-specific HUD renderer. The same DOM structure
   therefore supplies all three styles. For Retro, the values and control
   overlays are HTML rather than a canvas-first visual HUD. For Modern, the
   shared HTML and external SVG icons are not proof that every HUD
   graphic/control is built from Iconify SVG or CSS. For Futuristic, neither the
   HUD nodes nor their icon sources use the prepared WebP HUD atlases. Sandbox
   separately supplies a generic HTML telemetry/control overlay; it does not
   share a production HUD renderer. This source trace is now explicit, but it is
   not a proposed implementation exception: all three presentation contracts
   remain violated until a style-specific rendering/presentation layer is
   implemented and browser-reviewed. Preserve semantic/accessibility DOM where
   required, but ensure it is not mistaken for the visible style-compliant
   presentation.
4. **Futuristic shield fallback source mismatch — corrected on the A1 branch.**
   The sandbox now calls the same shared canvas `shield()` painter as production
   when the selected preset does not use a sprite shield; the separate CSS-ring
   approximation has been removed. The parity regression test asserts this path.
   Browser-rendered geometry, stroke, opacity, rank bonus and animation still
   require visual review.
5. **The shared adapter boundary is not identical.** Production derives
   ShipLayer[] through shipLayers(world, look, style); sandbox derives it from
   local demo state through buildShipPresentation(...). Shared builders and
   painter calls are parity controls, but adapters and fallback paths still need
   case-by-case comparison.
6. **The current Futuristic image inventory is only partially integrated.** The
   current tree contains 99 nested files under
   `assets/images/styles/futuristic/`: 27 active ship/boss/enemy sprites, 52 VFX
   files, nine HUD atlases and 11 background/spawnable-object images. The 27
   active sprites are the six player/Xmas chassis sheets, five boss sprites and
   16 enemy sprites; production and sandbox load the chassis sheets from the
   shared nested paths, while the generic registry maps the boss/enemy sprites
   to their game-data logical IDs without applying a second tint. The remaining
   72 files (52 VFX, nine HUD and 11 background assets) are not integrated into
   their intended runtime presentation paths. Projectiles and collectables still
   use their current fallback presentation. The full directory is 40,231,033
   bytes (about 38.36 MiB); the 27 currently integrated sprites total 1,691,610
   bytes (about 1.61 MiB), exceeding the recorded 1.5 MiB cap. Compression and
   visual verification, or explicit owner approval of a revised budget, remain
   open. All 99 images still require provenance/licence review; 72 are marked
   for usage review and two exact duplicates remain flagged.

On branch `feature/a1-runtime-audit`, the asset manifest is reconciled against
the current tracked tree: 375 assets total, including 99 nested Futuristic
images, with no missing, stale or size-mismatched manifest entries. The branch
also allows the literal `(1)` filename in the manifest schema and separates the
nested Futuristic image inventory from the generic logical-ID registry test. The
branch now includes inventory/schema/documentation/test reconciliation plus
focused runtime changes: production and sandbox load the six player/Xmas chassis
sheets from the same nested style-asset paths; the generic registry maps five
boss and 16 enemy sprites to their logical IDs; and both runtimes use the shared
canvas shield painter for the Futuristic missing-sheet fallback. The browser
gate builds with a mocked Ace account plus mocked leaderboard, stats and empty
cloud-save responses. It captures production gameplay for all three styles and
sandbox output at desktop/mobile viewports. A test-build-only API now creates
deterministic live-world fixtures for mastery ranks 1/5/10, including all 16
enemy variants, and the harness captures a real first-boss practice run at level
15 for all three production styles plus the remaining four boss definitions at
levels 30/45/60/75 in Futuristic. Sandbox captures include rank 1/5/10
progression for Futuristic, Modern and Retro. Production rank fixtures cover
ship layers, thrust/braking, shields, weapons/fire, hostile
beam/projectile/hazard, collectables and effects; they assert canvas output
changes between ranks. The production harness also injects one transient
Futuristic player-sheet decode failure and asserts the loader retries. The
expanded browser fixtures passed exact-head CI on
`d0e1fe743498a41301f8a6e3e0e7fe48f9708981` (run
[#50496883439](https://github.com/lemgenda/star-eater-retro/actions/runs/50496883439));
its 112-file screenshot artifact was reviewed at full resolution and via a
contact sheet. It confirms the captured production rank 1/5/10 states, boss
states, mobile captures and sandbox preset/rank states render. The captures also
confirm that the shared DOM HUD remains present in all styles, including
Futuristic, so they do not satisfy the style-specific HUD contracts. The rank
captures are deterministic test fixtures, not a complete real-play progression
review; the screenshot set does not establish parity for every matrix cell, all
boss phases/attack families, every weapon/effect, all fallback outcomes or full
HUD states. The corrected Futuristic shield-behind-hull composition is visible
in the reviewed rank captures. This is a bounded screenshot review, not complete
visual sign-off. Remaining coverage includes all boss phases/attack families,
complete production fallback visuals after retry, every weapon/effect and full
HUD states. Earlier browser attempts exposed a readonly nickname fill and the
account page's unconditional save-list refresh; both are now handled in the
harness. No visual sign-off is claimed. Do not mark A1 complete or proceed to A2
until remaining matrix cells, mismatch remediation and visual review are closed.

- [x] Reconcile the asset manifest against the tracked Git tree: 375 files
  total, including all 99 nested Futuristic images; the manifest has zero
  missing paths, stale paths or size mismatches. Of the 99 Futuristic files, 27
  ship/boss/enemy sprites are integrated, 72 remain under usage review, and two
  exact duplicates are separately flagged; all 99 still require
  provenance/licence review.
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
- [ ] Bring the 27-image integrated Futuristic payload (1.68 MiB) under the
  recorded 1.5 MiB cap, or obtain explicit owner approval for a revised cap; the
  recursive inventory test records this as an open budget item.
- [ ] Integrate the remaining 72 nested Futuristic VFX, background and HUD
  assets into their intended production and sandbox rendering paths, with
  focused tests. Add approved Futuristic projectile/collectable sprites or
  explicitly accept the base fallback. Preserve base fallback only where an
  intentional exception is documented.
- [ ] Complete binary-level dimension, alpha/transparency, orientation and
  frame-layout inspection for the current 99 nested Futuristic images. The
  current manifest metadata audit still has 74 unknown dimensions, 90 unknown
  transparency values and 99 unknown frame counts; all 99 lack verified licence
  provenance and 72 remain marked for usage review.
- [ ] Complete source-resolution visual inspection of all 52 current VFX files;
  prior review covered 47 files before the latest five beam assets were added.
  Preliminary classification: many explosion/projectile/boss effects are
  horizontal multi-stage strips; player `vfx_beam.webp` is a multi-row beam
  atlas; several boss/enemy beam files are long beam textures rather than
  ordinary frame strips.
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
  a source-art integrity blocker, not a renderer fallback issue.
- [ ] Correct VFX variant identity before mapping:
  `enemies/shooter/vfx/vfx_proj_pink.webp` visually contains the green
  projectile, while `vfx_proj_tieal.webp` is a white/blue starburst matching the
  player blaster art rather than a teal projectile; the teal enemy beam also has
  visible magenta strip artifacts. Confirm and correct the two duplicate-flagged
  files.
- [ ] Establish exact frame rectangles, order, frame rate and runtime role for
  each repaired VFX sheet; the visual strip patterns are not sufficient to guess
  cell bounds or animation timing.
- [x] Visually inspect the nine Futuristic HUD atlases. The atlas set includes a
  clean transparent frame strip, but several general/game/dialog sheets visibly
  carry a grey textured backplate, and labeled reference variants bake
  descriptive text into the pixels; the empty/fillings sheets are not
  individually isolated production sprites.
- [ ] Obtain clean transparent exports or safely isolate each HUD element from
  the grey-backed atlases; keep baked labels out of production UI, define exact
  source rectangles, and map every required HUD/control surface and responsive
  state before integration.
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
  define scroll speeds/blend order and choose which untiled scene maps belong to
  which level/sector. The two spawnable-object atlases visibly retain a grey
  textured backplate around the planets/objects, so they are not yet clean
  transparent sprite sheets for direct extraction.
- [ ] Inspect the remaining backgrounds/extras visually and map their exact
  object/slice rectangles, intended gameplay roles and responsive/runtime
  loading rules before integration.
- [ ] Verify provenance/licensing for all 99 current nested Futuristic images
  and confirm the two flagged duplicate files with the owner; metadata
  inspection is not licence clearance.
- [ ] Record each remaining mismatch with reproducible state, expected output,
  observed output and owning module; fix each mismatch with focused regression
  coverage.
- [ ] Verify actual game and sandbox rendering in browser for each style and
  representative viewport sizes. Keep visual observations separate from
  automated assertions.
- [ ] Close only after all three styles have a reviewed comparison record and
  all identified discrepancies are fixed or explicitly accepted as intentional.

#### A2. Component visibility and tint/colour mapping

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

#### A3. Animation, presentation and lifecycle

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

#### A4. Mounted projectile and beam artwork/placement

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

#### A5. Beam progression origin and mount selection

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

#### A6. Rank-10 power-down sweep visual review

- [x] PR #97 implements the production rank-10 visual-only power-down: two wing
  beams sweep symmetrically in opposite directions toward the rear at 100°/s for
  one second; no damage or energy use; Reduced Motion fades in place.
- [ ] Perform in-game visual review of the rank-10 power-down sweep. Automated
  lifecycle tests are not visual sign-off.
- [ ] Verify the same presentation remains correct at representative viewport
  sizes and with Reduced Motion enabled.

#### A7. Actual game-output visual review

- [ ] Perform visual review of actual game output at representative sizes and
  states. Existing unit/DOM/browser tests are not screenshot/pixel-diff
  sign-off.
- [ ] Review Retro, Modern and Futuristic in the live game, including
  representative hull/component ranks, shield states, thrust, weapons,
  damage/effects, loading/fallback and style switching.
- [ ] Record viewport, style/preset, progression state, expected result,
  observed result and disposition for each review case.
- [ ] Keep this separate from sandbox review and automated test results.

#### A8. Deployed asset loading/cache verification

- [ ] Revisit production deployed asset loading/cache behavior and decide
  whether an independent deployment/CDN smoke test is required.
- [ ] PR #73 establishes repository asset paths and exercised loaders; it is not
  independent CDN cache verification.
- [ ] If required, verify deployed asset URLs, content types, cache
  headers/versioning, cold-cache load, repeat load and recovery after a failed
  request on the production path. Record exact URL and observed response
  evidence.
- [ ] Close as not required only with a documented reason and explicit
  acceptance; do not mark complete merely because deployment workflows passed.

#### A9. Cross-cutting P1-A runtime and weapon regressions already covered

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
  in-progress attack, Black Hole pull and eye lifetime scaling. Exact scope is
  detailed in Section 1.

**P1-A exit criteria:** A1–A8 are either completed with their stated evidence or
explicitly accepted as not applicable; all identified runtime mismatches are
resolved; actual game and sandbox visual reviews are recorded; same-target
dual-wing beam overlap policy is decided by the product/design owner or
explicitly left out of scope with no invented behavior. Only then may Workstream
B begin.

### P1 — Workstream B: Appearance and workbench round-trip (blocked until P1-A closes)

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
  schema and runtime loader: `docs/architecture/ship-workbench.md` and the
  Futuristic section of `docs/assets/asset-generation-briefs.md` must describe
  the current one-top-down-WebP-sheet-per-design structure (six rows × ten
  tiers), canonical design IDs/aliases and current file assignments; remove
  obsolete three-view/top-left-right PNG instructions. Verify every statement
  against `shared/ship-appearance.ts`,
  `js/modules/render/futuristic-ship-sheets.ts` and the sandbox before marking
  complete.
- [ ] Verify custom uploaded image assignments after import. Workbench JSON
  stores filenames/assignments, not image binary data; confirm the UI clearly
  requires the custom files to be uploaded again and that re-uploaded files
  reconnect to the intended assignments without resetting unrelated settings.
- [ ] Verify all five standard Futuristic designs plus seasonal Santa through
  selection, save/restore, import/export and style switching. Do not infer Santa
  coverage from tests that enumerate only standard presets.

### P2 — Visual and gameplay-facing verification (deferred)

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
  grandfathered in by the older asset brief.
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
- [ ] Do not start until P1-A and P1-B are closed.

### P3 — Sandbox controls and asset tooling (deferred)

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

### P4 — Regression and release gates (deferred)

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
  and rationale rather than silently changing the threshold.
- [ ] Browser-test desktop, tablet and mobile layouts; inspect console errors,
  failed network requests and relevant asset responses.
- [ ] After deployment, verify real account access for each tier, saved
  style/design preferences, all styles, and server-side profile persistence.
  Workflow success and integration tests alone do not prove this production
  smoke test.
- [ ] Verify the complete Futuristic art pack remains under 1.5 MiB and record
  the actual production sheet payload/transfer size.
- [ ] Update changelog/release notes if an established destination is
  identified; do not create an arbitrary release-note destination just to close
  this item.
- [ ] Record deferred issues explicitly. Performance warnings remain deferred
  unless reproducible blockers.
- [ ] Verify merge-triggered cPanel and GitHub Pages workflows complete on the
  actual merge commit.

### P5 — Legacy project-completion backlog (deferred)

Scope: art delivery, licensing and owner decisions.

This section reconciles the older `MODULAR-SHIP-PROJECT-COMPLETION-CHECKLIST.md`
against the current ship audit. It is intentionally deferred and must not
interrupt the strict P1-A sequence. Items already represented in A1–A8, P1-B,
P2, P3 or P4 are cross-referenced there rather than duplicated as a second
competing checklist.

#### Style assets and legacy briefs — reconciled against the owner-approved contract

The older Modern M-1 through M-5 briefs prescribe image assets or image-sheet
effects and are superseded wherever they conflict with the definitive style
contract in Section 2. They are **not** approval to generate Modern raster art.

- [ ] **Modern M-1 (redefined):** replace the proposed five raster ship-layer
  families with Iconify SVG or pure-CSS ship-component rendering and ten
  progression variations where the design requires them. No additional images.
- [ ] **Modern M-2 (superseded):** do not generate the proposed arena background
  images. Keep the Modern background CSS-based unless the owner explicitly
  changes the no-additional-images rule.
- [ ] **Modern M-3 (superseded):** do not generate explosion flipbooks.
  Implement Modern effects with HTML/CSS only.
- [ ] **Modern M-4 (redefined):** audit the 17 collectables and ensure each
  Modern rendering is Iconify SVG or pure CSS; no raster artwork.
- [ ] **Modern M-5 (redefined):** audit achievement badges and ensure Modern
  presentation uses Iconify SVG or pure CSS; no raster artwork.
- [ ] **Modern existing-asset migration:** inspect the current 32-file Modern
  style pack and every runtime reference. Identify and remove/replace any
  raster-image dependency that violates the approved contract; update the
  manifest, style-asset matrix and relevant documentation to reflect the SVG/CSS
  implementation. Do not mark this complete until runtime references and browser
  output are verified.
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

The Futuristic F-1 hull designs, F-2 six-row modular sheets and F-3 49-file
sprite set are already integrated. Their outstanding owner visual/mount review
is tracked in A1, A2, A4 and A7; do not reopen their implementation as if the
assets were absent.

#### Asset provenance and sound decisions

- [ ] Resolve provenance/licensing for the **25 logical recorded sound effects
  (75 encoded files across Opus, M4A and MP3)**. The current
  `docs/assets/asset-licensing.md` and manifest mark these as `needs-licence`;
  identify author/source/licence, record evidence and add required legal-page
  attribution, or replace the recordings.
- [ ] Resolve provenance/licensing for the **32 referenced achievement badge
  SVGs**. Identify source/licence and required attribution, or replace them with
  project-owned icons; update manifest status only with evidence.
- [ ] Reconcile the legacy checklist's separate reference to **seven synth-only
  sound recordings** with the current 25-recording inventory. Establish whether
  these are a distinct requirement or stale wording before
  commissioning/replacing anything; do not count them as seven additional assets
  without evidence.
- [ ] Record the owner's decisions and supporting evidence in the asset
  licensing/inventory documentation; a manifest flag or an unverified assumption
  is not licence clearance.

#### Open gameplay, presentation and product-owner decisions

- [ ] **D-07 balance:** review representative natural-play telemetry to confirm
  mastery thresholds and realistic play-time estimates. Existing controlled
  telemetry fixtures validate measurement only, not natural unlock time or
  long-term balance.
- [ ] **Mount marks A–F:** approve the final artwork mount marks or provide
  revised coordinates; reconcile approved artwork with configured mount anchors
  and visual review in A4/A5.
- [ ] **Dual Laser wing-beam origin:** decide whether wing beams should
  originate at visual wing-tip mounts. This changes gameplay hit positions; do
  not implement a visual-only assumption as a simulation change.
- [ ] **Shield colour rule:** explicitly confirm hull-coloured shield versus the
  former green default and reconcile the decision with the shared tint contract.
- [ ] **Additional blaster mounts:** decide whether the additional mounts should
  fire; this affects weapon balance and score bounds.
- [ ] **Futuristic3D.jpg reference:** locate the intended reference or formally
  accept the supplied replacement reference sheets; do not treat a missing
  reference as an implementation defect if the replacements are approved.
- [ ] **Retro fractional pixel scaling and Exo 2 fallback:** review fractional
  scaling in Retro and the Exo 2 font fallback in Modern/Futuristic; record
  accepted behaviour or a reproducible defect before changing rendering/font
  logic.
- [ ] **Dual wing-beam same-target overlap:** the current ship audit records
  that the design specification does not define whether overlapping wing-beam
  hits on one target stack. Obtain an explicit design decision or document the
  accepted policy; do not invent damage semantics.

## 5. Merged work and evidence register

The register is ordered numerically by PR number. It records merged work only;
closed-unmerged PRs are excluded. The detail in each row is scoped to what that
PR actually changed or tested. Current remaining work is defined only by
Section 4.

- PR: [#52](https://github.com/lemgenda/star-eater-retro/pull/52)
  - Merged scope: Retro hull and weapon visuals use pixel-native canvas forms;
    Retro hull is not a ship sprite.
  - Evidence and limits: Rendering implementation and painter coverage.
- PR: [#53](https://github.com/lemgenda/star-eater-retro/pull/53)
  - Merged scope: Sandbox bot combat controls for bot HP, player shield
    HP/capacity, shield toggle, projectile damage, beam DPS, and Ion Pulse
    damage.
  - Evidence and limits: Sandbox controls and damage-flow coverage; continue
    edge-case review as listed below.
- PR: [#54](https://github.com/lemgenda/star-eater-retro/pull/54)
  - Merged scope: Shared ship-presentation contract, canonical layer ordering,
    tint/variation/visibility/animation rules, and mount data.
  - Evidence and limits: Shared architecture implementation.
- PR: [#55](https://github.com/lemgenda/star-eater-retro/pull/55)
  - Merged scope: Shared mount geometry and module painter used by production
    and sandbox.
  - Evidence and limits: Shared architecture implementation.
- PR: [#56](https://github.com/lemgenda/star-eater-retro/pull/56)
  - Merged scope: Sandbox appearance editor aligned with production schema; nine
    Futuristic IDs and legacy aliases supported.
  - Evidence and limits: Schema/parser and import/export implementation.
- PR: [#57](https://github.com/lemgenda/star-eater-retro/pull/57)
  - Merged scope: Expanded rendering parity coverage, Futuristic
    loader/component progression, and Retro no-sprite painter coverage.
  - Evidence and limits: Automated regression tests.
- PR: [#59](https://github.com/lemgenda/star-eater-retro/pull/59)
  - Merged scope: Ion Core modelled as an independent ship component tied to Ion
    Pulse damage mastery.
  - Evidence and limits: Component/progression implementation.
- PR: [#60](https://github.com/lemgenda/star-eater-retro/pull/60)
  - Merged scope: Shared Retro hull rendering between game and sandbox.
  - Evidence and limits: Shared painter implementation and tests.
- PR: [#61](https://github.com/lemgenda/star-eater-retro/pull/61)
  - Merged scope: Shared Modern SVG hull/decal geometry between game and
    sandbox.
  - Evidence and limits: Shared builder implementation.
- PR: [#62](https://github.com/lemgenda/star-eater-retro/pull/62)
  - Merged scope: Futuristic sprite-shield opacity follows current shield
    integrity in sandbox, aligned with production.
  - Evidence and limits: Browser checks for standard Futuristic presets.
- PR: [#63](https://github.com/lemgenda/star-eater-retro/pull/63)
  - Merged scope: Futuristic shield compositing aligned to production
    source-over behavior.
  - Evidence and limits: Sandbox browser assertions.
- PR: [#64](https://github.com/lemgenda/star-eater-retro/pull/64)
  - Merged scope: Per-design Futuristic shield orientation moved into shared
    appearance data.
  - Evidence and limits: Implementation and browser validation.
- PR: [#65](https://github.com/lemgenda/star-eater-retro/pull/65)
  - Merged scope: Six independent Futuristic component rows/columns and layer
    visibility.
  - Evidence and limits: Sandbox browser gate; distinct component ranks and
    visibility.
- PR: [#66](https://github.com/lemgenda/star-eater-retro/pull/66)
  - Merged scope: Futuristic mount offsets and independent hull/shield
    orientation parity.
  - Evidence and limits: Sandbox browser validation.
- PR: [#67](https://github.com/lemgenda/star-eater-retro/pull/67)
  - Merged scope: Player Ion Pulse rendering shared between production and
    sandbox.
  - Evidence and limits: Shared painter/unit coverage; simulation unchanged.
- PR: [#68](https://github.com/lemgenda/star-eater-retro/pull/68)
  - Merged scope: Player projectile tracer and beam-segment rendering shared.
  - Evidence and limits: Shared helper coverage; not blanket coverage of enemy
    effects or every mounted weapon asset.
- PR: [#69](https://github.com/lemgenda/star-eater-retro/pull/69)
  - Merged scope: Futuristic CSS shield fallback aligned with production radius,
    tint, thickness, integrity opacity, and no-shadow treatment.
  - Evidence and limits: Sandbox browser assertions.
- PR: [#70](https://github.com/lemgenda/star-eater-retro/pull/70)
  - Merged scope: Modern SVG production loading/fallback lifecycle and
    cached-image reuse.
  - Evidence and limits: Production DOM/runtime test; not visual pixel parity.
- PR: [#71](https://github.com/lemgenda/star-eater-retro/pull/71)
  - Merged scope: All ten Modern hull ranks clamped/verified; decal-off SVG does
    not retain prior decal colour.
  - Evidence and limits: Unit tests.
- PR: [#72](https://github.com/lemgenda/star-eater-retro/pull/72)
  - Merged scope: Modern sandbox SVG browser checks at ranks 1 and 10,
    independent colours, decal-off and re-enable.
  - Evidence and limits: Playwright browser evidence; not production canvas
    pixel comparison or all-rank browser screenshots.
- PR: [#73](https://github.com/lemgenda/star-eater-retro/pull/73)
  - Merged scope: Futuristic legacy alias resolution and canonical asset path
    checks.
  - Evidence and limits: Production loader DOM test and sandbox browser importer
    checks; no separate CDN-cache claim.
- PR: [#74](https://github.com/lemgenda/star-eater-retro/pull/74)
  - Merged scope: Production appearance export includes per-design shield
    orientation; sandbox import/export round-trip.
  - Evidence and limits: Playwright round-trip across all nine IDs and
    production schema.
- PR: [#75](https://github.com/lemgenda/star-eater-retro/pull/75)
  - Merged scope: Account data export includes `profiles.futuristic_design`.
  - Evidence and limits: Integration coverage includes legacy `cherry` value.
- PR: [#77](https://github.com/lemgenda/star-eater-retro/pull/77)
  - Merged scope: Legacy Futuristic design IDs retained in cached appearance
    compatibility.
  - Evidence and limits: Cache compatibility work; superseded by subsequent
    canonicalization work where applicable.
- PR: [#78](https://github.com/lemgenda/star-eater-retro/pull/78)
  - Merged scope: Saved player profile API/database values normalized to
    canonical Futuristic IDs; legacy PATCH aliases accepted.
  - Evidence and limits: API/database and profile regression coverage; canonical
    picker values and EN/HR labels.
- PR: [#79](https://github.com/lemgenda/star-eater-retro/pull/79)
  - Merged scope: Handover/documentation consolidation.
  - Evidence and limits: Documentation-only.
- PR: [#80](https://github.com/lemgenda/star-eater-retro/pull/80)
  - Merged scope: Player Futuristic sheets migrated to WebP and seasonal Santa
    sheet integrated.
  - Evidence and limits: Asset/layout and seasonal integration coverage.
- PR: [#81](https://github.com/lemgenda/star-eater-retro/pull/81)
  - Merged scope: Futuristic sheet draw order aligned with shared renderer layer
    order.
  - Evidence and limits: Shared mapping/order regression coverage.
- PR: [#82](https://github.com/lemgenda/star-eater-retro/pull/82)
  - Merged scope: Independent hull/shield orientation preserved in sandbox
    save/restore and appearance import/export.
  - Evidence and limits: Workbench regression coverage; later browser checks
    expanded round-trip evidence.
- PR: [#83](https://github.com/lemgenda/star-eater-retro/pull/83)
  - Merged scope: Handover synchronized after orientation work.
  - Evidence and limits: Documentation-only.
- PR: [#84](https://github.com/lemgenda/star-eater-retro/pull/84)
  - Merged scope: Complete asymmetric mount tables preserved through sandbox
    configuration.
  - Evidence and limits: Implementation and regression coverage.
- PR: [#85](https://github.com/lemgenda/star-eater-retro/pull/85)
  - Merged scope: Asymmetric mount geometry round-trip verified in browser.
  - Evidence and limits: Playwright verifies editing/persistence and
    production-appearance export; not the downloadable workbench JSON path by
    itself.
- PR: [#86](https://github.com/lemgenda/star-eater-retro/pull/86)
  - Merged scope: Downloadable workbench config preserves asymmetric mount
    tables.
  - Evidence and limits: Playwright export/import round-trip with complete
    tables and point ordering.
- PR: [#87](https://github.com/lemgenda/star-eater-retro/pull/87)
  - Merged scope: Sandbox shield geometry scales with preview hull size across
    styles.
  - Evidence and limits: Browser assertions use measured preview-scaled radius;
    shield progression remains on thickness.
- PR: [#88](https://github.com/lemgenda/star-eater-retro/pull/88)
  - Merged scope: Production and sandbox share normalized Retro hull painter.
  - Evidence and limits: Geometry/scale regression coverage; not exhaustive
    visual sign-off.
- PR: [#89](https://github.com/lemgenda/star-eater-retro/pull/89)
  - Merged scope: Seasonal Santa artwork restored in Modern sandbox rendering.
  - Evidence and limits: Browser test freezes date in the Europe/Zagreb seasonal
    window; seasonal boundary unit coverage remains separate.
- PR: [#90](https://github.com/lemgenda/star-eater-retro/pull/90)
  - Merged scope: Production `PlayerPainter` runtime coverage for six canonical
    Futuristic presets, six rows, asset choice, orientation, shield
    geometry/compositing/alpha and CSS fallback.
  - Evidence and limits: Production runtime draw-call coverage; not
    screenshot/pixel-diff equivalence.
- PR: [#91](https://github.com/lemgenda/star-eater-retro/pull/91)
  - Merged scope: Production Modern hull progression maps all ten Endless
    Structural Integrity levels to expected SVG ranks and independent colours.
  - Evidence and limits: Production runtime test supplements sandbox browser
    checks.
- PR: [#92](https://github.com/lemgenda/star-eater-retro/pull/92)
  - Merged scope: Production Futuristic component progression selects
    independent sheet columns for all six components.
  - Evidence and limits: Production runtime draw-call test with distinct
    component ranks; separate from sandbox Playwright evidence.
- PR: [#93](https://github.com/lemgenda/star-eater-retro/pull/93)
  - Merged scope: Production Futuristic sprite-shield alpha verified at 37.5%
    shield integrity for each canonical Futuristic design.
  - Evidence and limits: Production `PlayerPainter` runtime test;
    verification-only, no gameplay/rendering behavior change.
- PR: [#94](https://github.com/lemgenda/star-eater-retro/pull/94)
  - Merged scope: Full handover audit and reconciliation.
  - Evidence and limits: Documentation-only; merged at
    `4451ce2ba8930829f88839d0e36f63fb43473c46`; cPanel and GitHub Pages
    deployments passed.
- PR: [#95](https://github.com/lemgenda/star-eater-retro/pull/95)
  - Merged scope: Production beam clipping against environmental hazards/first
    enemy, instant enemy-projectile clearing, configured beam origins,
    replacement weapon presentation progression, and centred starter blaster
    mount.
  - Evidence and limits: Production combat and presentation regression tests;
    push/PR CI passed on exact head; cPanel, GitHub Pages, and Worker
    deployments passed on merge SHA. Does not implement production rear sweep or
    sandbox environmental obstacle entities.
- PR: [#96](https://github.com/lemgenda/star-eater-retro/pull/96)
  - Merged scope: Sandbox beam preview uses configured nose/wing-tip mounts,
    mastery-driven reach growth, first-drone clipping, and enemy-projectile
    clearing; adds shared beam geometry helpers.
  - Evidence and limits: Unit geometry tests plus DOM source-contract checks;
    push CI
    [#50174361786](https://github.com/lemgenda/star-eater-retro/actions/runs/50174361786)
    and PR CI
    [#50175414395](https://github.com/lemgenda/star-eater-retro/actions/runs/50175414395)
    passed on exact head `7647b94400b2b80fb940eed642829bc6d7e02422`. cPanel,
    Pages, and Worker deployments passed on merge SHA. Sandbox environmental
    obstacle occlusion and visual pixel-diff sign-off remain open.
- PR: [#97](https://github.com/lemgenda/star-eater-retro/pull/97)
  - Merged scope: Production rank-10 dual-beam power-down: after dual-beam
    firing ends, two wing beams sweep symmetrically in opposite directions,
    reaching 100° from forward over one second. Cosmetic only; no damage or
    energy use; Reduced Motion fades in place; beam remains clipped by blockers.
  - Evidence and limits: Push CI
    [#50178237110](https://github.com/lemgenda/star-eater-retro/actions/runs/50178237110)
    and PR CI
    [#50181686836](https://github.com/lemgenda/star-eater-retro/actions/runs/50181686836)
    passed on exact PR head `76fb0ea86d1410a137d9a7195c2d4f72e8182c8d`. Merged
    at `6b445a5c20b191a668273c90604c711ff23304d3`; merge-commit CI
    [#50183012238](https://github.com/lemgenda/star-eater-retro/actions/runs/50183012238),
    cPanel
    [#50182883634](https://github.com/lemgenda/star-eater-retro/actions/runs/50182883634),
    and Pages
    [#50182883495](https://github.com/lemgenda/star-eater-retro/actions/runs/50182883495)
    passed on that merge SHA. In-game visual review remains open.
- PR: [#98](https://github.com/lemgenda/star-eater-retro/pull/98)
  - Merged scope: Endless StarBlaster projectile spawn progression: centre nose,
    then inner-wing pair, then inner-wing pair plus centre nose; one
    round/mastery use per trigger and Campaign remains single-shot.
  - Evidence and limits: Production simulation/unit tests verify configured
    spawn anchors, progression, ammo, shot count, mastery use, and full-volley
    `maxShots` cap. Merged at `1ad58512e32869469d9a2e96d56935aca3af32cb`; push
    validation passed on exact head `a16e920dbd70f7ddfe232800901254b11e0c14bd`.
    Not visual/in-game sign-off.
- PR: [#100](https://github.com/lemgenda/star-eater-retro/pull/100)
  - Merged scope: Cross-style gameplay mount geometry regression guard: Retro,
    Modern, and Futuristic mount tables must remain identical while combat uses
    canonical Retro anchors.
  - Evidence and limits: Push CI
    [#50190236660](https://github.com/lemgenda/star-eater-retro/actions/runs/50190236660)
    and PR CI
    [#50190274302](https://github.com/lemgenda/star-eater-retro/actions/runs/50190274302)
    passed on exact head `4e6714d69618c646961f5bf88a1768bbfeef7aaa`; merged at
    `a0f86355bfa682e049dffac28c1ab7827ebb8a16`. Merge-triggered cPanel
    [#50191178222](https://github.com/lemgenda/star-eater-retro/actions/runs/50191178222)
    and Pages
    [#50191178227](https://github.com/lemgenda/star-eater-retro/actions/runs/50191178227)
    completed successfully on merge SHA
    `a0f86355bfa682e049dffac28c1ab7827ebb8a16`.
- PR: [#101](https://github.com/lemgenda/star-eater-retro/pull/101)
  - Merged scope: Production Retro/Modern attached-component tint assertions and
    sandbox shared-contract integration guards for layer visibility and
    style-specific hull rendering.
  - Evidence and limits: Initial red was a test-fixture omission (thrust was not
    enabled while asserting conditional engine glow); fixture corrected. Push CI
    [#50192585245](https://github.com/lemgenda/star-eater-retro/actions/runs/50192585245)
    and PR CI
    [#50192590946](https://github.com/lemgenda/star-eater-retro/actions/runs/50192590946)
    passed on exact head `7f568dac3a90289809d4a804e48592b5310f40f3`; merged at
    `d7ee6900aefdbcdb73a6a1b296a1a5de34edb29e`. Merge-triggered cPanel
    [#50193905852](https://github.com/lemgenda/star-eater-retro/actions/runs/50193905852)
    and Pages
    [#50193905872](https://github.com/lemgenda/star-eater-retro/actions/runs/50193905872)
    completed successfully on merge SHA
    `d7ee6900aefdbcdb73a6a1b296a1a5de34edb29e`. Evidence remains
    regression/source-contract coverage, not exhaustive browser visual sign-off.
- PR: [#102](https://github.com/lemgenda/star-eater-retro/pull/102)
  - Merged scope: Documentation-only update recording PR #101 merge evidence and
    the next P1 visibility audit.
  - Evidence and limits: Merged at `23bf5a03a4cbb507ab7017e8c016b0e437608f12`;
    carried forward into PR #103's merge tree.
- PR: [#103](https://github.com/lemgenda/star-eater-retro/pull/103)
  - Merged scope: Production Futuristic sheet visibility-state coverage across
    all six canonical designs, including independent projectile/beam gates and
    sprite-vs-CSS shield behavior.
  - Evidence and limits: Push CI
    [#50194145468](https://github.com/lemgenda/star-eater-retro/actions/runs/50194145468)
    and PR CI
    [#50194163065](https://github.com/lemgenda/star-eater-retro/actions/runs/50194163065)
    passed on exact head `01849b96463030d91317969574704ec244310390`; merged at
    `db45051fd693b7680d4972aab0163e17fa6ca1d0`. Merge-triggered cPanel
    [#50195354973](https://github.com/lemgenda/star-eater-retro/actions/runs/50195354973)
    and Pages
    [#50195354996](https://github.com/lemgenda/star-eater-retro/actions/runs/50195354996)
    completed successfully. Production draw-call tests are not browser-rendered
    visual evidence.
- PR: [#104](https://github.com/lemgenda/star-eater-retro/pull/104)
  - Merged scope: Production module-painter variation/progression assertions for
    engine glow, engine, beam weapon, projectile weapon, Ion Core, shield, and
    all ten Retro hull detail ranks.
  - Evidence and limits: Push CI
    [#50196764381](https://github.com/lemgenda/star-eater-retro/actions/runs/50196764381)
    and PR CI
    [#50196770688](https://github.com/lemgenda/star-eater-retro/actions/runs/50196770688)
    passed on exact head `244d6f2a5447de9858a16193c46d3227adc1abf6`; merged at
    `25fca5f9adab19a9c8e65af77ed7f9b28492bf8e`. Production draw-output
    assertions, not browser screenshot/pixel-diff evidence.
- PR: [#105](https://github.com/lemgenda/star-eater-retro/pull/105)
  - Merged scope: Futuristic sheet-loader lifecycle: concurrent request
    deduplication, successful-result caching, and retry after decode failure.
  - Evidence and limits: Push CI
    [#50197922888](https://github.com/lemgenda/star-eater-retro/actions/runs/50197922888)
    and PR CI
    [#50197938107](https://github.com/lemgenda/star-eater-retro/actions/runs/50197938107)
    passed on exact head `d45d50c11b9ec92674c986644dcb3bc0abc9f52b`; merged at
    `a25753270b1aa84adea12b0e30a8cebd177328d9`. Production loader tests, not
    browser-rendered visual parity.
- PR: [#106](https://github.com/lemgenda/star-eater-retro/pull/106)
  - Merged scope: Fix PlayerPainter's Futuristic sheet retry guard after
    transient decode failure.
  - Evidence and limits: Push CI
    [#50199975911](https://github.com/lemgenda/star-eater-retro/actions/runs/50199975911)
    and PR CI
    [#50199979177](https://github.com/lemgenda/star-eater-retro/actions/runs/50199979177)
    passed on exact head `083bf16232b7c5bc573b366e1f48ced4cfde4cfe`; merged at
    `a635911243393cb26a33f62a7342c939a8107ae3`. Merge-triggered deployment
    workflows were completed successfully on merge SHA
    `a635911243393cb26a33f62a7342c939a8107ae3`.
- PR: [#107](https://github.com/lemgenda/star-eater-retro/pull/107)
  - Merged scope: Production `PlayerPainter` Futuristic fallback transition:
    temporary tinted-sprite fallback while sheet is pending, then processed
    six-row sheet rendering after decode and processing.
  - Evidence and limits: Push CI
    [#50203551849](https://github.com/lemgenda/star-eater-retro/actions/runs/50203551849)
    and PR CI
    [#50203555493](https://github.com/lemgenda/star-eater-retro/actions/runs/50203555493)
    passed on exact head `64e25a63526c7325b9f6fd9af337c4b74fddb35d`; merged at
    `9d881793876b50c16f350d911881be2ab8525700`. Production painter
    runtime/draw-call evidence only; sandbox browser lifecycle and
    screenshot/pixel-diff sign-off remain open.
- PR: [#108](https://github.com/lemgenda/star-eater-retro/pull/108)
  - Merged scope: Handover reconciliation after PR #107; corrected merged-work
    register, exact main SHA, deployment status, and P1 evidence boundaries.
  - Evidence and limits: Documentation-only; push and PR CI passed on exact head
    `5bf1da04f63dc8d56894c31681d655f0c6712392`; merged at
    `e5a71ba689e06f8a3ad5c99dfb008ef48fb562da`.
- PR: [#109](https://github.com/lemgenda/star-eater-retro/pull/109)
  - Merged scope: Standalone sandbox retries transient bundled Futuristic sheet
    image-load failures (maximum three attempts with bounded delays); Playwright
    forces one `HTMLImageElement` load failure, verifies retry/recovery and
    processed Comet sheet drawing, and confirms animation frames continue while
    unavailable and after recovery.
  - Evidence and limits: Push CI
    [#50207448803](https://github.com/lemgenda/star-eater-retro/actions/runs/50207448803)
    and PR CI
    [#50207457157](https://github.com/lemgenda/star-eater-retro/actions/runs/50207457157)
    passed on exact head `66f74fa6283fdbeca7fe15fa9c8d88ccd068a0b0`; merged at
    `d4d57125c61426f30a62c69305d957cac19c1cc9`. GitHub Pages deployment
    [#50208390583](https://github.com/lemgenda/star-eater-retro/actions/runs/50208390583)
    and cPanel build
    [#50208390582](https://github.com/lemgenda/star-eater-retro/actions/runs/50208390582)
    both completed successfully. Browser coverage is one forced transient load
    error/retry path, not permanent outage coverage or screenshot/pixel-diff
    visual sign-off.
- PR: [#110](https://github.com/lemgenda/star-eater-retro/pull/110)
  - Merged scope: Documentation-only reconciliation after PR #109: added the
    merged-work evidence and corrected deployment status, preserving the P1-A
    evidence boundaries.
  - Evidence and limits: Push CI
    [#50208732838](https://github.com/lemgenda/star-eater-retro/actions/runs/50208732838)
    and PR CI
    [#50208748351](https://github.com/lemgenda/star-eater-retro/actions/runs/50208748351)
    passed on exact head `6b010d2e18d6edea0f948eb99cdfc2c531241e69`; merged at
    `7d338b2a0f6dfcfa8a8970577fa72f104c778610`. cPanel
    [#50209551158](https://github.com/lemgenda/star-eater-retro/actions/runs/50209551158)
    and Pages
    [#50209551188](https://github.com/lemgenda/star-eater-retro/actions/runs/50209551188)
    completed successfully on the merge SHA.
- PR: [#111](https://github.com/lemgenda/star-eater-retro/pull/111)
  - Merged scope: Futuristic projectile/beam sheet artwork now anchors to the
    centroid of active physical mounts, in both production and sandbox, rather
    than fixed nose mounts.
  - Evidence and limits: Push CI
    [#50211488266](https://github.com/lemgenda/star-eater-retro/actions/runs/50211488266)
    and PR CI
    [#50211492417](https://github.com/lemgenda/star-eater-retro/actions/runs/50211492417)
    passed on exact head `e23829a75a1b1009804ef72dc69f36b18e8e7757`; merged at
    `56ffce3249dbb8bb72ba9dc2a67117ca4d30597a`. cPanel
    [#50212264909](https://github.com/lemgenda/star-eater-retro/actions/runs/50212264909),
    Pages
    [#50212264974](https://github.com/lemgenda/star-eater-retro/actions/runs/50212264974),
    and leaderboard Worker
    [#50212265019](https://github.com/lemgenda/star-eater-retro/actions/runs/50212265019)
    completed successfully on the merge SHA. Unit coverage verifies mount
    centroids for centre/wing/three-point projectile and nose/wing-tip beam
    configurations; Playwright verifies rendered weapon groups respond to
    uniform active-anchor shifts. This closes the specific code-level Futuristic
    artwork-anchor mismatch only; per-preset artistic review and full browser
    screenshot/pixel-diff sign-off remain open.
- PR: [#112](https://github.com/lemgenda/star-eater-retro/pull/112)
  - Merged scope: Documentation-only handover reconciliation after PR #111.
  - Evidence and limits: Push CI
    [#50212708023](https://github.com/lemgenda/star-eater-retro/actions/runs/50212708023)
    and PR CI
    [#50212723880](https://github.com/lemgenda/star-eater-retro/actions/runs/50212723880)
    passed on exact head `c4c9f1ddf4eae41c1fcf3e9d5bba2d2c1ee25806`; merged at
    `2cb4d5e5a1f1424f81c2e4f96bbbd1e916858d19`. cPanel
    [#50214584517](https://github.com/lemgenda/star-eater-retro/actions/runs/50214584517)
    and GitHub Pages
    [#50214584480](https://github.com/lemgenda/star-eater-retro/actions/runs/50214584480)
    completed successfully.
- PR: [#113](https://github.com/lemgenda/star-eater-retro/pull/113)
  - Merged scope: Adds production simulation/runtime regression coverage for
    actual starter nose-beam and rank-8 dual wing-beam segment origins against
    every supported visual-style mount table at rotated ship headings. No
    gameplay behavior changed.
  - Evidence and limits: Push CI
    [#50214700597](https://github.com/lemgenda/star-eater-retro/actions/runs/50214700597)
    and PR CI
    [#50214743791](https://github.com/lemgenda/star-eater-retro/actions/runs/50214743791)
    passed on exact head `8388489ae7d20d252acfe728c773587c67d7ad09`; merged at
    `1514c24025363c83525b5bf85321cd1c4376a6df`. The Futuristic mount table is
    style-level, not per-preset. Runtime coordinate tests are not
    screenshot/pixel-diff or artistic sign-off.
- PR: [#114](https://github.com/lemgenda/star-eater-retro/pull/114)
  - Merged scope: Documentation-only reconciliation after PR #113:
    records #112/#113 merge evidence and sets the remaining enemy
    projectile/beam/Ion Pulse audit as the next P1-A work.
  - Evidence and limits: Push CI
    [#50216252526](https://github.com/lemgenda/star-eater-retro/actions/runs/50216252526)
    and PR CI
    [#50216259044](https://github.com/lemgenda/star-eater-retro/actions/runs/50216259044)
    passed on exact head `62eb7ef77800ecd7dc923cb8effaf9233a9cc405`; merged at
    `196727e19d2cca335ef3edafb2c3e42ceafd2a51`. cPanel
    [#50218245825](https://github.com/lemgenda/star-eater-retro/actions/runs/50218245825)
    and Pages
    [#50218245923](https://github.com/lemgenda/star-eater-retro/actions/runs/50218245923)
    completed successfully on the merge SHA.
- PR: [#115](https://github.com/lemgenda/star-eater-retro/pull/115)
  - Merged scope: Adds focused production runtime/presentation tests for every
    enemy projectile kind across Retro, Modern, and Futuristic, plus regular
    enemy-beam telegraph creation, live owner-following, termination on owner
    disappearance, and telegraph/live ray rendering. No production gameplay or
    rendering behavior changed.
  - Evidence and limits: Push CI
    [#50217551896](https://github.com/lemgenda/star-eater-retro/actions/runs/50217551896)
    and PR CI
    [#50217556675](https://github.com/lemgenda/star-eater-retro/actions/runs/50217556675)
    passed on exact head `772a829efe255e776e948c9fb4db2221ce1a5f47`; merged at
    `9982e2cc446ee1ba3c856fe8ea4260e0931e70af`. cPanel
    [#50218346651](https://github.com/lemgenda/star-eater-retro/actions/runs/50218346651)
    and Pages
    [#50218346641](https://github.com/lemgenda/star-eater-retro/actions/runs/50218346641)
    completed successfully on the merge SHA. Ion Pulse remains a separate
    unverified path; these tests are not screenshot/pixel-diff sign-off.
- PR: [#116](https://github.com/lemgenda/star-eater-retro/pull/116)
  - Merged scope: Handover reconciliation after PR #115; records PR #114/#115
    merges and advances Ion Pulse as next P1-A task.
  - Evidence and limits: Docs-only; exact-head push CI
    [#50219044493](https://github.com/lemgenda/star-eater-retro/actions/runs/50219044493)
    and PR CI
    [#50219056611](https://github.com/lemgenda/star-eater-retro/actions/runs/50219056611)
    passed; merged at `cfce8e4e728f2eb90bce633341c7e4db14135a6a`.
- PR: [#117](https://github.com/lemgenda/star-eater-retro/pull/117)
  - Merged scope: Ion Pulse fixed origin, update ordering, hostile-projectile
    clearing, boss vulnerability scaling, and secondary-pulse timing/strength
    parity in production and sandbox.
  - Evidence and limits: Focused production runtime tests and sandbox
    source-contract coverage; exact-head push CI
    [#50225256207](https://github.com/lemgenda/star-eater-retro/actions/runs/50225256207)
    and PR CI
    [#50225262768](https://github.com/lemgenda/star-eater-retro/actions/runs/50225262768)
    passed on `c330485aba1d7e6d80e2846c117c1e00798d13af`; merged at
    `8a9bdecbf4dbc56c58fee7556b659c34ddf6a0a6`. Merge-commit CI
    [#50227963169](https://github.com/lemgenda/star-eater-retro/actions/runs/50227963169),
    cPanel
    [#50227821470](https://github.com/lemgenda/star-eater-retro/actions/runs/50227821470),
    and Pages
    [#50227821435](https://github.com/lemgenda/star-eater-retro/actions/runs/50227821435)
    all completed successfully.
- PR: [#118](https://github.com/lemgenda/star-eater-retro/pull/118)
  - Merged scope: Focused production runtime environmental beam-occlusion tests
    for circle/rectangle/band hazards, beam-width expansion, band safe-gap
    pass-through, and telegraph/live/expiry transitions; small `rayCircleEntry`
    endpoint tolerance. No sandbox obstacle entities added.
  - Evidence and limits: Push CI
    [#50231140730](https://github.com/lemgenda/star-eater-retro/actions/runs/50231140730)
    and PR CI
    [#50231147928](https://github.com/lemgenda/star-eater-retro/actions/runs/50231147928)
    passed on exact head `3328427e9e5589baf63291f69c9dbc14edc1b0f6`; merged at
    `c7c346f0e7e36fec3b4c3ab0356c8380093e8235`. cPanel
    [#50231990694](https://github.com/lemgenda/star-eater-retro/actions/runs/50231990694)
    and Pages
    [#50231990653](https://github.com/lemgenda/star-eater-retro/actions/runs/50231990653)
    completed successfully on that merge SHA. The band-gap geometry was already
    correct and was not changed.
- PR: [#119](https://github.com/lemgenda/star-eater-retro/pull/119)
  - Merged scope: Documentation-only update intended to record #118 and advance
    the next P1 task; its merged file still left the current-main header and
    next-session base stale, requiring this follow-up reconciliation.
  - Evidence and limits: Push CI
    [#50232184379](https://github.com/lemgenda/star-eater-retro/actions/runs/50232184379)
    and PR CI
    [#50232200237](https://github.com/lemgenda/star-eater-retro/actions/runs/50232200237)
    passed on exact head `8739f7e08980127a2ef0a1a0e80a518c9493d51c`; merged at
    `dee9e8ea56f4cf76745b494e46b936b8977f3098`. Merge-triggered cPanel build
    [#50233995076](https://github.com/lemgenda/star-eater-retro/actions/runs/50233995076)
    and GitHub Pages deployment
    [#50233995127](https://github.com/lemgenda/star-eater-retro/actions/runs/50233995127)
    both completed successfully on merge SHA
    `dee9e8ea56f4cf76745b494e46b936b8977f3098`.
- PR: [#120](https://github.com/lemgenda/star-eater-retro/pull/120)
  - Merged scope: Documentation-only correction: update the handover's
    current-main SHA and next-session base after PR #119.
  - Evidence and limits: Push CI
    [#50234142248](https://github.com/lemgenda/star-eater-retro/actions/runs/50234142248)
    and PR CI
    [#50234152580](https://github.com/lemgenda/star-eater-retro/actions/runs/50234152580)
    passed on exact head `1fa9435f1b809d47a2a4199786a9bc025299a099`; merged at
    `b19e847334b3d70ee47d82dc711b7ef034d8345c`. cPanel
    [#50235001354](https://github.com/lemgenda/star-eater-retro/actions/runs/50235001354)
    and Pages
    [#50235001376](https://github.com/lemgenda/star-eater-retro/actions/runs/50235001376)
    passed on the merge SHA.
- PR: [#121](https://github.com/lemgenda/star-eater-retro/pull/121)
  - Merged scope: Shared production/sandbox circle, rectangle, and band
    beam-occlusion geometry; sandbox environmental obstacle controls/states,
    safe-gap pass-through, nearest blocker before drone, and Playwright
    canvas-frame assertions.
  - Evidence and limits: Push CI
    [#50236324850](https://github.com/lemgenda/star-eater-retro/actions/runs/50236324850)
    and PR CI
    [#50236329837](https://github.com/lemgenda/star-eater-retro/actions/runs/50236329837)
    passed on exact head `9b591f87bef75f1dd477e778fc5a1cef4a93230c`; merged at
    `bd1a0c15a49b365df769c1571b42bd3d2a96e`. Merge-triggered cPanel
    [#50237161219](https://github.com/lemgenda/star-eater-retro/actions/runs/50237161219),
    Pages
    [#50237161118](https://github.com/lemgenda/star-eater-retro/actions/runs/50237161118),
    and Worker
    [#50237161358](https://github.com/lemgenda/star-eater-retro/actions/runs/50237161358)
    all completed successfully.
- PR: [#122](https://github.com/lemgenda/star-eater-retro/pull/122)
  - Merged scope: Production Nose Beam runtime tests for nearest-blocker
    ordering among multiple live hazards, advancing to the next blocker when the
    nearer one is removed, target damage after all blockers are removed, and
    recomputation when a live hazard shape moves off-path.
  - Evidence and limits: Push CI
    [#50238000626](https://github.com/lemgenda/star-eater-retro/actions/runs/50238000626)
    and PR CI
    [#50238007500](https://github.com/lemgenda/star-eater-retro/actions/runs/50238007500)
    passed on exact head `d0c4dced55b6bcdd273abd1d855d15537ccc782f`; merged at
    `4f781c8298fa1d3ce2065d12a4dfc5eb04e7d8f5`. Merge-commit CI
    [#50238899378](https://github.com/lemgenda/star-eater-retro/actions/runs/50238899378),
    cPanel
    [#50238804734](https://github.com/lemgenda/star-eater-retro/actions/runs/50238804734),
    and Pages
    [#50238804796](https://github.com/lemgenda/star-eater-retro/actions/runs/50238804796)
    all completed successfully.
- PR: [#123](https://github.com/lemgenda/star-eater-retro/pull/123)
  - Merged scope: Documentation-only handover update recording PR #122 and the
    next P1-A task.
  - Evidence and limits: Exact-head push CI
    [#50238957388](https://github.com/lemgenda/star-eater-retro/actions/runs/50238957388)
    and PR CI
    [#50238969253](https://github.com/lemgenda/star-eater-retro/actions/runs/50238969253)
    passed on `8156adfd413458e3e1bee758125ce6a03942dc17`; merged at
    `c3893a49b8d9cd3da6218ac9715e741c86d4698b`. cPanel
    [#50239953098](https://github.com/lemgenda/star-eater-retro/actions/runs/50239953098)
    and Pages
    [#50239953133](https://github.com/lemgenda/star-eater-retro/actions/runs/50239953133)
    both passed on that merge SHA.
- PR: [#124](https://github.com/lemgenda/star-eater-retro/pull/124)
  - Merged scope: Documentation-only reconciliation after PR #123; records the
    correct #123 base and enemy-effect next step.
  - Evidence and limits: Exact-head push CI
    [#50240308624](https://github.com/lemgenda/star-eater-retro/actions/runs/50240308624)
    and PR CI
    [#50240314033](https://github.com/lemgenda/star-eater-retro/actions/runs/50240314033)
    passed on `a46a25525419bb1297853a5a7d9bd17a4cb03da6`; merged at
    `1f75126b2da0daf34266744716aa5947a4ae41c9`. cPanel build
    [#50241258053](https://github.com/lemgenda/star-eater-retro/actions/runs/50241258053)
    and Pages deployment
    [#50241258007](https://github.com/lemgenda/star-eater-retro/actions/runs/50241258007)
    both passed on the merge SHA.
- PR: [#125](https://github.com/lemgenda/star-eater-retro/pull/125)
  - Merged scope: P1-A combat fix: enemy projectile/player contact now uses
    relative swept-segment collision, preventing fast projectile or
    moving-player tunnelling. Runtime tests cover burst, meteor, bigMeteor,
    skull, and missile projectiles, plus a moving ship crossing a stationary
    projectile.
  - Evidence and limits: Exact-head push CI
    [#50240186857](https://github.com/lemgenda/star-eater-retro/actions/runs/50240186857)
    and PR CI
    [#50240198254](https://github.com/lemgenda/star-eater-retro/actions/runs/50240198254)
    passed on `2f43079197e79f7d940d6bc235d2363fd2f819b4`; merged at
    `d8b37b7861b494033d96792d78bfb18de111d74b`. cPanel build
    [#50241301049](https://github.com/lemgenda/star-eater-retro/actions/runs/50241301049)
    and Pages deployment
    [#50241301031](https://github.com/lemgenda/star-eater-retro/actions/runs/50241301031)
    both passed on the merge SHA. This closes only swept projectile contact, not
    the broader enemy-effect audit.
- PR: [#126](https://github.com/lemgenda/star-eater-retro/pull/126)
  - Merged scope: Documentation-only handover correction: records PR #124/#125
    merge evidence, restores the correct next P1-A enemy-beam audit instruction,
    and keeps P1-A/P1-B open with P2/P3 deferred.
  - Evidence and limits: Exact-head push CI
    [#50241483661](https://github.com/lemgenda/star-eater-retro/actions/runs/50241483661)
    and PR CI
    [#50241495966](https://github.com/lemgenda/star-eater-retro/actions/runs/50241495966)
    passed on `f60b2cc79ed4a31be8d03f6bf2f56b646c532649`; merged at
    `3fcb871a122cae1b2a24b7e9b51a21115f0f0d82`. cPanel build
    [#50243501427](https://github.com/lemgenda/star-eater-retro/actions/runs/50243501427)
    and Pages deployment
    [#50243501497](https://github.com/lemgenda/star-eater-retro/actions/runs/50243501497)
    both passed on the merge SHA.
- PR: [#127](https://github.com/lemgenda/star-eater-retro/pull/127)
  - Merged scope: P1-A combat fix: live enemy-beam contact now checks the
    player's previous-to-current swept path against the beam segment, preventing
    tunnelling when the ship crosses a static live beam but ends the tick clear.
    Adds an Endless runtime regression test. Does not cover moving/rotating beam
    geometry or the broader enemy-effect audit.
  - Evidence and limits: Exact-head push CI
    [#50242648934](https://github.com/lemgenda/star-eater-retro/actions/runs/50242648934)
    and PR CI
    [#50242656137](https://github.com/lemgenda/star-eater-retro/actions/runs/50242656137)
    passed on `0a4d59703fe6c8d24af21f197197dab8c3fecaa3`; merged at
    `73c8444a85aa803a2c6e93ce8dfd6ed86ace8cb9`. cPanel build
    [#50243546003](https://github.com/lemgenda/star-eater-retro/actions/runs/50243546003)
    and Pages deployment
    [#50243545991](https://github.com/lemgenda/star-eater-retro/actions/runs/50243545991)
    both passed on the merge SHA.
- PR: [#138](https://github.com/lemgenda/star-eater-retro/pull/138)
  - Merged scope: Extends swept moving-hazard runtime regression coverage to
    circle and rectangle shape snapshots crossing a stationary player and
    relative moving-player/moving-circle paths; retains telegraph-only
    non-contact coverage.
  - Evidence and limits: Push CI
    [#50361653246](https://github.com/lemgenda/star-eater-retro/actions/runs/50361653246)
    and PR CI
    [#50361658761](https://github.com/lemgenda/star-eater-retro/actions/runs/50361658761)
    passed on exact head `f3f40fcad24f419783e9cf5ffc309dae9a4a6b9e`; merged at
    `51971da5635d1c92ce81035db382d455645028f8`. Tests model circle/rectangle
    movement by assigning previous/current shape snapshots; they do not prove a
    continuous production movement system. Merge-triggered cPanel
    [#50362949004](https://github.com/lemgenda/star-eater-retro/actions/runs/50362949004)
    and Pages
    [#50362948988](https://github.com/lemgenda/star-eater-retro/actions/runs/50362948988)
    were successful on the merge SHA.
- PR: [#139](https://github.com/lemgenda/star-eater-retro/pull/139)
  - Merged scope: Documentation-only handover update recording PR #138 and its
    follow-on P1 hazard lifecycle audit.
  - Evidence and limits: Merged at `3d802a4e45d242d9205f35d09ea3e7e145c93d05`;
    cPanel
    [#50365911586](https://github.com/lemgenda/star-eater-retro/actions/runs/50365911586)
    and Pages
    [#50365911021](https://github.com/lemgenda/star-eater-retro/actions/runs/50365911021)
    completed successfully.
- PR: [#140](https://github.com/lemgenda/star-eater-retro/pull/140)
  - Merged scope: Defers sweep-band hazard removal until both previous and
    current shapes are outside the arena, preserving collision resolution on the
    first exit tick.
  - Evidence and limits: Exact-head push CI and PR CI passed on
    `9777463c43d427f5e8d472571377de1ec36164ca`; merged at
    `c64717afee28a361c37042b66be46c21488cbe3f`. Merge-triggered cPanel and Pages
    deployments passed.
- PR: [#141](https://github.com/lemgenda/star-eater-retro/pull/141)
  - Merged scope: Adds active-window damage/expiry regressions for circle toxic
    clouds, rectangle laser lanes, and band sweeps: telegraph harmless, live
    damage, final active fraction, then no damage after expiry.
  - Evidence and limits: Exact-head push CI
    [#50367531958](https://github.com/lemgenda/star-eater-retro/actions/runs/50367531958)
    and PR CI
    [#50367548972](https://github.com/lemgenda/star-eater-retro/actions/runs/50367548972)
    passed on `849a6bb1ec54a98ab45dbcf3ae6829b127241991`; merged at
    `b6b3ae08f26cb8f1bfe575589c43520dccd4995b`. Merge-commit CI
    [#50371286013](https://github.com/lemgenda/star-eater-retro/actions/runs/50371286013),
    cPanel
    [#50370950709](https://github.com/lemgenda/star-eater-retro/actions/runs/50370950709),
    and Pages
    [#50370950621](https://github.com/lemgenda/star-eater-retro/actions/runs/50370950621)
    all completed successfully. This is focused regression coverage, not P1-A
    closure.
- PR: [#142](https://github.com/lemgenda/star-eater-retro/pull/142)
  - Merged scope: Documentation-only handover correction recording
    PRs #139–#141, their evidence, and the next Nose Beam blocker/damage audit.
  - Evidence and limits: Push CI
    [#50371291726](https://github.com/lemgenda/star-eater-retro/actions/runs/50371291726)
    passed on exact head `c98476075382c12c4628aeebadc03f79029ab233`; merged at
    `1729a6f7a74488a16f264bc7a3ad1947eef2f6a3`. Merge-commit CI
    [#50373216086](https://github.com/lemgenda/star-eater-retro/actions/runs/50373216086),
    cPanel
    [#50372966061](https://github.com/lemgenda/star-eater-retro/actions/runs/50372966061),
    and Pages
    [#50372966091](https://github.com/lemgenda/star-eater-retro/actions/runs/50372966091)
    all passed.
- PR: [#143](https://github.com/lemgenda/star-eater-retro/pull/143)
  - Merged scope: Production Nose Beam runtime regressions for regular-enemy
    blocker destruction/next-tick target advancement, mixed enemy/boss
    nearest-target ordering, environmental-hazard boss blocking/removal, and
    boss vulnerability scaling.
  - Evidence and limits: Push CI
    [#50374453525](https://github.com/lemgenda/star-eater-retro/actions/runs/50374453525)
    and PR CI
    [#50374467044](https://github.com/lemgenda/star-eater-retro/actions/runs/50374467044)
    passed on exact head `56241294fc343a8b30b6aa1a99a46ef3234c358c`; merged at
    `d16de886e8b7758e9fcc0e893eea57e7c2073740`. Merge-commit CI
    [#50376045181](https://github.com/lemgenda/star-eater-retro/actions/runs/50376045181),
    cPanel
    [#50375649395](https://github.com/lemgenda/star-eater-retro/actions/runs/50375649395),
    and Pages
    [#50375649472](https://github.com/lemgenda/star-eater-retro/actions/runs/50375649472)
    all passed.
- PR: [#144](https://github.com/lemgenda/star-eater-retro/pull/144)
  - Merged scope: Documentation-only handover reconciliation after PR #143.
  - Evidence and limits: Push CI
    [#50375896811](https://github.com/lemgenda/star-eater-retro/actions/runs/50375896811)
    and PR CI
    [#50375913203](https://github.com/lemgenda/star-eater-retro/actions/runs/50375913203)
    passed on exact head `4f064d94ac3cd0ac4b04d6f0c9b57c6d3b1e6655`; merged at
    `41d99b733b7ed998cad42f8b9568f25b1c2eb6c4`. cPanel
    [#50377473877](https://github.com/lemgenda/star-eater-retro/actions/runs/50377473877)
    (successful on retry, run attempt 2 after a transient checkout/network
    failure) and Pages
    [#50377473887](https://github.com/lemgenda/star-eater-retro/actions/runs/50377473887)
    passed on the merge SHA.
- PR: [#145](https://github.com/lemgenda/star-eater-retro/pull/145)
  - Merged scope: Production Nose Beam boss-blocker transition regression: boss
    HP reaches zero, boss lifecycle marks it dead, and the next beam update
    advances to the enemy behind.
  - Evidence and limits: Push CI
    [#50376052476](https://github.com/lemgenda/star-eater-retro/actions/runs/50376052476)
    and PR CI
    [#50376067328](https://github.com/lemgenda/star-eater-retro/actions/runs/50376067328)
    passed on exact head `f926f36bf9b7685cdd5481c23393a9f5dacf131e`; merged at
    `6e8b823921eb76b38e097306d7048b96baaf3e21`. cPanel
    [#50377538944](https://github.com/lemgenda/star-eater-retro/actions/runs/50377538944)
    and Pages
    [#50377538970](https://github.com/lemgenda/star-eater-retro/actions/runs/50377538970)
    completed successfully.
- PR: [#146](https://github.com/lemgenda/star-eater-retro/pull/146)
  - Merged scope: Documentation-only reconciliation after PRs #144/#145; updates
    current-main pointer, deployment status, blocker checklist, and next P1
    task.
  - Evidence and limits: Push CI
    [#50377725628](https://github.com/lemgenda/star-eater-retro/actions/runs/50377725628)
    and PR CI
    [#50377743691](https://github.com/lemgenda/star-eater-retro/actions/runs/50377743691)
    passed on exact head `b643e8ab9a4fa245d07c55e9ba0993623516dd9e`; merged at
    `bdb661ccbaf34d3090d4e2c7e540134ec8df005b`. cPanel
    [#50379567329](https://github.com/lemgenda/star-eater-retro/actions/runs/50379567329)
    and Pages
    [#50379567295](https://github.com/lemgenda/star-eater-retro/actions/runs/50379567295)
    completed successfully.
- PR: [#147](https://github.com/lemgenda/star-eater-retro/pull/147)
  - Merged scope: Production Nose Beam runtime tests for independent rank-8
    wing-emitter DPS/energy draw and proportional partial funding; same-target
    overlap stacking remains unspecified.
  - Evidence and limits: Push CI
    [#50377975476](https://github.com/lemgenda/star-eater-retro/actions/runs/50377975476)
    and PR CI
    [#50377991559](https://github.com/lemgenda/star-eater-retro/actions/runs/50377991559)
    passed on exact head `b6ef83e9914aeb6cd2661615eabb11ecb6436b2d`; merged at
    `ba0e53a4a2d59e99af1b75546f2fbd4b15bef11b`. Merge-triggered cPanel
    [#50379641268](https://github.com/lemgenda/star-eater-retro/actions/runs/50379641268)
    and Pages
    [#50379641299](https://github.com/lemgenda/star-eater-retro/actions/runs/50379641299)
    both completed successfully on merge SHA
    `ba0e53a4a2d59e99af1b75546f2fbd4b15bef11b`.
- PR: [#148](https://github.com/lemgenda/star-eater-retro/pull/148)
  - Merged scope: Production Nose Beam runtime correction for extension-time
    damage exposure, partial-energy depletion, and funded-interval projectile
    clearing; same-target overlap stacking remains unspecified.
  - Evidence and limits: Push CI
    [#50382287626](https://github.com/lemgenda/star-eater-retro/actions/runs/50382287626)
    and PR CI
    [#50382298049](https://github.com/lemgenda/star-eater-retro/actions/runs/50382298049)
    passed on exact head `b29e6a722818440c9ad2e28035cae49d33bac464`; merged at
    `58e3002112af7ae531842fccacd984436fd073cb`. cPanel
    [#50383746891](https://github.com/lemgenda/star-eater-retro/actions/runs/50383746891)
    and Pages
    [#50383746796](https://github.com/lemgenda/star-eater-retro/actions/runs/50383746796)
    passed on merge SHA `58e3002112af7ae531842fccacd984436fd073cb`.
- PR: [#149](https://github.com/lemgenda/star-eater-retro/pull/149)
  - Merged scope: P1-A Nose Beam duration-boundary correction: clips energy
    draw, damage, extension, and projectile clearing to the remaining sweep
    duration on a tick that crosses expiry; includes a production runtime
    regression.
  - Evidence and limits: Exact-head push CI
    [#50385123281](https://github.com/lemgenda/star-eater-retro/actions/runs/50385123281)
    and PR CI
    [#50385135228](https://github.com/lemgenda/star-eater-retro/actions/runs/50385135228)
    passed on `7ff4df24ecf790f908df6c7b063ac28a357a2f39`; merged at
    `82bae7a86c3f9036be46624707ae80556cdcace4`. cPanel
    [#50386012410](https://github.com/lemgenda/star-eater-retro/actions/runs/50386012410)
    and Pages
    [#50386012481](https://github.com/lemgenda/star-eater-retro/actions/runs/50386012481)
    both completed successfully on merge SHA
    `82bae7a86c3f9036be46624707ae80556cdcace4`.
- PR: [#150](https://github.com/lemgenda/star-eater-retro/pull/150)
  - Merged scope: Documentation-only reconciliation after PR #149: records its
    completed cPanel/Pages deployments, updates the main pointer, and preserves
    the next P1-A focus.
  - Evidence and limits: Exact-head push CI
    [#50386215812](https://github.com/lemgenda/star-eater-retro/actions/runs/50386215812)
    and PR CI
    [#50386230582](https://github.com/lemgenda/star-eater-retro/actions/runs/50386230582)
    passed on `f2b7f76091077b173da366dc9c0e62de5852b702`; merged at
    `99087efe41041375ea92a0e72deebb94c1d98a67`. Merge-commit CI
    [#50389587279](https://github.com/lemgenda/star-eater-retro/actions/runs/50389587279),
    cPanel
    [#50389311897](https://github.com/lemgenda/star-eater-retro/actions/runs/50389311897),
    and Pages
    [#50389311865](https://github.com/lemgenda/star-eater-retro/actions/runs/50389311865)
    all passed.
- PR: [#151](https://github.com/lemgenda/star-eater-retro/pull/151)
  - Merged scope: Documentation-only handover update.
  - Evidence and limits: Exact-head push CI
    [#50389621349](https://github.com/lemgenda/star-eater-retro/actions/runs/50389621349)
    and PR CI
    [#50389635997](https://github.com/lemgenda/star-eater-retro/actions/runs/50389635997)
    passed; merged at `30891b4785eadcc814b19691fc52924b0665b07a`.
    Merge-triggered cPanel
    [#50395461227](https://github.com/lemgenda/star-eater-retro/actions/runs/50395461227)
    and Pages
    [#50395461461](https://github.com/lemgenda/star-eater-retro/actions/runs/50395461461)
    passed.
- PR: [#152](https://github.com/lemgenda/star-eater-retro/pull/152)
  - Merged scope: Production Black Hole telegraph/live presentation correction:
    hatched footprint and dashed TELEGRAPH boundary while winding up; active
    singularity gradient and solid DANGER boundary only while live.
  - Evidence and limits: Exact-head push CI
    [#50399309269](https://github.com/lemgenda/star-eater-retro/actions/runs/50399309269)
    and PR CI
    [#50399317294](https://github.com/lemgenda/star-eater-retro/actions/runs/50399317294)
    passed on `8b8a86c51149f1cc28a3b18a33f326013758af8e`; merged at
    `09c03bf7323d86ff0b5e724abd5c4761a587bd07`. cPanel
    [#50401788712](https://github.com/lemgenda/star-eater-retro/actions/runs/50401788712)
    and Pages
    [#50401788659](https://github.com/lemgenda/star-eater-retro/actions/runs/50401788659)
    passed.
- PR: [#153](https://github.com/lemgenda/star-eater-retro/pull/153)
  - Merged scope: Boss-hazard presenter regression coverage for remaining boss
    hazard types.
  - Evidence and limits: Exact-head push CI
    [#50404360683](https://github.com/lemgenda/star-eater-retro/actions/runs/50404360683)
    and PR CI
    [#50404370519](https://github.com/lemgenda/star-eater-retro/actions/runs/50404370519)
    passed on `4ba26bdfaf54be9ee602634de52beec83bc33e2e`; merged at
    `7344a0c421947415d19d3919437f8d51abf15360`. cPanel
    [#50407405975](https://github.com/lemgenda/star-eater-retro/actions/runs/50407405975)
    and Pages
    [#50407406018](https://github.com/lemgenda/star-eater-retro/actions/runs/50407406018)
    passed.
- PR: [#154](https://github.com/lemgenda/star-eater-retro/pull/154)
  - Merged scope: Documentation-only handover update.
  - Evidence and limits: Exact-head push CI
    [#50407584205](https://github.com/lemgenda/star-eater-retro/actions/runs/50407584205)
    and PR CI
    [#50407599348](https://github.com/lemgenda/star-eater-retro/actions/runs/50407599348)
    passed on `cc1872f1ad02d39b3fb0f7fb5a85486a8159dc56`; merged at
    `0f6d817c063aa88a12bd2c35d84ca4f5b186e207`.
- PR: [#155](https://github.com/lemgenda/star-eater-retro/pull/155)
  - Merged scope: Boss-owned Cosmic Ray beam telegraph/live presenter
    regression: warning stroke/dashes/width and live violet glow/white core
    styling. Test-only.
  - Evidence and limits: Exact-head push/PR CI passed on
    `7b0b481c8a6c9305484d4b9d1b52ca80664827ad`; merged at
    `a0de45d504d05c42f23b99f9ce41d89c615661c3`. Merge-triggered cPanel
    [#50411612244](https://github.com/lemgenda/star-eater-retro/actions/runs/50411612244)
    and Pages
    [#50411612299](https://github.com/lemgenda/star-eater-retro/actions/runs/50411612299)
    passed.
- PR: [#156](https://github.com/lemgenda/star-eater-retro/pull/156)
  - Merged scope: Documentation-only attempt to record PR #155 and advance P1-A.
    Its merged file did not contain the intended reconciliation; superseded by
    this handover update.
  - Evidence and limits: Exact-head push CI
    [#50411754193](https://github.com/lemgenda/star-eater-retro/actions/runs/50411754193)
    and PR CI
    [#50411763236](https://github.com/lemgenda/star-eater-retro/actions/runs/50411763236)
    passed on `4864065f75fdd83c81784aeb4a8e55d17b5ccc47`; merged at
    `672e43671b85e894dc470a9acf9065ee7e63fa5d`. Merge-triggered cPanel
    [#50412868581](https://github.com/lemgenda/star-eater-retro/actions/runs/50412868581)
    and Pages
    [#50412868769](https://github.com/lemgenda/star-eater-retro/actions/runs/50412868769)
    passed.
- PR: [#157](https://github.com/lemgenda/star-eater-retro/pull/157)
  - Merged scope: Production runtime regression for boss-owned Cosmic Ray
    lifecycle: moving owner origin snapshots, smooth tracking during telegraph,
    and retirement after owner death. Test-only; no production behavior changed.
  - Evidence and limits: Exact-head push CI
    [#50411821144](https://github.com/lemgenda/star-eater-retro/actions/runs/50411821144)
    and PR CI
    [#50411830024](https://github.com/lemgenda/star-eater-retro/actions/runs/50411830024)
    passed on `cf3eaba3b94dff97078eb5e59b9a5b6155abb4ed`; merged at
    `3097fce7335b9c6bae2a1f034eb4d72929e9a9f7`. Merge-triggered cPanel
    [#50412914185](https://github.com/lemgenda/star-eater-retro/actions/runs/50412914185)
    and Pages
    [#50412914182](https://github.com/lemgenda/star-eater-retro/actions/runs/50412914182)
    passed.
- PR: [#158](https://github.com/lemgenda/star-eater-retro/pull/158)
  - Merged scope: Documentation-only reconciliation of PRs #155–#157 and
    correction of the stale current-main pointer.
  - Evidence and limits: Merged at `a0191abd6fc9256e92813e1a1ed2d287d6804c01`;
    cPanel
    [#50419820020](https://github.com/lemgenda/star-eater-retro/actions/runs/50419820020)
    and Pages
    [#50419819936](https://github.com/lemgenda/star-eater-retro/actions/runs/50419819936)
    passed.
- PR: [#159](https://github.com/lemgenda/star-eater-retro/pull/159)
  - Merged scope: Big Meteor split lifecycle regression plus production snapshot
    iteration fix: split children start moving on the next tick rather than
    during their creation tick.
  - Evidence and limits: Exact-head push CI
    [#50418649959](https://github.com/lemgenda/star-eater-retro/actions/runs/50418649959)
    and PR CI
    [#50418655531](https://github.com/lemgenda/star-eater-retro/actions/runs/50418655531)
    passed on `70b4b1612e84e49a77a240f97b2bfe5628ba9ecc`; merged at
    `7a47e406adbe29d6c097fd9d04b4a478d41ee250`. cPanel
    [#50419862135](https://github.com/lemgenda/star-eater-retro/actions/runs/50419862135)
    and Pages
    [#50419862214](https://github.com/lemgenda/star-eater-retro/actions/runs/50419862214)
    passed on the merge SHA.
- PR: [#160](https://github.com/lemgenda/star-eater-retro/pull/160)
  - Merged scope: Missile-guidance runtime regressions: configured turn-rate
    limiting, player retargeting, speed preservation, default 90°/s fallback,
    and shortest-arc steering across ±π. Test-only; no production behavior
    changed.
  - Evidence and limits: Exact-head push CI
    [#50420425012](https://github.com/lemgenda/star-eater-retro/actions/runs/50420425012)
    and PR CI
    [#50420436147](https://github.com/lemgenda/star-eater-retro/actions/runs/50420436147)
    passed on `ff80f4994911179796200214c47f0cc82a3f2f4d`; merged at
    `419c97d043d0c8b6026b778c63bd55a6997c769e`. cPanel
    [#50421164019](https://github.com/lemgenda/star-eater-retro/actions/runs/50421164019)
    and Pages
    [#50421164008](https://github.com/lemgenda/star-eater-retro/actions/runs/50421164008)
    passed.
- PR: [#161](https://github.com/lemgenda/star-eater-retro/pull/161)
  - Merged scope: Documentation-only handover update recording PR #158–#159 and
    a next step that was superseded by PR #160 before this documentation commit
    reached main.
  - Evidence and limits: Exact-head push CI
    [#50420548003](https://github.com/lemgenda/star-eater-retro/actions/runs/50420548003)
    and PR CI
    [#50420556967](https://github.com/lemgenda/star-eater-retro/actions/runs/50420556967)
    passed; merged at `2634d4f24b24a7e32052840784fdb5d9ebba74d5`. cPanel
    [#50421301154](https://github.com/lemgenda/star-eater-retro/actions/runs/50421301154)
    and Pages
    [#50421301030](https://github.com/lemgenda/star-eater-retro/actions/runs/50421301030)
    passed. This update supersedes its stale current-main pointer and
    next-session instruction.
- PR: [#162](https://github.com/lemgenda/star-eater-retro/pull/162)
  - Merged scope: Documentation-only reconciliation: corrects the stale PR #161
    current-main pointer, records PR #160–#161, and sets Freeze projectile
    lifecycle as the next focused P1-A audit.
  - Evidence and limits: Exact-head push CI
    [#50421908277](https://github.com/lemgenda/star-eater-retro/actions/runs/50421908277)
    and PR CI
    [#50421914853](https://github.com/lemgenda/star-eater-retro/actions/runs/50421914853)
    passed; merged at `c75e1ddfe03223021a06b3aec4798cf2fc096ed4`. cPanel
    [#50422846429](https://github.com/lemgenda/star-eater-retro/actions/runs/50422846429)
    and Pages
    [#50422846533](https://github.com/lemgenda/star-eater-retro/actions/runs/50422846533)
    passed.
- PR: [#163](https://github.com/lemgenda/star-eater-retro/pull/163)
  - Merged scope: Production-runtime Freeze regressions for all five enemy
    projectile kinds: position/previous position, velocity, age, lifetime, and
    liveness pause; missile guidance and Big Meteor splitting resume after thaw.
    Test-only; no production behavior changed.
  - Evidence and limits: Exact-head push CI
    [#50421955975](https://github.com/lemgenda/star-eater-retro/actions/runs/50421955975)
    and PR CI
    [#50421966332](https://github.com/lemgenda/star-eater-retro/actions/runs/50421966332)
    passed on `bb4e48dae03c785fb49aad81296411464a9bc78d`; merged at
    `7e1982707a02cda882b562c64f8cf89de59c9a19`. cPanel
    [#50422881935](https://github.com/lemgenda/star-eater-retro/actions/runs/50422881935)
    and Pages
    [#50422882049](https://github.com/lemgenda/star-eater-retro/actions/runs/50422882049)
    passed.
- PR: [#164](https://github.com/lemgenda/star-eater-retro/pull/164)
  - Merged scope: Documentation-only handover reconciliation after PR #162/#163;
    advances the current-main pointer, records Freeze projectile coverage, and
    identifies active-beam cancellation as the next focused P1-A audit.
  - Evidence and limits: Exact-head push CI
    [#50423498100](https://github.com/lemgenda/star-eater-retro/actions/runs/50423498100)
    and PR CI
    [#50423504409](https://github.com/lemgenda/star-eater-retro/actions/runs/50423504409)
    passed on `cc5fc6789029ba856a06e4268cd6dfe9dce5673d`; merged at
    `e3040443af1324293932789d024477f9be76051b`. cPanel
    [#50426073071](https://github.com/lemgenda/star-eater-retro/actions/runs/50426073071)
    and Pages
    [#50426073120](https://github.com/lemgenda/star-eater-retro/actions/runs/50426073120)
    passed.
- PR: [#165](https://github.com/lemgenda/star-eater-retro/pull/165)
  - Merged scope: Production-runtime Freeze beam regressions: Green Star cancels
    an active regular enemy-owned beam and moves its attack into recovery; a
    boss-owned Cosmic Ray remains active while age and rotation advance at the
    configured 50% boss speed. Test-only; no production behavior changed.
  - Evidence and limits: Exact-head push CI
    [#50423571430](https://github.com/lemgenda/star-eater-retro/actions/runs/50423571430)
    and PR CI
    [#50423575091](https://github.com/lemgenda/star-eater-retro/actions/runs/50423575091)
    passed on `cff14ed90ae78358090c05c7b1e91fdf8911cb99`; merged at
    `491ab681039e3f7a6f0f911e98c554d55c77231b`. cPanel
    [#50426128647](https://github.com/lemgenda/star-eater-retro/actions/runs/50426128647)
    and Pages
    [#50426128762](https://github.com/lemgenda/star-eater-retro/actions/runs/50426128762)
    passed.
- PR: [#166](https://github.com/lemgenda/star-eater-retro/pull/166)
  - Merged scope: Documentation-only reconciliation after PRs #164–#165.
  - Evidence and limits: Exact-head push CI
    [#50428977168](https://github.com/lemgenda/star-eater-retro/actions/runs/50428977168)
    and PR CI
    [#50428981251](https://github.com/lemgenda/star-eater-retro/actions/runs/50428981251)
    passed on `bb6a8da067e23830dcf367c79c5141ec97871629`; merged at
    `d205830b200a504fbaf30efb7fada0b1b580d1fa`. cPanel
    [#50429841635](https://github.com/lemgenda/star-eater-retro/actions/runs/50429841635)
    and Pages
    [#50429841695](https://github.com/lemgenda/star-eater-retro/actions/runs/50429841695)
    passed.
- PR: [#167](https://github.com/lemgenda/star-eater-retro/pull/167)
  - Merged scope: Boss Freeze runtime parity: full configured Freeze duration;
    boss movement and attack scheduler at 50%; in-progress attacks preserved;
    boss-owned Black Hole pull and attack-linked eye lifetimes slowed; timer
    countdown moved after simulation systems with floating-point residue
    clamped.
  - Evidence and limits: Exact-head push CI
    [#50430494969](https://github.com/lemgenda/star-eater-retro/actions/runs/50430494969)
    and PR CI
    [#50430499364](https://github.com/lemgenda/star-eater-retro/actions/runs/50430499364)
    passed on `ba431ca21a0aebb0bd34b3b933af06b0aaffaec4`; merged at
    `18a840bb5c8326a589b0bae5fc83bb01853e65a1`. Merge-triggered Pages
    [#50431177440](https://github.com/lemgenda/star-eater-retro/actions/runs/50431177440)
    and cPanel
    [#50431177458](https://github.com/lemgenda/star-eater-retro/actions/runs/50431177458)
    passed on the merge SHA.
- PR: [#168](https://github.com/lemgenda/star-eater-retro/pull/168)
  - Merged scope: Rebuilt this handover as the ordered single source of truth,
    reconciled the legacy modular checklist and recorded strict P1-A sequencing
    and deferred P1-B/P2/P3/P4/P5 work.
  - Evidence and limits: Merged at `8878fca44fb7eb703521977ab1a177efe2031fba`.
- PR: [#169](https://github.com/lemgenda/star-eater-retro/pull/169)
  - Merged scope: Recorded the owner-approved Retro canvas-first, Modern
    SVG/CSS-only and Futuristic WebP-sheet/full-image-HUD contracts; superseded
    conflicting Modern raster-art assumptions.
  - Evidence and limits: Corrected Markdown ordered-list lint at exact head
    `9807194e9435edcbec4a18b341aeec1d0c77b8df`; merged at
    `769f53b1d29ad8f0fb542f0251912a5f836b3124`. GitHub Pages
    [#50444784308](https://github.com/lemgenda/star-eater-retro/actions/runs/50444784308)
    and cPanel
    [#50444784302](https://github.com/lemgenda/star-eater-retro/actions/runs/50444784302)
    completed successfully on that merge SHA.
  - Archive note, 2026-12-23: the merged scope above is what PR #169 established
    at the time. On 23 December 2026 the owner confirmed a later exception for
    Modern background WebP tiles and galaxy objects only. PR #169 did not
    approve that exception. The complete current style contract is in
    `docs/SHIP-ARCHITECTURE-HANDOVER.md`, Section 2.
- PR: [#170](https://github.com/lemgenda/star-eater-retro/pull/170)
  - Merged scope: Initial source-level production-versus-sandbox runtime matrix
    for Retro, Modern and Futuristic; records confirmed contract mismatches and
    explicitly leaves browser/runtime evidence open.
  - Evidence and limits: Exact-head push/PR checks passed; merged at
    `d8aa518235c73bbb998f78b13335d6ebe5f50539`. Merge-triggered Pages
    [#50448215023](https://github.com/lemgenda/star-eater-retro/actions/runs/50448215023)
    and cPanel
    [#50448215017](https://github.com/lemgenda/star-eater-retro/actions/runs/50448215017)
    completed successfully.

PR #76 was closed unmerged as a superseded predecessor; it is not completed
work.

## 6. Required GitHub workflow (historical)

> **Archive note, 2026-12-23: historical process guidance.** This is the
> workflow that the handover of 2026-12-20 prescribed. It is not an independent
> authority and does not override the current project instructions: `CLAUDE.md`,
> `.claude/rules/` and `docs/SHIP-ARCHITECTURE-HANDOVER.md`, Section 5.
>
> "Section 4" below means the archived checklist in this file. Nothing here
> permits anyone to resume A1 or to start any implementation work. The rule in
> step 7 still applies: no pull request is merged without the user's explicit
> approval.

1. Start from latest `main`; verify its SHA before branching.
2. Follow Section 4 strictly top to bottom. Do not start a later parent item
   while the current parent remains open.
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
10. Update the top status, ordered checklist and register together. Remove
    superseded next-task instructions rather than appending contradictory
    history.
11. Report PR URL, branch, exact head SHA, exact-head CI results, merge SHA,
    deployment results and remaining blockers. Never report green from partial
    evidence.

## 7. Project references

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

## 8. Next-session instruction (historical snapshot, superseded)

> **Archive note, 2026-12-23: superseded. Do not follow this section.** It is
> the next-session instruction as recorded in the handover of 20 December 2026,
> kept only as evidence.
>
> Its branch, SHAs, workflow runs, task sequence, inventory counts and A1 status
> are historical facts, not the current project state. "Latest", "active",
> "continue" and "next" refer to that date. It does not authorise work on A1 or
> on any branch.
>
> For current instructions, read `docs/SHIP-ARCHITECTURE-HANDOVER.md` and
> `docs/MODULAR-SHIP-PROJECT-COMPLETION-CHECKLIST.md`.
>
> The breakdown of 72 Futuristic images (52 VFX, nine HUD atlases and 11
> background/spawnable-object assets) is the inventory snapshot that this
> instruction used. The instruction does not name the commit or date it was
> counted from, so the exact source is not established. The tree of the recorded
> branch head `f16763161a423613e0a2d7e2d90ae1d8df478991` contains the same three
> counts, and so do other commits of that time. Later inventories differ and do
> not replace these figures.

Latest `main` is `3d57d00a4670840192b3e9f3679a5b5565743760`, already merged into
`feature/a1-runtime-audit`. The active A1 branch is `feature/a1-runtime-audit`,
latest head `f16763161a423613e0a2d7e2d90ae1d8df478991`; its exact-head push and
PR CI passed (runs #50558847490 and #50558849595). Continue on this branch. The
next and only active task is **P1 / Workstream A / A1: complete the cross-style
production/sandbox runtime audit for Retro, Modern and Futuristic**. Do not
start A2 until A1 is closed. Do not start Workstream B, P2, P3 or P4 before the
P1-A exit criteria are satisfied.

Continue tracing the matrix case by case through production and sandbox adapters
and actual renderers. The 72 remaining Futuristic images (52 VFX, nine HUD
atlases, 11 background/spawnable-object assets) are not integrated into their
intended runtime presentation paths. The 112-file browser artifact from
run #50496883439 received a bounded review, but it does not cover every matrix
cell, all boss phases/attack families, every weapon/effect, all fallback
outcomes or full HUD states. Resolve the Futuristic runtime gaps and the
confirmed Modern/Retro contract mismatches against the owner-approved style
contract in Section 2. Do not infer visual equivalence from shared helpers or
unit tests. No full A1 visual sign-off is claimed.
