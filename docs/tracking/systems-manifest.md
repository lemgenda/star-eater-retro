# Systems Manifest

Everything else worth tracking besides upgrades and item spawns: level
plans, enemies, bosses, scoring, survival, progression state, saves,
boards, achievements, statistics and the measures to watch when
balancing. Values are from `data/*.json` and `shared/` at v0.30.1.
`tests/unit/tracking-manifests.test.ts` checks that every enemy type,
boss and achievement id is listed here.

## 1. Campaign

### 1.1 Level Plan

`data/progression.json`, `js/modules/progression/level-planner.ts`. A
tier introduces one type, on the levels that type's `levels` give in
`data/enemies.json` (the one home for them since v0.32.0, audit finding
S-02); at least 70 % of a level's population is the
new type, the rest cycles through the four types introduced before it.
Attack tokens limit how many enemies may attack at once.

| New type             | Levels | Counts   | Tok | HP  | Spd | Pts | Attack    |
| -------------------- | ------ | -------- | --- | --- | --- | --- | --------- |
| `rammer.teal`        | 1-3    | 3,6,10   | 2   | 10  | 90  | 10  | ram 5.0   |
| `shooter.teal`       | 4-6    | 3,6,10   | 2   | 10  | 90  | 25  | burst 4.5 |
| `beamShooter.teal`   | 8-10   | 3,6,10   | 2   | 10  | 70  | 40  | beam 4.2  |
| `destroyer.teal`     | 12-14  | 3,6,10   | 3   | 20  | 50  | 60  | dual 3.6  |
| `rammer.silver`      | 16-18  | 3,6,10   | 2   | 20  | 80  | 12  | ram 6.0   |
| `shooter.silver`     | 19-21  | 3,6,10   | 3   | 20  | 75  | 28  | burst 4.5 |
| `beamShooter.silver` | 23-25  | 3,6,10   | 3   | 20  | 60  | 45  | beam 5.0  |
| `destroyer.silver`   | 27-29  | 3,6,10   | 3   | 30  | 40  | 65  | dual 4.5  |
| `rammer.blue`        | 31-33  | 3,6,10   | 3   | 10  | 120 | 15  | ram 3.5   |
| `shooter.blue`       | 34-36  | 3,6,10   | 3   | 10  | 110 | 32  | burst 2.6 |
| `beamShooter.blue`   | 38-40  | 3,6,10   | 3   | 10  | 90  | 50  | beam 3.0  |
| `destroyer.blue`     | 42-44  | 3,6,10   | 4   | 20  | 65  | 70  | dual 2.6  |
| `rammer.pink`        | 46-48  | 3,6,10   | 3   | 10  | 140 | 18  | ram 2.0   |
| `shooter.pink`       | 49-51  | 3,6,10   | 4   | 10  | 130 | 35  | burst 1.8 |
| `beamShooter.pink`   | 53-55  | 3,5,7    | 3   | 10  | 110 | 55  | beam 2.2  |
| `destroyer.pink`     | 57-59  | 3,6,8    | 3   | 20  | 90  | 75  | dual 1.8  |

**Tok** is the attack tokens, **Spd** the speed in px/s, **Pts** the kill
points; the attack column is the attack kind and its cooldown in
seconds.

- **Levels 7, 11, 22, 26, 37, 41, 52, 56, 66 and 71** are mini bosses
  (`data/mini-bosses.json`, v0.123.0): one, then a pair of the boss that
  ends the act, each with one skill. What they give is in
  `docs/game-design-spec.md`, Section 11.6.
- **Levels 61 to 74 (mixed band):** 6 to 16 enemies drawn from types
  with index 5 to 16; the weight moves from the early types toward the
  late ones across the band (`mixedWeight`), 4 tokens.
- **Boss levels:** 15, 30, 45, 60, 75.
- **Goal:** 10 Gold Stars per normal level.

### 1.2 Bosses

`data/bosses.json`. Phases change at 66 % and 33 % HP; each phase scales
the attack cooldown and telegraph down. At 5 % HP or less (`critical`) a
boss announces its last stand once, which plays a cut scene. After `enrage`
seconds a boss attacks faster (`enrageScale` 0.7).

