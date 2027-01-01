# Endless Evolution: Arsenal, Hull and Mastery

Status: **APPROVED DESIGN**, all owner decisions taken on 2026-12-11
(Section 12). Nothing here is implemented yet. Supersedes the player gun
proposal.

Note of 2026-12-24 (v0.67.0): the owner renamed Endless Mode to Survival
Mode, opened it to players who skip the campaign, and keeps the opening perk
for those who finished it. This record keeps the old name.

## 1. Vision

The campaign (levels 1 to 75) stays a "dodge and collect" arcade game. Its
last act (levels 61 to 75) introduces a gun and ammunition as a teaser.
Endless Mode then changes genre: a build, RPG, survival and shooter hybrid.

- **Shooter:** the StarBlaster gun and the Nose Beam laser.
- **Survival:** shield and hull hit points instead of lives; ammunition,
  energy and repairs are scarce and must be collected.
- **RPG:** every weapon and power grows with use (mastery), and the ship's
  upgrades persist between runs: a returning StarHero keeps them.
- **Build:** storage, plating and shield upgrades, plus a run-only perk
  choice (Section 8), shape each run's ship.

Gold Stars are not collected in Endless Mode.

## 2. Analysis of the owner brief

The brief is coherent and the progression arc is strong: Titan gives a
magazine, levels 61 to 74 give the gun, Cosmic Horror gives the energy
facility, Endless gives the laser and the hull model. Four points need a
decision before the numbers can work.

### 2.1 The ammunition economy cannot reach the gun milestones

Expected spawn rates under the current spawn table (base chance 20%,
20 s turns), derived from the owner's rarity table:

| Rarity | Cooldown | Recovery | Mean interval | Per hour |
| ------ | -------- | -------- | ------------- | -------- |
| 1      | 17 s     | 30       | 60 s          | 59.9     |
| 2      | 40 s     | 13.3     | 93 s          | 38.8     |
| 3      | 75 s     | 7.5      | 135 s         | 26.6     |
| 4      | 133 s    | 4        | 202 s         | 17.8     |
| 5      | 190 s    | 2.8      | 264 s         | 13.7     |
| 6      | 265 s    | 2.0      | 343 s         | 10.5     |
| 7      | 350 s    | 1.7      | 429 s         | 8.4      |
| 8      | 450 s    | 1.2      | 533 s         | 6.8      |

Rarities 1 to 4 and 7 are the owner's values; 5, 6 and 8 are derived from
the same rule the owner's values follow (cooldown times recovery is about
540).

Bullets (rarity 4, +1) and Bullet Packs (rarity 7, +5) bring about **60
bullets per hour**. The first gun milestone (10,000 shots) would take about
167 hours of play, the last (25,000) about 417 hours.

**Decision (accepted 2026-12-11):** add an **Ammo Fabricator** to the Titan
storage facility in Endless Mode: it makes 1 bullet every 2 s while the magazine
is not full. Kills also drop scrap (Section 5.4). Income becomes about 2,100
bullets per hour of firing, so the milestones land at roughly 5, 7, 9 and 12
hours. The magazine size then matters as burst capacity, and Bullet pickups stay
valuable as top-ups. In the campaign there is no fabricator: ammunition stays
precious there.

### 2.2 The laser milestones are about 100 times too large

Battery Packs (rarity 6, +50) bring about 525 energy per hour; 7,500,000
energy for Dual Laser would take over 14,000 hours. Even with a reactor
regenerating 2 energy per second (about 7,200 per hour of use) it is over
1,000 hours.

**Decision (accepted 2026-12-11):** keep the owner's ratios and divide them by
100 (5,000 to 75,000 energy), plus a **reactor** regenerating 2 energy per
second. Milestones then land between about 0.7 and 10.5 hours, in step with the
gun.

### 2.3 Upgrade grind lengths

| Upgrade        | Steps | Rarity | Hours of play to max |
| -------------- | ----- | ------ | -------------------- |
| Ammo Storage   | 49    | 6      | 4.7                  |
| BatteryBank    | 99    | 7      | 11.8                 |
| Hull Plate     | 40    | 7      | 4.8                  |
| Shield Upgrade | 40    | 8      | 5.9                  |

These are reasonable for persistent upgrades and need no change, as long
as the upgrades persist between runs (Section 7).

### 2.4 Campaign teaser ammunition

Levels 61 to 74 last about 9 minutes. With Bullets at rarity 4, a player would
find about 3 bullets. **Decision (accepted 2026-12-11):** the StarBlaster pickup
arrives with a full magazine (20 bullets), so the campaign gives about 25
precious shots: enough to learn the gun, not enough to replace dodging.

