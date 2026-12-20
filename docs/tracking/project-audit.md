# Star Eater Retro: Project Audit

> Historical audit snapshot from 2026-12-13 (v0.30.1). Its measured values,
> backlog and implementation status are not a current defect list. Use the
> current design spec, data/registries and ship handover for present state.

- **Audited branch:** `claude/all-merged` (v0.30.1, commit `1e06df0`),
  which is `main` (`21c91cb`) plus the v0.30.0 and v0.30.1 work.
- **Audit date:** 2026-12-13.
- **Inputs:** the owner's earlier analysis (reviewed in Section 2), the
  source, `data/*.json`, the docs, a full `npm run validate:all` run
  (714 tests, 88.2 % line coverage, browser gate clean) and seeded
  measurement runs of the scripted test bot.

Companion manifests in this folder:

- `upgrades-manifest.md`: every player upgrade and its logic.
- `spawns-manifest.md`: every item spawn, its rule, rarity and interval.
- `systems-manifest.md`: everything else worth tracking.

## 1. How the Numbers Were Measured

Statements marked **measured** come from the scripted bot
(`tests/helpers/bot.ts`) with the `invincible` practice option, three
seeds (11, 22, 33):

- a full campaign from level 1 to the level 75 victory (2,019 s to
  2,218 s of active play per run);
- 30 minutes of Endless Mode from level 76 (sectors 76 to 101).

The bot is a test tool, not a player: it does not chase every pickup and
never fires the Nose Beam. Counts of pickups the bot did not collect are
therefore an upper bound for a skilled player. Counts of pickups that the
game itself removed (for example at a level clear) are not affected by
bot skill and are reported as such.

## 2. Review of the Earlier Analysis

The earlier analysis names `main` at `21c91cb` as its baseline, but its
repository facts match an older snapshot (around v0.27.0, commit
`e26c0ef`). The architectural reading is sound; several facts and two
findings need correcting.

### 2.1 Facts

| Claim in the analysis          | At `21c91cb`                | Verdict |
| ------------------------------ | --------------------------- | ------- |
| Version 0.27.0                 | 0.29.0                      | Stale   |
| Node >= 22.13.0                | >= 22.18.0                  | Stale   |
| 497 tracked files              | 523                         | Stale   |
| `check` lacks knip             | `check` runs knip           | Stale   |
| CI: check, Markdown, build     | CI runs `full-validation`   | Stale   |
| Changelog rule names CHANGELOG | Names README `## Changelog` | Stale   |
| 75 levels, 5 bosses, 16 types  | Same                        | Correct |
| Separate spawn tables per mode | Same                        | Correct |
| Mastery curve and exponent 0.6 | Same                        | Correct |
| Perks stack, survive continues | Same                        | Correct |

`full-validation.yml` runs `npm run validate:all`: audit, types, eslint,
knip, stylelint, html-validate, vitest, coverage, Markdown, build, W3C
and the browser gate.

### 2.2 Findings

| ID   | Topic                   | Verdict and action                       |
| ---- | ----------------------- | ---------------------------------------- |
| F-01 | No protection on `main` | Confirmed; owner action (Section 5)      |
| F-02 | Missing `CHANGELOG.md`  | Not valid at `21c91cb`; closed           |
| F-03 | Inventory spread out    | Confirmed; this folder plus a test       |
| F-04 | Rarity read as chance   | Confirmed; manifest splits the fields    |
| F-05 | Interval is stochastic  | Confirmed; manifest gives min, max, mean |
| F-06 | Telemetry coverage      | Partly; see S-06                         |
| F-07 | No runtime verification | Now run locally; deploys still open      |

- **F-01.** `gh api repos/lemgenda/star-eater-retro/branches/main`
  reports `protected: false`, and the repository has no rulesets. The
  agent rule is policy only; GitHub does not enforce it.
