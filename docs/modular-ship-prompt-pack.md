# Star Eater: Modular Ship and Visual Styles, Reviewed Prompt Pack

> Historical staged implementation plan. Stages 0–13 record the original
> audit, owner decisions and delivery sequence; do not treat this file as the
> current task list or implementation status. The current ship architecture,
> active workstream and acceptance criteria are maintained in
> `docs/SHIP-ARCHITECTURE-HANDOVER.md`.

Reviewed on 2026-12-13 against `claude/epic-dijkstra-xyheu9` at v0.38.0
(`main` at the same commit). This replaces the original "Modular Ship"
prompt pack. It keeps the owner's goals, records where they meet or
conflict with the code as it is, and puts the work in an order where
every stage builds on a finished, tested stage before it.

How to use it:

1. The owner decisions in Part I, Section 7 were answered on
   2026-12-13. Each stage names the decisions it relies on.
2. Run the stages in Part V one at a time, in order. Paste a stage's
   prompt into a new session (or this one) and approve its report
   before the next stage.
3. Each stage ends with the standing rules of Part IV: the full
   validation, a changelog entry, the documents it touches, and a stop.

## Contents

- Part I. Audit of the original pack against the codebase
- Part II. Creative direction
- Part III. Gameplay targets, today and target
- Part IV. Standing rules for every stage
- Part V. Stages
- Part VI. Execution protocol

## Part I. Audit of the Original Pack Against the Codebase

### 1. Sources and Method

Read for this review: `CLAUDE.md` and `.claude/rules/`, the
`web-frontend` skill profile, `data/*.json`, `shared/*.ts`,
`js/modules/{render,combat,weapons,powerups,mastery,endless,collectables,
accounts,persistence}/`, `docs/game-design-spec.md`,
`docs/accounts-design.md` and the manifests in `docs/tracking/`. Facts
below come from the code and data, not from type names alone.

### 2. What the Codebase Already Has

| Area          | Today                                                |
| ------------- | ---------------------------------------------------- |
| Engine        | Canvas 2D, own fixed-step simulation (1/60 s)        |
| Build         | Vite, TypeScript strict, zod-validated `data/*.json` |
| Arena         | 1280 x 720 logical units                             |
| Player sprite | `player-avatar.svg` + `player-decal.svg`, tinted     |
| Ship colours  | Hull and decal palettes + Custom picker (v0.38.0)    |
| Campaign HP   | Lives: 3 to 9, any hit costs one life                |
| Endless HP    | Shield and hull pools (`combat/health-pool.ts`)      |
| Weapons       | StarBlaster, Nose Beam, Ion Pulse, Star Power        |
| Mastery       | 4 persistent counters, continuous curve, badges      |
| Upgrades      | Hull Plate, Shield Upgrade, Ammo Storage, Battery    |
| Persistence   | Hangar profile: running maxima, synced to the Worker |
| Perks         | 5 Endless run perks with caps                        |
| Accounts      | Tiers Tourist, Pilot, Ace (+ Moderator, Admin)       |
| Art           | 70 SVG files, 44 of them Font Awesome Free           |
| Audio         | 25 samples x 3 formats; synth patches; synth music   |
| Fonts         | Press Start 2P only (OFL, latin and latin-ext)       |

Details that matter for this pack:

- **Weapons** (`data/arsenal.json`):
  - The StarBlaster (projectile) has four tracks: range (10,000 shots),
    fire interval (15,000), bullet speed (20,000) and damage (25,000).
    It starts slow, short and weak (1 s, 200 px, 400 px/s, 10 damage).
    That is the pack's "Front Blaster" in all but name.
  - The Nose Beam (Endless only, usable once the energy cell has
    capacity) has seven tracks counted in energy units: range, width,
    energy use, overheat chance, duration, cooldown and damage per
    second. Their milestones run from 5,000 to 40,000. `DualLaser`, at
    75,000, adds two wing beams.
  - The Ion Pulse has two tracks, damage and radius (milestones 400 and
    250 pulses), and a fixed 20 s cooldown in Endless.
  - Star Power has two tracks. The pack does not mention it; it stays.
- **Mastery** (`mastery/mastery-curve.ts`):
  `value = start + (best - start) * min(1, n / N) ^ 0.6`. Counters
  `blasterShots`, `beamEnergy`, `ionPulses` and `starPowerSeconds`
  persist across runs in the hangar and in cloud progress
  (`shared/progress-contract.ts`). Practice runs never write them.
- **Endless pools** (`data/endless.json`):
  - Shield: starts at 100, maximum 500. It regenerates 4/s after 3 s
    without damage, up to 20/s with upgrades.
  - Hull: starts at 100, maximum 500, never regenerates.
  - Damage drains the shield first. The Welding Set repairs 30 hull.
  - Hull Plate: hull maximum +10, filled at once.
  - Shield Upgrade: shield +10 and regeneration +0.4/s.
- **Two different "shields"**:
  - The campaign Shield is a timed power-up on the Q key: 10 s on, 30 s
    cooldown (15 s and 25 s with Extended Power).
  - Endless adds the passive shield pool on top. Endless also grants
    every power-up, so both exist there.
  - The pack's ON/OFF shield matches neither (see C-03).
- **Spawning** (`data/game.json` `collectables`):
  - Rarity is an integer from 1 to 8. Each rarity maps to a cooldown
    and a recovery rate.
  - The Quartermaster perk shifts consumables toward rarity 1.
  - The pack uses decimal rarities up to 15 (see C-06).
- **Accounts** (`shared/accounts-contract.ts`):
  - `tierOf` gives `tourist` when signed out, `pilot` when signed in,
    and `ace` when signed in with Endless unlocked.
  - Rights are a table (`RIGHTS`, `can`). Ship colours already use it
    (`shipBaseColour` for Pilot, `shipDecalColour` for Ace).
- **Rendering** (`js/modules/render/`):
  - `SpriteCache` loads every `assets/images/design/*.svg` eagerly and
    tints single-colour sprites per (sprite, colour, size).
  - `renderer.ts` is 594 lines, past the 300-line point at which the
    SOLID rule asks for a split.
  - Enemy colour tells the player what an enemy is (spec section 9,
    the ship palette test).
  - Hitboxes come from data (`hurtRadius` 16, `pickupRadius` 28), not
    from sprites.