## 3. Campaign changes (levels 60 to 75)

### 3.1 Rewards

| Boss                     | Level | Reward                                    |
| ------------------------ | ----- | ----------------------------------------- |
| Biohazard Titan          | 60    | Extended Power and Ammo Storage (20)      |
| Cosmic Horror            | 75    | Endless Mode and Energy Storage (50)      |

### 3.2 StarBlaster unlock

The StarBlaster pickup can appear from level 61. Its chance on a level is

$$p(L) = 0.10 + 0.90 \cdot \frac{L - 61}{13}, \quad 61 \le L \le 74$$

rolled once per level at a random moment, until it has been collected. At
level 74 the chance is 100%. If it expires uncollected, the next level
rolls again; the boss level 75 never rolls.
The chance it has not appeared by level 73 is about 0.0005%; it appears on
average around level 64.

### 3.3 New campaign collectables (from level 61)

| Collectable  | Rarity | Effect                                       |
| ------------ | ------ | -------------------------------------------- |
| Bullet       | 4      | +1 bullet; never spawns with a full magazine |
| Ammo Storage | 6      | Magazine +20, up to 1,000                    |

### 3.4 Campaign rules for the gun

- Bosses are immune to the gun in the campaign; Azure Bombs stay their
  damage source. Shots do destroy boss bullets and meteors.
- Campaign stats stay at base values for leaderboard fairness; shots fired
  still count toward the persistent mastery (Section 6).

## 4. Weapons

Both weapons fire along the ship's nose. With the flight model the nose
follows the stick, so the player aims by flying.

### 4.1 StarBlaster

Single shots; each shot hits one enemy. Stats grow with every shot fired
(Section 6).

| Stat          | Base     | Maximum               | Milestone (shots)       |
| ------------- | -------- | --------------------- | ----------------------- |
| Range         | 200 px   | 1,470 px (full arena) | 10,000 UltraLongRange   |
| Fire interval | 1.0 s    | 0.1 s                 | 15,000 FullBurst        |
| Bullet speed  | 400 px/s | 1,600 px/s            | 20,000 SupersonicAmmo   |
| Damage        | 10       | 40                    | 25,000 StarCoreAmmo     |

### 4.2 Nose Beam laser

Available from the start of Endless Mode. Held to fire: the beam lasts up
to its duration, then cools down. When a sweep ends, an overheat roll may
lock the beam for three cooldowns. Stats grow with every energy unit used.

| Stat               | Base     | Best     | Milestone (energy)         |
| ------------------ | -------- | -------- | -------------------------- |
| Range              | 300 px   | 1,470 px | 5,000 LongBeam             |
| Width              | 6 px     | 24 px    | 6,500 WideBeam             |
| Energy use         | 10 /s    | 4 /s     | 9,000 EnergyEfficient      |
| Overheat chance    | 25%      | 3%       | 13,000 HeatSink            |
| Duration           | 2 s      | 6 s      | 19,000 LongSweep           |
| Cooldown           | 8 s      | 2 s      | 28,000 HotThenNot          |
| Damage per second  | 30       | 120      | 40,000 IntenseHeat         |
| Dual Laser         | -        | Unlocked | 75,000 Dual Laser          |

Milestones are the owner's values divided by 100 (Section 2.2). Dual Laser
adds two wing beams at maximum stats alongside the Nose Beam; each beam
draws energy.

Note (2026-12-13, v0.45.0): the code departs from this table on purpose.
The modular ship work (Stage 6, spec 20.5) reorders the tracks,
adds a reach speed track, and sets the beam goals to the pack's values
divided by 100 (3,000 to 27,500), keeping overheat chance and duration
here. Dual Laser comes at beam damage rank 8 instead of 75,000 energy,
and the beam needs the Alien Laser pickup. The Ion Pulse has four
tracks (Section 4.3 is superseded likewise). See
`docs/game-design-spec.md`, Section 20.5.

### 4.3 Ion Pulse and Star Power

Both become damage based and grow with use:

| Power      | Stat             | Base | Maximum | Milestone        |
| ---------- | ---------------- | ---- | ------- | ---------------- |
| Ion Pulse  | Damage per pulse | 20   | 100     | 400 pulses       |
| Ion Pulse  | Radius           | 225  | 400 px  | 250 pulses       |
| Star Power | Contact dps      | 50   | 200     | 1,200 s active   |
| Star Power | Aura radius      | 24   | 60 px   | 800 s active     |

## 5. Endless survival model

### 5.1 Shield and hull