- **F-02.** `CLAUDE.md` named a `CHANGELOG.md` until v0.27.2 (commit
  `c4580ed`) and the README `## Changelog` since then. There is one
  changelog; nothing to fix.
- **F-03.** The manifests in this folder index every registry, and
  `tests/unit/tracking-manifests.test.ts` fails when a collectable kind,
  reward, perk, mastery track, badge, boss, enemy type or achievement is
  missing from them, or when a spawn table number drifts from the data.
- **F-06.** A statistics pipeline exists (`shared/stats-contract.ts`:
  pickups per kind, kills per cause, damage taken, sectors, wins). It has
  no mode dimension and records no spawn, expiry, removal or perk data.
- **F-07.** `validate:all` passed on v0.30.1: 714 tests including the
  Worker suites (against an in-memory D1 fake), W3C and the Playwright
  browser gate.
  GitHub Pages, cPanel and the live Worker were not smoke-tested.

### 2.3 What the Analysis Missed

It reviewed structure, not behaviour, so it found no gameplay defect.
Measured runs show four defects that change what a player gets
(C-01 to C-04 below), and the data has two contradictory sources
(S-01, S-02).

## 3. Architecture Summary

The architecture is healthy and should be kept:

- Content is data (`data/*.json`) validated by zod at load, with
  cross-reference checks in `buildConfig`.
- The simulation is deterministic and headless: seeded `Rng`, fixed
  60 Hz step, ordered `SYSTEMS`, events flushed after the tick.
- Behaviour is added by registration: `PICKUP_EFFECTS`, spawn rules,
  boss attack strategies, mastery sources, perks read through
  `perkBonus`.
- Game and Worker share one contract module per API under `shared/`.
- Campaign fairness is protected: campaign weapon and power stats stay
  at their start values; Endless applies mastery.

The defects found are local rule interactions, not structural problems.

## 4. Findings

Severity: **High** changes what a player receives in normal play;
**Medium** is a balance, consistency or maintainability risk; **Low** is
cosmetic or rare.

### 4.1 Campaign

#### C-01 Combo Purple Star is almost never collectable (High)

- **Rule:** a Purple Star appears on every 10th combo from level 10
  (`collectables.purple`, `checkComboReward`).
- **Cause:** the combo window is 3.0 s, but a level change takes
  3.5 s (clear 2.0 s plus intro 1.5 s), so the combo always breaks
  between levels. Ten combo pickups within one level almost always
  include the 10th Gold Star, and the progression system clears the
  level in the same tick, which removes every collectable.
- **Measured:** 48 combo Purple Stars spawned in three campaigns; 47
  were removed by the level clear (39 at progress 10, 8 at progress 9),
  1 was collected, none expired.
- **Note:** `docs/game-design-spec.md` 7.1 still said combo 5.
- **Status:** fixed in v0.31.0 (`tests/unit/level-clear.test.ts`).
  Measured after: 24 Purple Stars collected per campaign.

#### C-02 Spawn-table Red Rocket is starved by boss drops (High)

- **Rule:** every appearance restarts an item's cooldown, boss drops
  included (`markAppeared` in `spawnCollectable`). Red Rocket has a
  350 s cooldown; a boss drops one every 15 levels.
- **Cause:** 14 normal levels plus a boss take about one cooldown of
  active play (measured 280 s to 450 s). Each boss drop restarts the clock
  just as it would expire, so the table rocket rarely gets a roll.
- **Measured:** 1 Red Rocket from the spawn table in three campaigns.
  The manual promises one about every 7 minutes.
- **Status:** fixed in v0.31.0 (`tests/unit/level-clear.test.ts`).
  Measured after: 2.7 table Red Rockets per campaign.

#### C-03 Boss-drop Red Rocket is collectable for only 3 s (Medium)

- **Rule:** the drop has a 12 s life, but the boss defeat phase lasts
  3.0 s (`levelFlow.bossDefeat`) and `advanceLevel` then clears the
  arena.