- **Icons**: the HUD icons are Font Awesome Free SVGs, which is an
  Iconify-catalogued set. The `web-frontend` profile already names
  them as the project's icon source.
- **Reference material**:
  - `Futuristic3D.jpg` is not in the conversation uploads or the
    repository. It cannot be inspected until the owner supplies it.
  - No Nano Banana 3 (or any image generation) integration is
    available in this environment.

### 3. Conflicts With the Code or the Project Rules

| Id   | Original pack says                  | Code or rule says               |
| ---- | ----------------------------------- | --------------------------------|
| C-01 | Retro 8-bit pixel art is default    | Current art is flat icon SVG    |
| C-02 | Components reset each Endless run   | Hangar keeps upgrades for ever  |
| C-03 | Shield toggled ON/OFF, regen at OFF | Timed power-up + passive pool   |
| C-04 | Hull Plating is flat DR 5 to 50     | `hullPlate` adds hull max +10   |
| C-05 | Hull max 1,000 HP                   | Hull max 500 HP                 |
| C-06 | Decimal rarity, up to 15            | Integer rarity table 1 to 8     |
| C-07 | Loading Belt (rate) at 10,000       | Range at 10,000, rate at 15,000 |
| C-08 | Beam: speed track, no overheat      | Beam: overheat, duration tracks |
| C-09 | Beam goals 300,000 to 2,750,000     | Beam goals 5,000 to 40,000      |
| C-10 | Ion Pulse: 4 tracks, 5,000+ pulses  | 2 tracks, 250 and 400 pulses    |
| C-11 | Dual wing lasers at damage rank 8   | `DualLaser` badge at 75,000     |
| C-12 | Rear Jets up to 3x base speed       | Fixed 300 px/s, fairness tuned  |
| C-13 | Shield glow in hull colour          | Shield is green `#39ff14`       |
| C-14 | Weapon effects in decal colour      | Custom decal can be any colour  |
| C-15 | `CHANGELOG.md`                      | Changelog lives in `README.md`  |
| C-16 | Do not commit or push               | Commit after `validate:all`     |
| C-17 | `docs/audit/` and Prompt 0 audit    | `docs/tracking/` holds audits   |

Notes:

- **C-01:** the tinted SVG look is closest to the Modern 2D style.
  Making pixel art the default means new art for every sprite before
  Tourists see any change. The current art can be the base of the
  Modern style.
- **C-02:** the pack's run lifecycle resets component progression on a
  new Endless run. Today the hangar keeps ship upgrades and capacities
  as running maxima, merged with the Worker (`mergeProgress`).
  Resetting them is a progress-contract change: the Worker, the saves
  and older clients are affected.
- **C-03:** the pack's Shield Integrity Capacitor mastery counts
  "shield-on time", and its Regulator regenerates "while the shield is
  OFF". Neither the timed power-up nor the passive pool has an ON/OFF
  state that the player holds.
- **C-04 and C-05:** the pack's Hull Plating gives flat damage
  reduction (DR) up to 50. Endless damage today is 10 to 50 per hit,
  growing 1 % per sector. DR 50 would make the hull immune to almost
  everything until far sectors. The name also collides with the
  existing `hullPlate` collectable, which raises hull maximum.
- **C-09 and C-10:** pacing. The reactor gives 2 energy/s and the Ion
  Pulse cooldown is 20 s.
  - 5,000 pulses take at least 27.8 hours of non-stop pulsing, and
    25,000 take 139 hours.
  - 2,750,000 beam energy at the reactor rate is about 380 hours.
  - These goals need a play-time model before they are fixed.
- **C-12:** speed affects spawn safety, mercy radius timing and the
  fairness invariants F1 to F11 (spec section 15). A 3x ship (900 px/s)
  crosses the arena in 1.4 s.
- **C-14:** since v0.38.0 a Custom decal colour skips the
  enemy-distance rule. Player shots tinted in it could look like enemy
  shots. A weapon effect needs a shape cue, an outline, or the palette
  rule.

### 4. Missing Numbers

The pack forbids inventing numbers. These are needed and not given:

| Id   | Missing                                                      |
| ---- | ------------------------------------------------------------ |
| M-01 | Shield Integrity Capacitor: time goal for 50 to 500 HP       |
| M-02 | Shield Regulator: HP-regenerated goal for 1 to 10 HP/s       |
| M-03 | Rear Jets: activation-time goal, and what "burst" is         |
| M-04 | Maneuvering Thrusters: drift today, per-level step           |
| M-05 | Magazine: 50 to 1,000 in 20 steps is 47.5 per step           |
| M-06 | Energy Cell: 50 to 5,000 in 100 steps is 49.5 per step       |
| M-07 | Welding Tools, Star Energy: repair and recharge amounts      |
| M-08 | Rarity above 8: cooldown and recovery per rarity             |
| M-09 | Projectile, beam, ion: start and best value per track        |
| M-10 | Beam "speed": what it means (growth of reach over time?)     |
| M-11 | Ion Pulse "45 % of screen": width, height or diagonal        |
| M-12 | Ionizer secondary pulse: delay, and push distance            |
| M-13 | Shield and hull values for the campaign (lives today)        |
| M-14 | Per-variation art triggers for Engine (mastery rank or time) |

### 5. Ambiguities

- **A-01:** Shield Generator rule 2 says damage below DA "bypasses
  shield absorption and proceeds to hull damage". So weak hits would
  skip the shield and strong hits would be absorbed. Confirm that this
  is intended and not reversed.
- **A-02:** "Structural Integrity level 5 unlocks the Alien Laser". Is
  that a run level (per-run components) or a hangar level?
- **A-03:** is weapon mastery per run, or persistent as today? The
  pack's lifecycle says "initialize weapon mastery", but goals of
  25,000 shots only make sense when mastery persists.
- **A-04:** does the modular ship exist in the campaign? Campaign has
  lives and no components. Suggestion: the base variation of every
  layer.