Damage hits the shield first; overflow goes to the hull. The hull does not
regenerate. Hull at 0 is Game Over (checkpoint continues stay as today).
Lives are not used in Endless Mode.

| Pool   | Base | Maximum | Regeneration                       |
| ------ | ---- | ------- | ---------------------------------- |
| Shield | 100  | 500     | 4 /s after 3 s without damage      |
| Hull   | 100  | 500     | None; Welding Sets repair it       |

The Shield power-up (Q) keeps its role: while active it absorbs all damage.

### 5.2 Damage taken

| Source            | Damage at sector 1   |
| ----------------- | -------------------- |
| Enemy contact     | 25 (0.5 s grace)     |
| Enemy bullet      | 10                   |
| Missile, meteor   | 20                   |
| Beam              | 30 per second        |
| Boss attacks      | 20 to 50             |

All values grow by 1% per sector.

### 5.3 Enemies

Enemy HP is the campaign HP times 10 (10, 20, 30), times
$1 + 0.04 \cdot e$ where $e$ is the sector number. Bosses and mini-bosses
take weapon damage; an Azure Bomb deals 10% of the boss's maximum HP.

Note of 2027-01-01 (v1.1.5): 4% since then. At 10%, bombs did 89 to 97% of the
damage and ended a fight in 15 to 24 s, whatever the hull.

### 5.4 Sectors and drops

- A sector (formerly a level) clears when its wave quota is destroyed, or
  after 90 s of survival, whichever comes first.
- Kills drop scrap that flies to the ship: 1 bullet (50% chance) or
  5 energy (30% chance).
- Score: kill points (existing formula), sector clear bonus and a no
  damage bonus. Gold Stars and the star combo are not used.

## 6. Mastery

Every growing stat follows one rule. With $n$ uses and the milestone $N$:

$$s(n) = s_0 + (s_{\max} - s_0) \cdot \min\left(1, \frac{n}{N}\right)^{0.6}$$

The 0.6 exponent front-loads growth, so early sessions feel progress
(10% of the way gives 25% of the gain). Reaching $N$ awards the named
badge. Counters persist with the profile (Section 7).

## 7. Persistence (hangar profile)

| Kept between runs                       | Reset each run                  |
| --------------------------------------- | ------------------------------- |
| Mastery counters and badges             | Bullets, energy, hull, shield   |
| Ammo Storage, BatteryBank capacities    | Run perks (Section 8)           |
| Shield and Hull Plate upgrades          | Score, sector                   |

A returning StarHero starts Endless with full storage, full shield and
hull, and every persisted upgrade.

## 8. Build layer

After each mini-boss, the player picks one of three run perks, for
example:

| Perk          | Effect                                 |
| ------------- | -------------------------------------- |
| Salvager      | Scrap drop chance +50%                 |
| Capacitor     | Reactor regeneration +50%              |
| Plating       | Shield regeneration +25%               |
| Magnet        | Pickup and scrap radius +50%           |
| Quartermaster | Consumables one rarity step commoner   |

## 9. Endless collectables

The spawn table in Endless Mode uses `maxSpawn` 3 and 15 s turns, and an
item is only eligible when it can help: no Bullet with a full magazine, no
Welding Set with a full hull, no upgrade at its maximum.

| Collectable    | Rarity | Effect                                   |
| -------------- | ------ | ---------------------------------------- |
| Green Star     | 2      | Freeze (unchanged)                       |
| Welding Set    | 3      | Repair 30 hull                           |
| Blue Star      | 3      | Star Power (damage based)                |
| Bullet         | 4      | +1 bullet                                |
| Ammo Storage   | 6      | Magazine +20, up to 1,000                |
| Battery Pack   | 6      | +50 energy                               |
| Bullet Pack    | 7      | +5 bullets                               |
| BatteryBank    | 7      | Energy capacity +50, up to 5,000         |
| Hull Plate     | 7      | Hull +10, up to 500                      |
| Shield Upgrade | 8      | Shield +10 and +0.4 /s, up to 500, 20 /s |
| Azure Bomb     | -      | Boss sectors only (unchanged spawning)   |

Red Rocket (extra life) does not appear in Endless Mode. The Purple Star
(shock wave) is awarded for a streak of 25 kills without taking damage
instead of a star combo.

Note, 2026-12-13 (v0.32.0): the code departs from this record on purpose
in three places. The rarity table (Section 2) moved from
`data/endless.json` to `collectables.rarities` in `data/game.json`, and
the pickup amounts to `collectables.kinds` there, so the campaign and
Endless read one table. A queued item that no longer helps when its delay
ends does not appear and counts as a miss. A mini-boss's HP grows by the
enemy rate of Section 5.3 for every level after the first mini-boss
(audit finding E-07 of 2026-12-13).