| Boss              | Level | HP    | Bomb | Score  | Enrage | Reward        |
| ----------------- | ----- | ----- | ---- | ------ | ------ | ------------- |
| `meteorCommander` | 15    | 200   | 10   | 500    | 180 s  | radar         |
| `skullReaper`     | 30    | 500   | 10   | 1,000  | 180 s  | shield        |
| `theMachine`      | 45    | 1,000 | 20   | 2,000  | 180 s  | ionPulse      |
| `biohazardTitan`  | 60    | 2,000 | 30   | 3,500  | 180 s  | extendedPower |
| `cosmicHorror`    | 75    | 5,000 | 50   | 10,000 | 300 s  | endless       |

The Biohazard Titan also grants `ammoStorage`, the Cosmic Horror
`energyStorage`. **Bomb** is the damage of one Azure Bomb; bombs
needed = HP / Bomb (20, 50, 50, 67, 100). Ion Pulse and Star Power hits
count 3 bombs, an eye 2; damage doubles while the boss is vulnerable.

Attacks per phase (`phases[].attacks`) and vulnerability windows:

- `meteorCommander`: `meteorSpread`, `orbitalStrike`; `bigMeteor` from
  phase 2. Vulnerable 4 s after `orbitalStrike`.
- `skullReaper`: `skullBarrage`, `reaperSweep`; `deathSpiral` from phase
  2. Vulnerable 3 s after `reaperSweep`.
- `theMachine`: `rotatingLasers`, `missileBarrage`; `laserGrid` from
  phase 2. Vulnerable 4 s after `rotatingLasers`.
- `biohazardTitan`: `summon`, `toxicClouds`, `acidRain` in every phase.
  Vulnerable during `acidRain`.
- `cosmicHorror`: `tentacleWhip`, `cosmicRay`, `voidBlast`; phase 2 adds
  `meteorSpread`, `blackHole`, `summon`; phase 3 adds `skullBarrage`,
  `realityWarp`. Never vulnerable.

### 1.3 Scoring and Combo

`data/game.json` `scoring` and `combo`.

| Source                    | Points                                  |
| ------------------------- | --------------------------------------- |
| Enemy kill                | the type's points                       |
| Gold, Green, Blue Star    | 2, 1, 2                                 |
| Azure Bomb                | 1                                       |
| Purple Star               | 1 per enemy destroyed, plus kill points |
| Star Power kill           | +5                                      |
| Combo pickup from combo 5 | combo x 2                               |
| Level clear               | 10 x level, +5 x level with no hit      |
| Boss defeat               | boss score, +50 % with no hit           |

The combo counts Gold, Green, Blue and Purple Stars and Azure Bombs
picked within 3 s of each other; a hit or a 3 s gap resets it. The
window runs only in play and boss fights, so a chain survives a level
change (v0.31.0).

### 1.4 Lives and Flow

- Lives: start 3 (Assist 5), maximum 9, 2 s invulnerable after a hit.
- Phase timers: intro 1.5 s, clear 2.0 s, boss intro 2.5 s, boss
  defeat 3.0 s, respawn delay 4.0 s.
- Assist runs at 0.8 simulation speed with +2 lives and ranks on the
  assist boards.
- A campaign game over is final; a campaign run continues only by
  loading a save.

### 1.5 Fairness Invariants

F1 to F11 (`docs/game-design-spec.md`, Section 15) are tests in
`tests/integration/simulation.test.ts`; F11 says the scripted bot clears
every level 1 to 74 and the planning bot beats level 75.

### 1.6 Measures to Track (Campaign)

| Measure                         | Why                              | Now |
| ------------------------------- | -------------------------------- | --- |
| Active seconds per level        | Pacing (measured 18 s to 24 s)   | No  |
| Lives lost per level and boss   | Difficulty spikes                | No  |
| Lives on entering each boss     | Boss readiness                   | No  |
| Purple Stars spawned, collected | C-01                             | Yes |
| Pickups removed by a clear      | C-04                             | Yes |
| StarBlaster unlock level        | Teaser timing (expected near 64) | No  |
| Boss time to kill, bombs missed | Boss tuning, F9                  | No  |
| Assist share of runs            | Accessibility uptake             | No  |
| Pickups per kind                | Item economy                     | Yes |
| Kills per cause                 | Power usefulness                 | Yes |

**Now** says whether `shared/stats-contract.ts` records it today. Since
v0.34.0 collectable spawns, pickups, expiries and removals are recorded
per mode (audit finding S-06).

## 2. Survival

### 2.1 Sector Scaling

`data/progression.json` `endless`, `js/modules/progression/level-planner.ts`
(`endlessScaling`). `n` is the sector: 1 on level 76.