- **A-05:** "Registered" means the Pilot tier. Moderators and admins
  have every right, so they would get all three styles.
- **A-06:** the Beam Weapon rank 10 "rotates beams rearward by 100
  degrees before powering down". The fairness rule says a beam may not
  snap. A player beam is safe, but the sweep must be readable.

### 6. Environment Limits

- No image generation tool is reachable from this environment. Stages
  that need new art produce generation briefs, prompts and a manifest
  with `replacementStatus: "brief"`, or use art the owner supplies.
  They never claim generated output.
- The two reference games (itch.io) may only guide mood. No pixels,
  shapes or names may be copied, and their licences do not cover this
  project.
- Every new font must be self-hosted, OFL or similar, and cover the
  Croatian diacritics (latin-ext).
- Every asset added must have a recorded source and licence before it
  ships. The legal pages name third-party licences.

### 7. Owner Decisions

Answered by the owner on 2026-12-13: the first two rows of the table
below in the owner's words, the rest "as recommended, adjusted later if
needed".

| Id   | Decision                                                       |
| ---- | -------------------------------------------------------------- |
| D-01 | Retro 8-bit pixel art is the default style                     |
| D-02 | One Endless run per player; a new run resets everything        |
| D-03 | Mastery belongs to that run and resets with it                 |
| D-04 | Keep the timed Shield power-up (Q)                             |
| D-05 | "Armour Plating"; every hit costs at least 1                   |
| D-06 | Fit today's rarity table and interpolate decimals              |
| D-07 | Measure play time first, then set the mastery goals            |
| D-08 | The pack's order: rate at 10,000, range at 15,000              |
| D-09 | Keep overheat and duration; speed = reach growth per second    |
| D-10 | The pack's four Ion Pulse tracks; details set in Stage 1       |
| D-11 | Rear Jets in Endless only; fairness suite must stay green      |
| D-12 | Missing numbers proposed in Stage 1 for owner approval         |
| D-13 | Campaign shows the base variation of every layer               |
| D-14 | Style saved on the device and in the profile, checked by tier  |
| D-15 | Shots keep a fixed shape and a light core; glow in decal       |
| D-16 | Art briefs written here; the owner supplies or licenses art    |

What the decisions mean:

- **D-01, default style.** Retro 8-bit is the default for everyone and
  the only style for players who are not signed in. Today's flat SVG
  art becomes the base of the Modern 2D style. Until the Retro art is
  finished (Stage 9), every style falls back to today's art, so nothing
  regresses in between.
- **D-02, one Endless run per player.** A player has at most one Endless
  run. It holds the run's components, capacities, unlocks, perks and
  checkpoint, and is kept in the Endless autosave slot on the server.
  Continue and checkpoint continue resume it, without limit, as today.
  Starting a new run is a separate action. It opens a confirmation
  dialog (EN and HR) that says every upgrade, capacity, unlock, perk
  and mastery of the current run will be reset, with "Start new run"
  and "Cancel". Cancel is the default focus. Manual save slots hold
  snapshots of the same run; loading one cannot create a second run.
- **D-03, mastery.** Weapon mastery counters belong to the one run and
  reset when the player confirms a new run. Mastery badges already
  earned, achievements, statistics and leaderboard scores stay on the
  account. The hangar's persistent counters, ship upgrades and
  capacities are retired (Stage 3). Owner's note: "we will adjust later
  if needed", so the counters stay behind one data switch.
- **D-04:** keep the timed Shield power-up (Q), and make its upgrades
  the Capacitor and Generators. "Shield-on time" then means seconds
  with the power-up active, and "regenerates while OFF" means during
  its cooldown. This needs no new control and keeps the campaign
  unchanged.
- **D-05:** name it "Armour Plating" so it does not collide with
  `hullPlate`. Cap DR below the smallest damage, so a hit always costs
  at least 1.
- **D-06:** fit the existing table (log-linear in rarity) and
  interpolate decimals. A test pins rarities 1 to 8 to today's values.
- **D-07:** measure first. Stage 4 adds bot telemetry that reports
  hours to each goal. The owner then sets goals in `data/`. With one
  run per player, goals must be reachable within one long run.
- **D-14:** both. A profile field (like ship colours) for players who
  are signed in, a device setting otherwise, and validation against the
  tier on every load.
- **D-15:** player shots keep a fixed shape (no fill-only discs) and a
  light core. Only the glow takes the decal colour.
- **A-01** stays as the pack wrote it (hits below DA bypass the shield)
  unless Stage 5 tests show it breaks a fairness invariant; then it
  goes back to the owner.

### 7a. Status After Stage 1