Note, 2026-12-13 (v0.33.0): the owner accepted Phase 3 of the audit. A
perk choice also opens Endless Mode (Section 8), each perk has a
`maxPicks` cap, enemy HP grows at half its rate after sector 50
(Section 5.3), mini-boss attack cooldowns shorten with the enemy
cooldown curve, and a boss drops a Bullet Pack instead of a Welding Set
while the hull is whole.

## 10. Implementation plan

Each phase is one pull request with tests, English and Croatian docs and a
changelog entry.

| Phase | Content                                                       |
| ----- | ------------------------------------------------------------- |
| 1     | Foundations, no visible change                                |
| 2     | Campaign teaser: magazine, StarBlaster, Bullet, Ammo Storage  |
| 3     | Mastery engine, hangar profile, badges                        |
| 4     | Endless survival: shield, hull, sectors, drops, scoring       |
| 5     | Energy and Nose Beam                                          |
| 6     | Ion Pulse and Star Power mastery                              |
| 7     | Build perks, balance pass, audio, leaderboard                 |

### 10.1 Phase 1: foundations

Implemented in v0.10.0.

- Replace the `switch` in `collectable-effects.ts` with an effect registry,
  and the spawn table's kind list with eligibility predicates, so new
  collectables are added without editing core loops.
- Scale HP and damage by 10 everywhere (enemy HP, Ion Pulse, boss HP and
  bomb damage); behaviour stays identical, proven by the existing tests.
- New data files with zod schemas: `data/arsenal.json` (weapons, mastery
  tracks) and `data/endless.json` (damage model, sectors, drops, perks).

### 10.2 Phase 2: campaign teaser

Implemented in v0.11.0, with these differences from the plan:

- Titan bonus reward `ammoStorage`; the state is `RunState.arsenal`
  (`blaster`, `bullets`, `capacity`, `shotsFired`, unlock roll state)
  rather than a bare magazine, so phase 3 mastery reads `shotsFired`.
- `js/modules/weapons/`: `magazine.ts` (capacity and bullets),
  `blaster-unlock.ts` (the roll), `weapon-stats.ts` (campaign base stats)
  and `star-blaster.ts` (the system and the player shots pool). A shot
  hits one enemy or one enemy projectile; on a boss it stops and emits
  `shot:deflected`. The weapon registry waits for the Nose Beam (phase 5).
- Fire input: keyboard Space, gamepad X or right trigger (A and B are
  already Shield and Ion Pulse), a held touch fire button shown once the
  gun is owned. Saved settings from before gain the default key.
- The pickup appears 3 to 12 s of active play into a level whose roll succeeds
  (`unlock.appearAfter`).
- Firing reuses the `enemy-shoot` sample at a higher rate; a dedicated
  `player-blaster` recording waits for the audio pass (phase 7).
- Bot: fires when an enemy is ahead. Its clear rate on levels 61 to 74 is
  unchanged within noise, but level 74 clears only about 40 percent of
  single runs, so F11 now allows ten seeded attempts instead of three.
- Dev starts at a later level (`?level`) get the rewards of skipped bosses,
  and the gun when starting past level 74.

### 10.3 Phase 3: mastery and profile

Implemented in v0.12.0, with these differences from the plan:

- `js/modules/mastery/`: `mastery-curve.ts` (Section 6 formula),
  `mastery-tracks.ts` (a registry from use counter to tracks) and
  `mastery-tracker.ts`. Uses are recorded where they happen
  (`recordUse(world, 'blasterShots', 1)` per shot) rather than by an event
  listener, because events flush after the tick and stats must see the
  count at once. Only the StarBlaster counter exists so far; the Nose Beam
  (phase 5), Ion Pulse and Star Power (phase 6) each add one registry
  entry.
- `js/modules/profile/hangar-profile.ts`: versioned, zod-validated, behind
  the storage port, with a migration table. It also stores the largest
  magazine, which Endless Mode restores full (Section 7).
- Badges: an announcer line, a ring and label over the ship, and the
  `combo-up` sound. Hangar screen on the start screen, one table per
  weapon. Practice runs never feed the profile.

### 10.4 Phase 4: Endless survival

Implemented in v0.13.0, with these differences from the plan:

- `js/modules/combat/health-pool.ts`: shield, hull, regeneration and
  upgrades. Overflow is not needed: pickups that cannot help never roll.