- **Measured:** the bot collected 4 of 15 boss rockets. A human aims
  better, but the 12 s life the manual shows is not what applies.
- **Status:** fixed in v0.31.0 (`tests/unit/level-clear.test.ts`). The
  defeat phase ends with the clear sweep, which collects the drop.

#### C-04 A level clear destroys pickups after spending their cooldown (Medium)

- **Rule:** the cooldown restarts when an item spawns; `clearLevel`
  then removes every uncollected item. The player loses the item and
  the wait.
- **Measured (removed by the game, campaign):** Blue Star 11 of 53,
  Bullet 3 of 5, StarBlaster 4 of 8 (it re-rolls next level), Ammo
  Storage 1 of 3. Endless sector clears remove Purple Stars (10 of 56).
- **Status:** fixed in v0.31.0 (`tests/unit/level-clear.test.ts`).
  Measured after: no spawn-table item is lost to a clear.

#### C-05 The campaign Bullet reads Endless data (Low)

`PICKUP_EFFECTS.bullet` adds `endless.collectables.bullet.amount`, so a
campaign rule lives in `data/endless.json`. A change for Endless would
silently change the campaign teaser.
**Status:** fixed in v0.32.0 (amounts in `collectables.kinds` of
`game.json`).

### 4.2 Endless

#### E-01 The first perk comes late (Medium)

Mini-bosses are the only perk source: levels 90, 105, 120 and so on.
**Measured:** one perk in 28 minutes; the first arrives after about
17 minutes of play.
**Status:** fixed in v0.33.0 (a perk choice in the level 76 intro;
`tests/unit/endless-balance.test.ts`).

#### E-02 Perks saturate without a cap or filter (Medium)

- Salvager: the bullet scrap chance reaches 100 % at two picks
  (`0.5 x (1 + 0.5 x 2)`), the energy chance at five.
- Quartermaster: only consumables move, and they stop at rarity 1
  (Welding Set after 2 picks, Bullet 3, Battery Pack 5, Bullet Pack 6).
- `offerPerks` draws from every perk, so a choice can offer only
  perks that no longer help.
**Status:** fixed in v0.33.0 (`maxPicks` per perk).

#### E-03 Ammunition and energy pickups are worth little (Medium)

- The Ammo Fabricator makes 1 bullet per 2 s; a Bullet (+1, cooldown
  133 s) equals 2 s of it, a Bullet Pack (+5, cooldown 350 s) 10 s.
- The reactor makes 2 energy per second; a Battery Pack (+50,
  cooldown 265 s) equals 25 s of it.
- Quartermaster, a perk, makes exactly these items commoner.
- **Measured:** Battery Packs appeared 3 times in 85 minutes, because
  the reactor keeps the cell full and the spawn rule then blocks them.
**Status:** closed in v0.34.0, kept as designed. Packs filling 25 % of
capacity would bring 1.75 times the fabricator income at a 1,000
magazine, against the accepted design limit of 5 %
(`tests/unit/balance.test.ts`); the owner kept the fixed amounts so the
gun milestones stay hours of play.

#### E-04 Difficulty grows without bound, the ship does not (Medium)

- Enemy HP grows 4 % per sector (x5 at sector 101), enemy damage 1 %.
- Mastery stats stop at `best`; shield and hull stop at 500.
- A sector also clears after 90 s of survival (`survivalFallback`), so
  late Endless becomes a timer to outlast rather than a quota to meet.
- This needs an owner decision: it may be the intended endgame.
**Status:** fixed in v0.33.0 (half the HP growth rate after sector 50).

#### E-05 The Endless boss drop ignores its own rule (Low)

`defeatBosses` drops a Welding Set even when the hull is full; the
spawn rule `hullDamaged` exists to prevent exactly that.
**Status:** fixed in v0.33.0 (a Bullet Pack while the hull is whole).

#### E-06 Continues are unlimited (Low, owner decision)