Stage 1 (2026-12-13) wrote the decided rules into
`docs/game-design-spec.md`, Section 20, and the planned ids into the
manifests in `docs/tracking/`. "Closed" means a decision or a project
rule settles it. "Approved" means Section 20.8 of the spec holds a
proposal (P-nn) that the owner approved on 2026-12-13 ("as
recommended"); it enters `data/` in the stage that implements it.
Nothing is open.

| Id          | Status   | Settled by                                   |
| ----------- | -------- | -------------------------------------------- |
| C-01        | Closed   | D-01                                         |
| C-02        | Closed   | D-02, D-03                                   |
| C-03        | Closed   | D-04; consequence O-01 confirmed             |
| C-04        | Approved | D-05 names it; range P-04, retirement P-15   |
| C-05        | Approved | P-08 (1,000 HP, +90 per level)               |
| C-06        | Closed   | D-06; above rarity 8 proposal P-10           |
| C-07        | Closed   | D-08                                         |
| C-08        | Closed   | D-09; reach speed proposal P-12              |
| C-09, C-10  | Closed   | D-07 (goals measured first), D-10, P-13      |
| C-11        | Closed   | `DualLaser` moves to beam damage rank 8      |
| C-12        | Approved | D-11; 3x only if F1 to F11 stay green, P-07  |
| C-13        | Approved | P-17 (hull colour with a light core rim)     |
| C-14        | Closed   | D-15                                         |
| C-15        | Closed   | Project rule: changelog in `README.md`       |
| C-16        | Closed   | Part IV: commit only when the owner asks     |
| C-17        | Closed   | Project rule: audits in `docs/tracking/`     |
| M-01        | Approved | P-01                                         |
| M-02        | Approved | P-02                                         |
| M-03        | Approved | P-03, P-07                                   |
| M-04        | Approved | P-05                                         |
| M-05, M-06  | Approved | P-06                                         |
| M-07        | Approved | P-09                                         |
| M-08        | Approved | P-10                                         |
| M-09        | Approved | Today's values kept; P-12, P-13 for new ones |
| M-10        | Approved | D-09 defines it; values P-12                 |
| M-11        | Approved | P-11 (45 % of the arena width)               |
| M-12        | Approved | P-13                                         |
| M-13        | Approved | P-18 (campaign keeps lives)                  |
| M-14        | Approved | P-16 (`max(1, rank)`)                        |
| A-01        | Closed   | As written; back to owner if Stage 5 fails   |
| A-02        | Closed   | D-02: the run's level                        |
| A-03        | Closed   | D-03: mastery per run                        |
| A-04        | Closed   | D-13                                         |
| A-05        | Closed   | Moderators and admins get every style        |
| A-06        | Approved | P-14 (100 degrees over 1 s)                  |
| D-10, D-12  | Approved | P-13; the whole Section 20.8 of the spec     |

Points raised by Stage 1 and settled by the owner on 2026-12-13
(Section 20.9 of the spec):

- **O-01, confirmed:** D-04 with damage rule 1 ends today's always-on
  Endless shield pool; the change lands in Stage 5.
- **O-02, renamed:** the perks `capacitor` and `plating` are shown as
  Reactor Booster and Shield Booster (EN and HR); the ids stay.
- **O-03, supplied in part:** two reference sheets are in
  `docs/assets/references/`. `Futuristic3D.jpg` and production art with
  a recorded licence are still to come (D-16).

## Part II. Creative Direction

### 8. Roles

Act as lead game designer, art director, atmosphere and animation
director, and technical architect. Keep the game coherent as a whole.
Separate four things in every report: existing behaviour, confirmed
owner requirements, your recommendations, and decisions that need
approval. Never invent mechanics, numbers or licences, and never
replace an asset silently.

### 9. Three Presentation Styles, One Game

Gameplay, physics, hitboxes, weapon statistics, spawns, progression,
score and accounts are shared. Only presentation changes: sprites,
effects, backgrounds, HUD skin, menus and dialogs, fonts, sound
samples, and music treatment. A style may never change a hitbox,
damage, speed, spawn chance, difficulty or requirement. Enemy colour
coding is gameplay information, so every style keeps it (teal, silver,
blue, pink families; `data/enemies.json`).

| Style             | Who may choose it             | Art basis             |
| ----------------- | ----------------------------- | --------------------- |
| Retro 8-bit       | Everyone; the default         | New pixel art         |
| Modern 2D icon    | Pilot and above               | Today's SVG, polished |
| Futuristic 3D     | Ace and above                 | Pre-rendered sprites  |

**Retro 8-bit.** Original pixel art at one pixel scale (suggested: a
16 x 16 ship upscaled x3 with nearest-neighbour). It uses a restrained
palette, pixel exhaust and shields, stepped animation (8 to 12 frames
per second) and the Press Start 2P font. Reference for mood only:
gvituri "Space Shooter" (itch.io).

**Modern 2D icon-like.** Clean shapes with one outline weight, soft
gradients and smooth tweened motion. Iconify (Font Awesome Free today)
supplies UI icons only; ships, enemies, bosses and effects are bespoke.
Reference for mood only: Royal Graphics "Space Game Assets" (itch.io).

**Futuristic 3D realistic.** A 2D game with pre-rendered sprites:
metal and composite materials, emissive panels, one light direction
(upper left), and the same camera angle and scale for every ship part.
No 3D engine. Reference: `Futuristic3D.jpg` once the owner supplies it.

### 10. Style Access

- Rights, not ad hoc checks: add `styleModern` (Pilot and up) and
  `styleFuturistic` (Ace and up) to `RIGHTS` in
  `shared/accounts-contract.ts`.
- Validate on display, on selection and on every load of a saved
  choice. Fall back to the highest permitted style. Choosing a style
  never grants a right.
- Locked styles may show a preview with a plain statement of what
  unlocks them. They are not selectable.

## Part III. Gameplay Targets, Today and Target

Owner requirements from the original pack, each beside what exists.
"Open" marks a number or rule that a decision in Part I must settle
first.

### 11. Modular Ship Layers

Draw order (back to front): engine glow, engine, beam weapon, hull,
projectile weapon modules, decal, shield. All layers share the ship
transform, which is position and facing from the simulation. Anchor
points come from one mount table per style.

| Layer             | Variations | Driven by                    | Colour |
| ----------------- | ---------- | ---------------------------- | ------ |
| Hull              | 10         | Structural Integrity level   | Hull   |
| Shield            | 10         | Shield Capacitor level       | Hull   |
| Engine            | 10         | Rear Jets mastery rank       | Hull   |
| Projectile weapon | 10 + mods  | Projectile mastery           | Decal  |
| Beam weapon       | 10 + mods  | Beam mastery                 | Decal  |
| Ion Pulse effect  | by track   | Ion mastery                  | Decal  |

Milestones: projectile damage rank 3 adds inner-wing blasters, and
rank 10 a third nose blaster. Beam damage rank 8 adds wing-tip lasers
(today's `DualLaser`, C-11). At rank 10 the beams sweep 100 degrees
rearward when powering down. Mount positions need owner approval after
the layer sheet (Stage 7).

### 12. Weapon Mastery

All tracks progress at once from real use, with 10 displayed ranks (one
per 10 % of the goal) and a cap at 100 %. The value stays continuous
(today's curve). The usage counters stay as they are: shots fired,
beam energy drawn, and pulses fired by the player. Secondary pulses
never count.

| Weapon     | Track (pack name)       | Pack goal | Today                    |
| ---------- | ----------------------- | --------- | ------------------------ |
| Projectile | Loading Belt, rate      | 10,000    | rate at 15,000 (C-07)    |
| Projectile | Targeting Sensor, range | 15,000    | range at 10,000          |
| Projectile | Blaster Barrel, speed   | 20,000    | same                     |
| Projectile | Custom Projectiles, dmg | 25,000    | same                     |
| Beam       | Laser Regulator, width  | 300,000   | width at 6,500 (C-09)    |
| Beam       | Focus Adjuster, reach   | 450,000   | range at 5,000           |
| Beam       | Collider, speed         | 675,000   | none (M-10)              |
| Beam       | Charging Chamber, use   | 1,050,000 | energy use at 9,000      |
| Beam       | Heat Sync, cooldown     | 1,575,000 | cooldown at 28,000       |
| Beam       | Laser Amplifier, dps    | 2,750,000 | dps at 40,000            |
| Ion Pulse  | Pulse Generator, radius | 5,000     | radius at 250 (C-10)     |
| Ion Pulse  | Frequency Mod., speed   | 7,500     | none                     |
| Ion Pulse  | Ionizer, damage, push   | 15,000    | damage at 400            |
| Ion Pulse  | Coolant Plasma, cooldwn | 25,000    | fixed 20 s               |

Beam unlock: the Alien Laser collectable (rarity 8) becomes eligible at
Structural Integrity level 5 and is picked up once. Today the beam is
available as soon as the energy cell has capacity.

Ion Pulse milestones: Pulse Generator rank 10 reaches 45 % of the
screen (M-11), plus 5 % from Frequency Modulator rank 10. Ionizer rank
10 adds a half-strength secondary pulse and adds 15 % to the cooldown.
Coolant Plasma removes up to 50 % of the base cooldown.

### 13. Components (Collectable Upgrades)

Each eligible pickup raises its component by exactly one level. A
component at its maximum stops spawning its collectable, and a pickup
that arrives late is refused safely.

| Component        | Base   | Max      | Steps | Rarity  | Today            |
| ---------------- | ------ | -------- | ----- | ------- | ---------------- |
| Structural Int.  | 100 HP | 1,000 HP | 10    | 4 to 12 | hull 100 to 500  |
| Armour Plating   | DR 5   | DR 50    | 10    | 6 to 15 | none (C-04)      |
| Shield Gen.      | DA 1   | DA 10    | 10    | 5 to 15 | none             |
| Maneuvering Thr. | 0 %    | 50 %     | 10    | 6 to 15 | none (M-04)      |
| Ammo Magazine    | 50     | 1,000    | 20    | 3 to 12 | 20, +20 to 1,000 |
| Energy Cell      | 50     | 5,000    | 100   | 4 to 15 | 50, +50 to 5,000 |

Mastery-driven components: the Shield Integrity Capacitor (50 to 500
HP, M-01), the Shield Regulator (1 to 10 HP/s, M-02) and Rear Jets (up
to 3x speed, C-12, M-03).

Consumables: Welding Tools (rarity 2, repair only, M-07), Star Energy
(rarity 4, shield recharge, M-07), Bullet (rarity 2, +1), Ammo Box
(rarity 5, +5; today's Bullet Pack) and Battery Pack (rarity 5, +50).
Capacity upgrades do not refill; today's Hull Plate does (C-04).

Rarity of upgrade `k` of `N`, from `Rmin` to `Rmax`:

```text
rarity(k) = Rmin + ((k - 1) / (N - 1)) * (Rmax - Rmin)   (N > 1)
rarity(1) = Rmin                                          (N = 1)
```

Rarity stays separate from probability, cooldown and eligibility.
Cooldown and recovery for a decimal rarity come from D-06.

### 14. Damage Resolution

One function resolves all player damage in Endless (contact, shots,
beams, bosses). `D` is the incoming damage, `DA` the Shield Generator
absorption, `S` the shield HP and `L` the Shield Generator level.

1. Shield inactive or depleted: no absorption, no repair.
2. `D < DA`: the hit bypasses absorption and goes to the hull (A-01).
3. `D >= DA`: subtract `DA`, then apply the rest to `S`.
4. The shield absorbs the rest without overflow: repair the hull by
   `L`, capped at hull maximum.
5. Overflow reaches the hull: no repair.
6. Rest is zero: repair only if the shield is active and operational.
7. Armour Plating subtracts its DR from hull damage once, after the
   shield, with a minimum of 1 if D-05 is accepted.

A boundary test covers every rule.

## Part IV. Standing Rules for Every Stage

These come from `CLAUDE.md` and `.claude/rules/`. Each stage prompt
includes them by reference.

- Work on a `claude/` feature branch, never on `main`. Promotion to
  `main` is the owner's action.
- Inspect before you change, explain the change, and keep to the
  stage's scope.
- Simulation determinism: numbers live in `data/*.json` behind zod
  schemas. The simulation uses only the seeded `Rng` and world time.
  Rendering, audio and UI only listen to events. A new system joins
  `SYSTEMS` in `simulation/simulation.ts`.
- Fairness invariants F1 to F11 stay green. A change that breaks one is
  a design change and goes to the owner first.
- SSOT: one home per list, key and limit (`.claude/rules/ssot.md`).
  Shapes the Worker shares go in `shared/`. A Worker contract change
  stays backward compatible or bumps `API_VERSION`.
- Every UI string exists in English and Croatian, and the paired pages
  change together.
- No emojis, no absolute paths, and no suppressions (no
  `eslint-disable`, `@ts-ignore`, `.skip` or relaxed configs).
- Accessibility: WCAG 2.2 AA in every style. Reduced motion is honoured
  and flashes stay at most 3 per second. HUD text keeps 4.5:1 contrast
  and HUD graphics 3:1.
- Every stage ends with:
  - `npm run validate:all` passing with zero errors and warnings;
  - a `README.md` changelog entry (`changelog-architect` skill) and a
    `package.json` version bump, with `package-lock.json` refreshed;
  - the documents from `documentation-sync.md` that the stage touches;
  - a report of files changed, tests run with their real results, and
    open decisions.
- Commit and push only when the owner asks. Then stop and wait for
  approval.

## Part V. Stages

Order and why: the inventory and decisions come first, because
everything else depends on them. Shared architecture comes before
gameplay, and gameplay before the visuals that show it. Art comes last,
one style at a time, starting with the style closest to today's art.
The renamed and reordered stages map to the original prompts:

| Stage | Title                                 | Original prompt |
| ----- | ------------------------------------- | --------------- |
| 0     | Asset inventory and manifest          | 0 (part)        |
| 1     | Decisions into the design spec        | 0 (part)        |
| 2     | Presentation architecture             | 1 (part)        |
| 3     | Run state and persistence model       | 1 (part)        |
| 4     | Component progression and spawning    | 7, 9 (part)     |
| 5     | Damage resolution                     | 9 (part)        |
| 6     | Weapon mastery and unlocks            | 8               |
| 7     | Modular ship layer system             | 6               |
| 8     | Style selection and access            | 2               |
| 9     | Retro 8-bit style (default)           | 3               |
| 10    | Modern 2D style                       | 4               |
| 11    | Futuristic 3D style                   | 5               |
| 12    | Animation, atmosphere and audio       | 10              |
| 13    | Integration audit and handover        | 11, 12          |

Retro (Stage 9) comes first of the three styles because it is the
default that every player sees (D-01). Modern (Stage 10) builds on
today's art. Style selection (Stage 8) is in place before either, so
each style can be tested by switching to it.

### Stage 0. Asset Inventory and Manifest

Needs: nothing. Changes: documentation, a schema and a test only. No
game code, art, data or configuration changes.

```text
Read CLAUDE.md, .claude/rules/ and docs/modular-ship-prompt-pack.md
Part I. Inventory every file under assets/ and every runtime reference
to it, including dynamic loads: import.meta.glob in
js/modules/render/sprite-cache.ts, data/sounds.json and
js/modules/audio/sfx/sample-bank.ts, sprite names in data/*.json, CSS
url() and HTML src/href.

Create docs/assets/ with README.md, asset-catalogue.md,
asset-usage-map.md, asset-gaps.md (historical; later consolidated), asset-licensing.md,
style-asset-matrix.md and asset-manifest.json. Each manifest entry has
the fields of the original pack (id, name, path, fileType, mediaType,
category, subcategory, description, dimensions, frameCount, frameRate,
duration, format, fileSize, transparency, colourSpace, source, license,
attribution, usageStatus, usageReferences, gameModes, visualStyles,
layer, progressionDependency, customizationDependency, animationState,
replacementStatus, notes), with null where a value cannot be measured.
Statuses: active, referenced, unused, obsolete, duplicate, missing,
placeholder, needs_review, unknown.

Put the zod schema for the manifest in tooling/asset-manifest.ts. Add
tests/unit/asset-manifest.test.ts. It checks that every file under
assets/ has exactly one entry, that every entry's path exists, and that
every sprite or sound id named in data/*.json has an active entry.

Icon assessment, in asset-licensing.md: list the Font Awesome Free
SVGs, confirm their licence (CC BY 4.0 for icons) and where it is
credited, mark each as UI icon or stand-in game art, and say which
need bespoke art per style. Do not replace any icon.

Record that Futuristic3D.jpg is not available and that no image
generation tool is reachable. Do not delete, rename or edit any asset.
Report counts by category and status. Then stop.
```

### Stage 1. Decisions Into the Design Spec

Needs: the owner's answers to D-01 to D-16. Changes: documentation
only.

```text
Take the owner's answers to Part I, Section 7 of
docs/modular-ship-prompt-pack.md. Write the agreed rules and every
agreed number into docs/game-design-spec.md (new sections for
components, damage resolution, weapon tracks and presentation styles)
and the HTML summaries src/docs/game-spec.html and
src/docs/game-spec-hr.html. Add the planned ids to the manifests in
docs/tracking/, marked "planned". For each missing number (M-01 to
M-14, D-10, D-12) write a proposal with its reasoning in a table for
the owner to approve; nothing proposed enters data/ until approved.
Update Part I of the prompt pack with the
answers, and close each conflict, missing number and ambiguity or keep
it open. Then stop.
```

### Stage 2. Presentation Architecture

Needs: Stage 0, and D-01 and D-14. Changes: render and UI code. No new
art and no visible change: today's art is registered as one style.

```text
Introduce a presentation-style layer without changing what players
see.

1. shared/visual-styles.ts: the style ids (retro, modern, futuristic),
   schema-free like shared/locales.ts, and the default.
2. An asset registry keyed by style and logical asset id
   (js/modules/render/asset-registry.ts). It replaces the direct glob
   in sprite-cache.ts and loads only the active style's files (lazy
   import.meta.glob per style folder). Today's sprites register as the
   Modern style (D-01), the default id is Retro, and every style falls
   back to today's sprites per asset until its own art exists.
3. A presenter interface that turns world state and events into draw
   calls. Split js/modules/render/renderer.ts (594 lines) along it:
   arena, entities, player, effects, HUD canvas. The simulation does
   not change.
4. A CSS theme hook: body[data-style] with cascade-layer tokens in
   css/, and no visual change for the current style.
5. Tests: the registry falls back per asset, the same world renders
   with every style id, no style module imports from the simulation
   folders, and hitboxes come from data (renderer independent).

Keep the browser gate, W3C and axe green. Then stop.
```

### Stage 3. Run State and Persistence Model

Needs: D-02, D-03 and D-13. Changes: world state, saves, the progress
contract, the Worker and one dialog.

```text
Implement one Endless run per player (D-02, D-03).

1. One run lifecycle owner (extend js/modules/progression/ or
   endless/, do not add a parallel one). It initialises component
   levels, capacities, weapon unlocks, mastery counters and visual
   progression for a new Endless run. It keeps them on pause, continue,
   checkpoint continue and load, and leaves the campaign unchanged.
2. The run lives in the Endless autosave slot on the server
   (auto-endless) and in the local mirror. Entering Endless resumes
   it; with no run, a new one starts.
3. "New Endless run": a separate action on the start screen, shown only
   when a run exists. It opens a dialog in index.html (EN and HR
   strings) that names what is reset (upgrades, capacities, unlocks,
   perks, mastery) and what is kept (badges, achievements, statistics,
   scores). Buttons "Start new run" and "Cancel", focus on Cancel,
   Escape cancels. Only confirmation resets the run.
4. Manual save slots and tokens keep working as snapshots of the same
   run. Loading one replaces the current run state and never adds a
   second run.
5. Retire the hangar's persistent counters, ship upgrades and
   capacities (shared/progress-contract.ts): keep reading them so older
   clients and the Worker stay compatible, stop writing them, and keep
   mergeProgress from lowering anything. Keep the mastery reset behind
   one data switch (the owner may revert D-03). Bump API_VERSION only
   if compatibility cannot be kept.
6. Save format (js/modules/saves/): add the run state (components,
   capacities, unlocks, counters) with a version bump and a migration.
   An old save migrates its hangar values into the run, so no player
   loses progress on the day this ships.
7. Tests: one run only; the dialog shows only with a run; Cancel
   changes nothing; confirm resets exactly the listed state and keeps
   badges, achievements, statistics and scores; continue, checkpoint
   and load keep the state; old saves migrate; Worker tests pass.
8. Docs: docs/accounts-design.md (progress, saves),
   docs/tracking/systems-manifest.md and upgrades-manifest.md,
   manual.html and manual-hr.html (new run), and legal.html and
   legal-hr.html if stored data changes.

Then stop.
```

### Stage 4. Component Progression and Spawning

Needs: Stages 1 and 3, and D-05, D-06 and D-12. Changes: data, schemas,
simulation and the Endless spawn table.

```text
Implement the components of Part III, Section 13 with the numbers fixed
in Stage 1.

1. data/endless.json: one entry per component (base, max, steps,
   rarity range, collectable id). Validate it in the endless schema.
   Increments come from data, never from code.
2. Decimal rarity: rarity(k) per the formula, and cooldown and recovery
   for any rarity from the agreed rule (D-06). A test pins rarities 1
   to 8 to today's table, so existing spawns do not move. The
   Quartermaster perk keeps working on decimal rarities.
3. Eligibility: a maxed component removes its collectable from the
   table. A collectable already on screen that becomes ineligible is
   refused on pickup with no effect (and an event for the UI).
4. New collectables (Structural Elements, Armour Plating, Shield
   Generator part, Engine Parts, Star Energy, Alien Laser): ids in
   data/game.json kinds, placeholder sprites registered in the asset
   registry, and EN and HR names.
5. Bot telemetry (tests/helpers/): report the expected minutes to each
   component maximum and each mastery goal for the scripted bot, for
   D-07.
6. Tests: increments, caps, endpoints of every rarity range, decimal
   rarities, max-level exclusion, run reset, and pause and continue.
7. Docs: spec, docs/tracking/spawns-manifest.md and
   upgrades-manifest.md (the tracking test checks the ids), and
   manual.html and manual-hr.html for the new pickups.

Then stop.
```

### Stage 5. Damage Resolution

Needs: Stage 4, and A-01 and D-05 answered.

```text
Centralise player damage in Endless in one function in
js/modules/combat/ (extend health-pool.ts or endless/endless-damage.ts,
no parallel path). Implement Part III, Section 14 exactly, including
the Shield Generator repair and Armour Plating once, after the shield.
Route every damage source through it: contact, bullets, heavy shots,
beams, boss shots and boss contact.

Add a boundary test for every numbered rule: D just below, equal to and
above DA; exact absorption; overflow by 1; zero remainder; inactive
shield; depleted shield; repair cap. Add a regression test that the
campaign's one-life-per-hit rule is unchanged. Run the fairness suite.
Update spec section 13 and the systems manifest damage table. Then
stop.
```

### Stage 6. Weapon Mastery and Unlocks

Needs: Stages 4 and 5, and D-07 to D-10.

```text
Rework weapon mastery to the agreed tracks.

1. data/arsenal.json: the agreed tracks per weapon, with start, best
   and goal. Keep the counters in MASTERY_COUNTERS; they are run state
   since Stage 3. Keep
   mastery-curve.ts unless the owner changed it. Add ranks:
   rank = min(10, floor(10 * n / N)).
2. Projectile: the agreed goal order (D-08). Beam: the agreed track set
   (D-09), with DualLaser tied to damage rank 8. Ion Pulse: the agreed
   four tracks, the cooldown from Coolant Plasma, and the secondary
   pulse (it never counts as a player pulse).
3. Alien Laser: eligible at Structural Integrity level 5. It is a
   one-time unlock in the run, and the beam is unavailable before it.
4. Badges: keep the existing badge ids where a track keeps its meaning.
   Map retired badges in data, and never take an earned badge away.
5. Hangar dialog: show ranks 1 to 10 per track.
6. Tests: real-use counting only (no invalid fire, no pickups, no
   secondary pulses), simultaneous progress, rank thresholds,
   continuous values, unlocks, milestones, resource use, cooldowns, and
   run reset.
7. Docs: spec, upgrades-manifest.md, manual.html and manual-hr.html.
   Update shared/score-bounds.ts only through its data-derived
   computation.

Then stop.
```

### Stage 7. Modular Ship Layer System

Needs: Stages 2 to 6.

```text
Build the layer composition for the player ship in the render layer.

1. A layer model: hull, shield, engine, beam weapon, projectile weapon
   modules, decal. Each layer has a variation 0 to 9, visibility, and
   an animation state. The model is derived each frame from world state
   (component levels, mastery ranks, unlocks), never stored as a second
   truth.
2. A mount table per style: anchor points in ship space, the draw order
   of Part III, Section 11, and one shared transform from the
   simulation's position and facing.
3. Colour rules: hull colour for hull, shield glow and engine; decal
   colour for weapons and weapon effects, with the D-15 safeguard. The
   v0.38.0 outline for a dark custom hull still applies.
4. Placeholder art: build the variations from today's
   player-avatar.svg and player-decal.svg plus simple procedural
   modules, so the system is testable before final art.
5. Produce a layer sheet (docs/architecture/modular-ship.md) with mount
   positions for the owner to approve: inner-wing blasters, third nose
   blaster, wing-tip lasers.
6. Tests: tier-to-variation mapping, mount visibility per milestone,
   tinting per layer, draw order, run reset, and campaign shows base
   layers.

Then stop.
```

### Stage 8. Style Selection and Access

Needs: Stage 2 and D-14. Can run in parallel with Stages 3 to 7 if the
owner wants it earlier.

```text
Let players choose a style within their rights.

1. Rights styleModern (Pilot and up) and styleFuturistic (Ace and up)
   in shared/accounts-contract.ts, with the docs/accounts-design.md
   rights table.
2. Persistence per D-14: a settings field (persistence/settings.ts)
   and, for signed-in players, an optional profile field (nullable,
   backward compatible, like shipBaseCustom). The Worker validates it
   against the tier.
3. Validation on display, select and every load. Loss of access falls
   back to the highest permitted style, logged with logger.info.
4. A selector in the settings dialog: styles shown in order, locked
   ones with their unlock condition as text, keyboard and screen-reader
   accessible, EN and HR.
5. Tests for every combination: Tourist, Pilot, Ace, moderator, saved
   style kept, invalid saved value, access revoked, and offline (no
   session).
6. Docs: manuals, accounts-design, and legal pages if the profile
   stores the choice.

Then stop.
```

### Stage 9. Retro 8-bit Style

Needs: Stages 7 and 8, and D-16.

```text
Complete the Retro 8-bit presentation, the default style for every
player and the only one for players who are not signed in (D-01). Use
one pixel scale and grid for everything, nearest-neighbour scaling
(imageSmoothingEnabled false), and a restrained palette that keeps the
enemy colour families. Animation is stepped. Use Press Start 2P
throughout and pixel-styled dialogs, HUD and notices. Audio: retro
sample set or synth patches from the existing synth.

Art is original (owner, commissioned or generated by the owner's tool).
Nothing is copied from the reference game. Assets without a source
stay as briefs and fall back to today's art. Update the manifest and
style matrix. Check contrast, reduced motion and readability in the
browser gate with screenshots of every dialog. Then stop.
```

### Stage 10. Modern 2D Style

Needs: Stage 9.

```text
Complete the Modern 2D presentation from today's art (D-01): player
layers, enemies (keep the colour families), bosses, projectiles,
collectables, explosions, shields, exhaust, background, HUD skin, menus
and dialogs, and a modern UI font with latin-ext, self-hosted.

Use Iconify (Font Awesome Free or another catalogued set) only for UI
icons, as the web-frontend skill says, importing single SVGs. Use no
generic icons for complex game objects. Use art the owner supplied or
licensed. Where art is missing, write a brief in
docs/assets/asset-generation-briefs.md and keep the placeholder. Update
the manifest and style matrix for every asset. Check contrast, reduced
motion and readability in the browser gate with screenshots of every
dialog. Then stop.
```

### Stage 11. Futuristic 3D Style

Needs: Stage 10, `Futuristic3D.jpg` from the owner, and an art source.

```text
Inspect Futuristic3D.jpg. Write the art direction (materials, light
from the upper left, camera angle, scale, emissive accents) and
reusable generation briefs before any batch. Ship parts share the
camera angle, scale and mount alignment of the Stage 7 mount table.

Render as 2D sprites or sprite sheets from pre-rendered 3D, with no 3D
engine. Keep the total size of the style pack within a budget agreed in
the report, loaded only for Ace players who select it. Keep combat
readable: enemy colour families, projectile contrast, and no
background detail at projectile brightness.

If no generation tool is available, deliver the briefs and the
manifest entries with replacementStatus "brief", and say so. Then stop.
```

### Stage 12. Animation, Atmosphere and Audio

Needs: Stages 9 to 11.

```text
Audit animation and audio across the three styles and make them
coherent: idle and thrust, damage, shield on and off, firing, cooldown,
beam charge and fire, the rank 10 beam sweep, Ion Pulse expansion and
the secondary pulse, enemies, bosses, explosions, pickups, UI
transitions, notices, dialogs and backgrounds.

Keep one audio event map (js/modules/audio/audio-director.ts). Styles
may swap samples, but each gameplay event keeps one meaning. Keep the
volume settings. Add samples only in the three-format ladder of
data/sounds.json.

Performance: no idle loops, particle caps, effects removed with their
owner, pause and game over respected. Reduced motion keeps state
changes visible without movement. Then stop.
```

### Stage 13. Integration Audit and Handover

```text
Verify gameplay (components, mastery, ranks, run reset, continue,
unlocks, milestones, rarity, eligibility, damage, perks, campaign
unchanged). Verify every style (ship layers, weapons, enemies, bosses,
projectiles, pickups, explosions, background, HUD, menus, dialogs,
fonts, audio) with browser screenshots. Verify access for Tourist,
Pilot, Ace and moderator, saved choices, revocation and invalid values.
Verify assets: manifest complete, no broken paths, licences recorded,
styles assigned.

Run npm run validate:all and report only results you ran. Fix
regressions caused by this work only. Bring every document in
documentation-sync.md up to date, then write the handover report:
architecture, gameplay changes, weapon and component progression,
styles, access rules, asset statistics, new and changed assets, sources
and licences, animation and audio, customisation, files changed, test
and build results, missing assets, open decisions, known limits, branch
and commit status. Then stop.
```

## Part VI. Execution Protocol

| Stage | Needs decisions          | Approval before next |
| ----- | ------------------------ | -------------------- |
| 0     | none                     | yes                  |
| 1     | D-01 to D-16             | yes                  |
| 2     | D-01, D-14               | yes                  |
| 3     | D-02, D-03, D-13         | yes                  |
| 4     | D-05, D-06, D-12         | yes                  |
| 5     | D-05, A-01               | yes                  |
| 6     | D-07 to D-10             | yes                  |
| 7     | D-15, mount approval     | yes                  |
| 8     | D-14                     | yes                  |
| 9     | D-01, D-16               | yes                  |
| 10    | D-16                     | yes                  |
| 11    | D-16, reference image    | yes                  |
| 12    | none new                 | yes                  |
| 13    | none new                 | final review         |

For every stage: inspect, explain, implement only the approved scope,
update the documents, run the gates, report the files and real results,
list open decisions, and stop. Never run the whole pack as one task.