| Quantity        | Formula                | Limit             |
| --------------- | ---------------------- | ----------------- |
| Enemies         | 8 + floor((n - 1) / 4) | 16 (sector 33)    |
| Enemy speed     | x(1 + 0.008 n)         | x1.4 (sector 50)  |
| Attack cooldown | x(1 - 0.007 n)         | x0.65 (sector 50) |
| Enemy HP        | x(1 + 0.04 n)          | half rate from 50 |
| Damage taken    | x(1 + 0.01 (n - 1))    | none              |
| Kill points     | x(1 + 0.02 n)          | none              |
| Attack tokens   | 5, from level 100: 6   | 6                 |

Types are drawn from all 16 with weight equal to their index, so the
late types dominate.

### 2.2 Sector Clear

- The mission of the level (spec 13.2, `missions` in `data/endless.json`):
  kills, kills of one type, seconds survived, waves or every boss.
- The goals grow with the level without an upper limit. Until v0.61.0 it was
  a quota of 2 kills per enemy, or 90 s of survival.
- No Gold Stars and no combo.
- A cleared level moves the form of the player (`recordLevel`, spec 13.3,
  `pilot` in `data/difficulty.json`). The levels of
  spec 13.4 read it (`active`, on since v0.109.0).
- `nextDifficulty` of the world holds what an admin published during the run;
  `planFor` takes it for the next level.

### 2.3 Damage Taken

`data/endless.json` `damage`. Since v0.44.0 every source goes through
`resolveDamage` (spec 20.4): the shield absorbs only while the Shield
power-up is active, the Shield Generators absorb `DA` and repair the
hull by their level when the shield takes a hit whole, and Armour
Plating reduces hull damage once, with at least 1 per hit. Beams and
hazards apply these per second.

| Source       | Base     | Notes                        |
| ------------ | -------- | ---------------------------- |
| Contact      | 25       | 0.5 s grace between contacts |
| Bullet       | 10       | burst shots                  |
| Heavy shot   | 20       | other enemy projectiles      |
| Beam         | 30 per s | per tick while touching      |
| Boss shot    | 20       |                              |
| Boss contact | 50       |                              |

### 2.4 Big Bosses and Checkpoints

- Big boss levels: 90, then every 15 (105, 120, ...). Up to 105 the
  bosses come in campaign order; from 106 at random; from 120 a second
  boss joins with chance 0.2.
- Big boss HP: 30 % of the campaign boss at level 90; after it, HP
  grows by the regular enemy HP multiplier and attack cooldowns (divided
  by 1.5 at level 90) shrink by the regular cooldown multiplier, both
  relative to level 90; HP is rounded up to whole bombs. An Azure Bomb
  removes 10 % of max HP, so a bomb kill still takes 10 bombs (v0.32.0
  and v0.33.0, audit finding E-07).
- A beaten big boss sets a checkpoint and offers a perk. A game over
  can continue from the last checkpoint without limit (audit finding
  E-06): score returns to the checkpoint score, the best score is kept,
  perks, mastery and upgrades are kept, shield and hull are refitted.

- **Mini bosses** (`survival` in `data/mini-bosses.json`, v0.124.0) come every
  fifth level without a big boss: 80, 85, 95, 100, ... One at first, up to two
  from 95, three from 140, four from 185, five from 230, chosen by threat and
  score. No checkpoint, no perk; the next level starts with a reward.
- **Wingmen** (`data/wingmen.json`, v0.131.0) come with three collectables: two
  Berserkers or two Sentinels for 20 s, or one Pirate for 40 s. Their kills count
  for the mission, not for the score, the upgrades or the statistics.
- **LemNet** (`data/lemnet.json`, v0.132.0) is a mode of its own on the ship of
  Survival: rounds against a fleet that the Admiral buys. It has no missions,
  waves, perks or checkpoints, and saves nothing while only admins test it. The
  trained Admiral commands it since v1.2.0 (`js/modules/ai/trained-admiral.ts`),
  the fixed rules when its file does not arrive.

### 2.5 Hangar Profile

`js/modules/profile/hangar-profile.ts`, local storage key `hangar`.

| Field              | Holds                                      |
| ------------------ | ------------------------------------------ |
| `counters`         | the four mastery counters                  |
| `badges`           | earned mastery badges                      |
| `magazineCapacity` | largest magazine reached                   |
| `energyCapacity`   | largest energy cell reached                |
| `ship`             | best shield max, shield regen and hull max |