An Endless game over always offers a continue from the last checkpoint
with the run's perks, mastery and upgrades kept. The submitted run
records `continues`, and the board stores it, but boards rank by score
alone (`ORDER BY score DESC` in `services/boards.ts`).
**Status:** closed in v0.34.0, kept as designed. The board already shows
each run's continues (API, scores dialog and manual); the owner kept the
ranking by score.

#### E-07 Mini-bosses do not scale with the sector (Low)

A mini-boss has 30 % of its campaign HP (`miniBossHpScale`) at every
sector, and an Azure Bomb removes 10 % of that (`azureBombBossShare`),
so the mini-boss at level 300 is as tough as the one at level 90, while
regular enemies have grown 4 % per sector. Mastery makes the ship
stronger meanwhile, so checkpoints get easier as the sectors around them
get harder.
**Status:** fixed in v0.32.0 and v0.33.0 (HP and attack cooldowns
follow the enemy curves after level 90; `tests/unit/survival.test.ts`,
`tests/unit/endless-balance.test.ts`).

### 4.3 Shared

#### S-01 The rarity table exists twice (Medium)

Campaign spawn items spell out `cooldown` and `recovery`; Endless items
give a rarity and read both from `endless.rarities`. The campaign values
equal the Endless rarity rows today, but nothing enforces it. SSOT says
one canonical home.
**Status:** fixed in v0.32.0 (`collectables.rarities` in `game.json`).

#### S-02 `enemies.json` `levels` is unused and wrong (Medium)

No code reads the per-enemy `levels` field, and for 12 of 16 types it
contradicts `progression.json` (for example `rammer.silver` says 4 to
6; it is introduced on levels 16 to 18). Anyone reading the data file
gets the wrong introduction level.
**Status:** fixed in v0.32.0. The owner chose to keep the field and use
it: the values now match the tiers, and the tiers take their levels
from it (`tests/unit/config-i18n.test.ts`).

#### S-03 The design spec described the old spawn rules (Medium)

`docs/game-design-spec.md` 7.1 describes progress-based Green, Blue and
Red schedules and a Purple Star at combo 5. The data, the manual and
`src/docs/game-spec.html` use the timed spawn table and combo 10. The
documentation-sync rule names the spec as the home of these rules.
**Status:** fixed in v0.31.0 (7.1 and 7.2 rewritten from the data).

#### S-04 The published spec omits two campaign items (Low)

The spawn table row of `src/docs/game-spec.html` lists Green, Blue and
Red; the campaign table also rolls Bullet and Ammo Storage from level
61. **Status:** fixed in v0.31.0.

#### S-05 A queued spawn is not re-checked when it appears (Low)

A winner waits up to 15 s (campaign) or 11.25 s (Endless) before it
appears, and the eligibility rules are not run again. A Bullet can
appear after the fabricator filled the magazine, and a Welding Set
after the hull was repaired.
**Status:** fixed in v0.32.0 (`stillHelps`;
`tests/unit/survival.test.ts`).

#### S-06 Statistics cannot be split by mode (Medium)

Stats keys (`pickups.<kind>`, `kills.<cause>`, ...) have no mode, so
Campaign and Endless cannot be tracked apart, and nothing records
spawns, expiries, removals or perk picks. The manifests define what to
track; the contract needs the mode before the numbers are useful.
**Status:** fixed in v0.34.0 (`tests/unit/stats.test.ts`,
`server/leaderboard/test/stats.test.ts`).

#### S-07 The Worker's token rate copies a data value (Low)

`TOKEN_GAIN_SECONDS = 190` in `shared/progress-contract.ts` lets the
Worker accept one token per 190 s of play; it equals the rarity 5
cooldown in `endless.json`, where the tokens live. Moving tokens to
another rarity would make the Worker reject honest pickups. It should be
derived from the data, as `shared/score-bounds.ts` does for scores.
**Status:** fixed in v0.32.0 (`TOKEN_GAIN_SECONDS` derived from the
data; `tests/unit/arsenal-endless-config.test.ts`).