- `js/modules/endless/`: `endless-damage.ts` (damage table, growth from
  sector 1, contact grace), `sector-flow.ts` (quota of 2 kills per enemy
  in the wave, or 90 s), `endless-kills.ts` (quota, streak, scrap) and
  `survival.ts` (fitting the hull, shield regeneration, sector clock and
  the Ammo Fabricator).
- `js/modules/config/spawn-tables.ts` derives the campaign and Endless
  tables; the spawn table, rules and clocks work on either. Green and Blue
  Stars got Endless rarities 2 and 3.
- Boss hits use the boss damage values from Section 5.2: 20 for any boss
  projectile, 50 for boss contact; beams and hazards burn 30/s.
- Bosses drop a Welding Set in Endless instead of a Red Rocket.
- The new Endless board is a `ruleset` column (migration `0002`); Endless
  boards list only ruleset 2. The score ceiling keeps its Gold Star terms
  as headroom and raises the Endless kill rate band to 400 points per
  second for weapon kills.
- The hangar profile is version 2 and stores ship upgrades.

### 10.5 Phase 5: energy and Nose Beam

Implemented in v0.14.0, with these differences from the plan:

- `js/modules/weapons/energy-cell.ts`: the cell, Battery Pack, BatteryBank,
  kill scrap and the reactor. The reactor charges only between sweeps, so
  an empty cell really ends a sweep.
- `js/modules/weapons/nose-beam.ts`: the `noseBeam` system (ready, firing,
  cooldown, locked). Damage scales with the share of the energy the beam
  got; it hits enemies and bosses but not projectiles.
- Mastery counter `beamEnergy`; Dual Laser is a stat-free milestone in the
  track registry. The Hangar shows the beam with "-" for the campaign.
- Hangar profile version 3 stores the largest energy cell.
- Input action `beam` (default F, gamepad Y or left trigger, touch beam
  button). Laser sounds reuse existing samples; the hold-to-fire toggle
  for accessibility (Section 11) remains for phase 7.

### 10.6 Phase 6 and 7

Phase 6 (Ion Pulse and Star Power growth) is implemented in v0.15.0, with
these differences from the plan:

- `js/modules/powerups/power-stats.ts` and `star-power-aura.ts`; counters
  `ionPulses` and `starPowerSeconds` count in every mode, values grow in
  Endless Mode only.
- The Endless Ion Pulse never drops below the campaign value it replaces,
  so a StarHero with Extended Power keeps 300 px from the start.
- Endless Star Power burns by aura and no longer ends on a boss; the
  campaign keeps the instant kill and the boss hit.

Phase 7 is implemented in v0.16.0:

- `js/modules/endless/perks.ts`: after each mini-boss the session enters a
  `choosing` state and `dlg-perk` offers three seeded perks. Perks stack
  per pick, last through continues and are not saved. Quartermaster acts
  on collectables marked `consumable` in `data/endless.json`.
- `tests/unit/balance.test.ts`: a headless economy model derives milestone
  hours (fabricator, reactor), pickup income, upgrade grind lengths
  (within 25% of Section 2.3) and hits to death per sector from the data.
- Section 11 hold-to-fire toggle: setting `holdToggle` and
  `js/modules/input/hold-toggle.ts`.
- Audio and the leaderboard need no change: perk choices reuse existing
  sounds and the Endless board shipped in phase 4. A play-test of the
  numbers remains with the owner.

## 11. Accessibility

- Hold-to-fire inputs get a toggle mode in settings (press to start and
  stop), for players who cannot hold a button.
- Muzzle sparks and beams never flash the screen; warnings stay at 2 per
  second or slower.
- Shield and hull bars show numbers as well as colour.

## 12. Owner decisions

All accepted on 2026-12-11.

1. Ammo Fabricator in Endless Mode (Section 2.1).
2. Laser milestones divided by 100, plus a reactor (Section 2.2).
3. The StarBlaster pickup arrives with a full magazine of 20 (Section 2.4).
4. Bosses are immune to the gun in the campaign; shots destroy their
   projectiles (Section 3.4).
5. Upgrades, mastery and badges persist between runs; bullets, energy,
   hull and shield start full each run (Section 7).
6. Sector goal: a wave quota, with a 90 s survival fallback (Section 5.4).
   Note of 2026-12-24: v0.62.0 replaces it with five missions, by decision of
   the owner (`docs/game-design-spec.md`, Section 13.2).
7. Dual Laser adds two wing beams to the Nose Beam (Section 4.2).
8. Build: one of three run perks after each mini-boss (Section 8).
9. A new Endless leaderboard, since old scores are not comparable
   (Section 10.4).
10. Names: LongBeam and HeatSink.
11. Purple Star in Endless Mode: awarded for a streak of 25 kills without
    taking damage (Section 9).