Every field is a running maximum; practice runs never write it.

### 2.6 Measures to Track (Survival)

| Measure                          | Why                          | Now  |
| -------------------------------- | ---------------------------- | ---- |
| Seconds per sector               | Pacing (measured about 68 s) | No   |
| Sectors cleared per mission      | E-04 endgame shape           | No   |
| Damage taken per sector          | Difficulty curve             | Part |
| Perks offered and picked         | E-01, E-02                   | Part |
| Upgrades collected per hour      | Grind length                 | No   |
| Mastery uses per hour per track  | Milestone pacing             | Part |
| Continues per run                | E-06                         | Yes  |
| Sector reached at game over      | Retention, board spread      | Yes  |
| Flawless sectors                 | `untouchable` achievement    | Yes  |

## 3. Shared

### 3.1 Achievements

`data/achievements.json`; `stat` conditions read the statistics keys.

| Id                    | Condition                            | Hidden |
| --------------------- | ------------------------------------ | ------ |
| `firstBlood`          | 1 kill                               | no     |
| `bossMeteorCommander` | beat Meteor Commander                | no     |
| `bossSkullReaper`     | beat Skull Reaper                    | no     |
| `bossTheMachine`      | beat The Machine                     | no     |
| `bossBiohazardTitan`  | beat Biohazard Titan                 | no     |
| `bossCosmicHorror`    | beat Cosmic Horror                   | no     |
| `starHero`            | win the campaign                     | no     |
| `sharpshooter`        | 90 % StarBlaster hits over 500 shots | no     |
| `beamMaster`          | 75,000 Nose Beam energy              | no     |
| `marathon`            | a 2-hour session                     | no     |
| `regular`             | 7-day play streak                    | no     |
| `veteran`             | 30-day play streak                   | no     |
| `untouchable`         | one flawless Survival sector         | yes    |
| `hoarder`             | hold 5 save and 5 load tokens        | yes    |
| `testPilot`           | be a beta tester                     | yes    |

### 3.2 Statistics Keys

`shared/stats-contract.ts`: `kills.total`, `kills.<cause>` for the six
kill causes, `shots.starBlaster`, `hits.starBlaster`, `energy.noseBeam`,
`skills.ionPulse`, `skills.starPowerSeconds`, `damage.taken`, `deaths`,
`levels.cleared`, `sectors.cleared`, `sectors.flawless`,
`wins.campaign`, `pickups.<kind>`, `bosses.<id>` and `time.active`.
Per mode (`campaign` or `endless`): `<mode>.spawns.<kind>`,
`<mode>.pickups.<kind>`, `<mode>.expired.<kind>` and
`<mode>.removed.<kind>` (taken off the field uncollected by a clear or a
boss defeat), plus `endless.perks.<perk>` per pick. Survival of beta
testers adds `testShip.<level>.<count>` (`shared/test-ships.ts`). Each has a
per-second rate limit checked by the Worker; a report holds at most 160
keys.

### 3.3 Boards, Saves and Tokens

- **Boards** (`shared/leaderboard-contract.ts`): `campaign`, `endless`,
  their weekly boards and their assist boards; ranked by score only.
  Survival boards list only scores of the current Survival ruleset (2).
- **Save slots** (`shared/progress-contract.ts`): `auto-campaign`,
  `auto-endless` and manual slots; the game autosaves at the start of
  the level after a boss.
- **Tokens:** up to 5 save and 5 load tokens per account
  (`TOKEN_MAX`), collected in Survival Mode, spent on manual saves and
  loads; one Pilot Change Token, collected in every mode, spent on a new
  pilot; one Nickname Token (`NICK_TOKEN_MAX`). The page Footlocker of
  the Profile shows all four.

### 3.4 Local Storage Keys

`js/modules/persistence/storage-keys.ts`: `highScores`, `settings`,
`meta`, `pendingRuns`, `hangar`, `cloudSync`, `shipLook` and
`endlessRun` (since v0.42.0). A new key
is added there and to `legal.html` and `legal-hr.html`.

## 4. Modular Ship and Styles

Decided on 2026-12-13 and built in v0.39.1 to v0.52.0.
Rules: `docs/game-design-spec.md`, Section 20.

### 4.1 Damage Resolution (Built, Survival)