## 5. Fix Plan

Each step is one commit with a regression test that fails before the
fix, a `[PATHOLOGY-NEW]` changelog entry and the spec, manual and
string updates the documentation-sync rule asks for. Owner decisions
are marked; the recommended option is listed first.

### Phase 1: Defects (High) - Done in v0.31.0

The owner chose option A for the Purple Star (2026-12-13).

1. **C-01 Purple Star.** The combo timer runs only in the `active` and
   `bossFight` phases, so a chain survives a level change; a reward
   earned on the goal-completing pickup goes to `purpleDue` and is
   placed at the start of the next normal level.
2. **C-02 Red Rocket.** `spawnCollectable` takes `resetsClock: false`
   for a boss's defeat drop (Red Rocket, Welding Set); every other
   appearance still restarts the clock.
3. **C-03 and C-04 Clears.** `sweepCollectables` runs at a level or
   sector clear and at the end of the boss defeat phase: pickups on the
   field are collected, except Gold Stars and Azure Bombs; a Purple Star
   is carried through `purpleDue`. The pickups are collected where they
   lie, with the usual pickup feedback; a fly-to-ship animation is left
   to UX step 2.
4. **S-03, S-04.** The design spec 7.1 and 7.2 and the published spec
   now describe these rules.

Tests: `tests/unit/level-clear.test.ts` (5 of its 6 tests fail before
the fix).

### Phase 2: Data Integrity (Medium) - Done in v0.32.0

The owner answered on 2026-12-13: keep `enemies.json` `levels` and make
the game use it, scale mini-boss HP, and fix the rest as proposed.

1. **S-01.** The rarity table lives in `game.json`
   (`collectables.rarities`); campaign items give only `rarity` and
   `fromLevel`, and `buildSpawnTables` derives both tables from it.
2. **S-02.** `enemies.json` `levels` is corrected and is the only home
   of a tier's levels; `buildConfig` rejects a gap or an overlap.
3. **C-05.** Pickup amounts live in `collectables.kinds.<kind>.amount`
   in `game.json`, one home for both modes.
4. **S-07.** `TOKEN_GAIN_SECONDS` is derived from the token rarity.
5. **S-05.** A queued item is checked again when it is due; a failed
   check counts as a miss.
6. **E-07** (moved from Phase 3). Mini-boss HP grows with the level.

### Phase 3: Endless Balance - Done in v0.33.0 and v0.34.0

The owner accepted the recommendations on 2026-12-13.

1. **E-02.** Done: `maxPicks` per perk in `endless.json` (Salvager 5,
   Quartermaster 6, the others 4); `offerPerks` skips capped perks.
2. **E-03.** Kept as designed (v0.34.0): fixed pack amounts.
3. **E-01.** Done: `perks.atStart` offers a choice in the level 76 intro.
4. **E-04.** Done: `enemyHpGrowthLate` halves HP growth after sector 50.
5. **E-05.** Done: a Welding Set only while the hull is damaged,
   otherwise a Bullet Pack.
6. **E-07.** Done: mini-boss cooldowns follow the enemy cooldown curve.
7. **E-06.** Kept as designed (v0.34.0): continues are on the board,
   ranking stays by score.

### Phase 4: Tracking (Medium) - Done in v0.34.0

1. **S-06.** Done: `<mode>.spawns`, `<mode>.pickups`, `<mode>.expired`
   and `<mode>.removed` per kind and `endless.perks` per perk, with
   Worker rate limits in `shared/stats-contract.ts`; the old keys stay,
   so the change is backward compatible.
2. Keep the manifests and their test current (`README.md` here).

### Owner Actions Outside the Code

1. Enable a ruleset on `main`: pull request required, the CI check
   required, no force pushes, no deletion (F-01).
2. Set the `SITE_URL` Actions variable (still open from v0.29.0).
3. Smoke-test GitHub Pages, the cPanel site and the live Worker.

## 6. UX Improvement Plans

### 6.1 Campaign

| Step | Improvement                                        | Effort |
| ---- | -------------------------------------------------- | ------ |
| 1    | Combo meter shows progress to the next Purple Star | S      |
| 2    | Clear sweep animation: pickups fly to the ship     | M      |
| 3    | Boss reward card: what unlocked, its key, its use  | M      |
| 4    | Edge marker and chime for rare pickups (Red, Blue) | S      |
| 5    | StarBlaster teaser card: 20 shots, bosses immune   | S      |
| 6    | Level map on the title: bosses, reached level      | M      |
| 7    | Lives warning at one life, with the Assist hint    | S      |

Done in v0.35.0: steps 1, 3, 5 and 7 (the reward and StarBlaster
cards are notice cards over the arena). Done in v0.36.0: steps 2 and
4. Done in v0.37.0: step 6; every step is now done.

1. **Combo meter.** The HUD shows the combo from 2; add a small
   `n / 10` progress toward the Purple Star from level 10. It turns the
   hidden rule into a goal (C-01 is fixed in v0.31.0).
2. **Clear sweep animation.** Since v0.31.0 the sweep collects the
   pickups where they lie; drawing them flying to the ship would show
   the player where the reward came from.
3. **Boss reward card.** Radar, Shield, Ion Pulse and Extended Power
   change how the game is played, but today they appear only as a HUD
   state change. A card after the defeat names the power, its key or
   touch button and one line of use.
4. **Rare pickup cue.** A short chime and an arena-edge marker for Red
   Rocket, Blue Star and StarBlaster, with the existing blink.
5. **Teaser card.** When the StarBlaster is collected, one card: 20
   shots, the fire key, bosses are immune in the campaign, the gun grows
   in Endless Mode.
6. **Level map.** Fifteen-level tiers, boss marks and the best level
   reached; it sets the 75-level arc before the first run.
7. **Lives warning.** At one life left, a brief HUD pulse; on a game
   over before level 15, a one-line Assist suggestion.

### 6.2 Endless

| Step | Improvement                                          | Effort |
| ---- | ---------------------------------------------------- | ------ |
| 1    | Perk cards show the stack total and hide maxed perks | S      |
| 2    | Next mini-boss and next perk in the HUD              | S      |
| 3    | Permanent upgrade toast: "Hull 120, kept in hangar"  | S      |
| 4    | Run summary: sectors, upgrades, mastery, badges      | M      |
| 5    | Hangar: effective stat, best, uses to next milestone | M      |
| 6    | Continue dialog: checkpoint level and score it keeps | S      |
| 7    | Sector fallback ring in the arena, not only the HUD  | S      |

Done in v0.35.0: steps 1, 2, 3 and 6. Done in v0.36.0: step 7. Done
in v0.37.0: steps 4 and 5; every step is now done.

1. **Perk cards.** Show "Magnet x2: pickup reach +100 %" (the total
   after this pick) and leave out perks at their cap (E-02).
2. **Next milestone.** "Mini-boss in 4 sectors" makes the perk cadence
   visible (E-01).
3. **Upgrade toast.** Hull Plate, Shield Upgrade, Ammo Storage and
   BatteryBank persist across runs; say so when collected.
4. **Run summary.** On game over: sectors cleared, upgrades collected,
   mastery gained per weapon, badges earned, continues used.
5. **Hangar detail.** For each mastery track: current value, best
   value, and the uses still needed (`upgrades-manifest.md` gives the
   formula).
6. **Continue clarity.** "Continue from sector 90 with 41,200 points;
   perks and upgrades kept."
7. **Fallback ring.** A thin ring around the arena that fills toward
   the 90 s survival fallback, readable without looking at the HUD.