Built in v0.44.0; see Section 2.3. One function for every source.
Order: Shield Generator absorption `DA` (a hit below `DA` bypasses the
shield, A-01), then the shield HP, then Armour Plating once, with at
least 1 hull damage per hit. A hit the shield takes whole repairs the
hull by the Shield Generator level. The shield absorbs only while the
Shield power-up is active and regenerates during its cooldown (O-01).

### 4.2 One Survival Run (Built)

| State           | Holds                                          |
| --------------- | ---------------------------------------------- |
| Run components  | levels of every component in Section 20.3      |
| Run mastery     | the weapon and component counters (D-03)       |
| Run unlocks     | `alienLaser` and the boss rewards              |
| Run perks       | as today                                       |

The run lives in the `auto-endless` save slot. A new run is a confirmed
action. Since v0.120.0 components, mastery and the Alien Laser last for good
in the hangar profile (Section 2.5) and only the rest ends with the run.

Built in v0.42.0: `js/modules/endless/endless-run.ts` owns the run. Each
Survival level start stores the run snapshot under the local key
`endlessRun`; "Resume Survival run" restores it, and the confirmed "New
Survival run" (`#dlg-new-run`) drops it. Built in v0.43.0: run
components (`js/modules/endless/components.ts`), kept in the snapshot
from format 2 on; a format 1 snapshot migrates its capacities to
levels. Built in v0.45.0: the `alienLaser` unlock
(`run.arsenal.alienLaser`, kept in the snapshot; a run saved before it
keeps the beam it could fire) and the three new counters
`shieldSeconds`, `shieldRegenerated` and `thrustSeconds`.

### 4.3 Presentation Styles (Built)

Style ids `retro`, `modern`, `futuristic` (`shared/visual-styles.ts`).
Rights `styleModern` (Pilot and up) and `styleFuturistic` (Ace
and up). The choice is a device setting and, when signed in, a profile
field, checked against the tier on every load.

Built in v0.51.0: animation, atmosphere and audio (Stage 12). Seven new
synth sounds (`player-blaster`, `player-beam`, `beam-locked`,
`shield-down`, `scrap-pickup`, `mastery-badge`, `collectable-refused`)
so each sound in `audio-director.ts` keeps one meaning; `EFFECT_CAPS`
in `js/modules/render/effects.ts`; `FrozenThrottle`
(`js/modules/render/frozen-throttle.ts`) paces redraws while the arena
is frozen. Spec Section 17 is the feedback map.

Built in v0.50.0: the Futuristic 3D style. Art direction and budget in
`docs/assets/futuristic-art-direction.md`; the page theme
(`css/components/style-futuristic.css`): Exo 2, near-square panels with
a cyan edge glow, and a dimmed starfield (to 44 % since v0.75.0). The
mount table is refitted to the hull design every style draws
(`js/modules/render/ship-mounts.ts`). The browser gate checks every
dialog in Futuristic too. Briefs F-1 to F-6 for the art a 3D package
must make.

Built in v0.49.0: the Modern 2D style. Its own sprites for the 32
objects that were generic icons (`assets/images/styles/modern/`), the
Exo 2 UI font through `--font-ui` (`css/components/style-modern.css`),
rounded panels with a soft shadow, and a root size a quarter larger.
The asset registry now lets every style, Modern included, override
today's art per asset. The browser gate checks every dialog in Modern
too.

Built in v0.48.0: the Retro 8-bit style. The arena is drawn on one
pixel grid of 2 arena units (`pixelGridOf`, `shared/visual-styles.ts`)
in a 640 x 360 buffer scaled up without smoothing; its animation clock
steps at 12 frames a second; the Retro sprites are made at their drawn
size on that grid; dialogs and buttons get square corners and hard pixel
shadows (`body[data-style="retro"]`); sound effects play the synth's chip
patches (`CHIP_SOUND_STYLES`). The browser gate checks Retro dialogs and
saves their screenshots.

Built in v0.47.0: the rights and the choice. `STYLE_RIGHTS` and
`permittedStyle` (`shared/accounts-contract.ts`), the device setting
`visualStyle`, the profile field (`profiles.visual_style`), the
Settings radio group (`ui/style-picker.ts`) and the checks on every load
(`app/style-presenter.ts`). Each style's own art follows in Stages 9 to
11.

Built in v0.46.0: the player ship's layer model
(`js/modules/render/ship-layers.ts`), mount tables per style
(`ship-mounts.ts`) and placeholder modules (`ship-module-painter.ts`),
documented in `docs/architecture/modular-ship.md`.
