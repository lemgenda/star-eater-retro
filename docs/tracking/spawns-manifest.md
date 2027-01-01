# Item Spawns Manifest

Every item that can appear in the arena, split by mode: how it spawns,
how rare it is, how long it takes to come back and what it gives. Values
are read from `data/game.json`, `data/endless.json` and `data/arsenal.json`
at v0.30.1; v0.32.0 moved the rarity table and the pickup amounts into
`data/game.json`, without changing a value.
`tests/unit/tracking-manifests.test.ts` checks that both spawn tables
below match the data and that every collectable kind is listed.

## 0. Reading the Numbers

Rarity is **not** a drop chance (audit finding F-04). The timed spawn
table (`js/modules/collectables/spawn-table.ts`) works like this:

1. Every `spawnTime` seconds of active play on a normal level is one
   **turn** (campaign 20 s, Survival 15 s). Clocks keep running across
   levels; boss levels, intros and clears do not count.
2. An item takes part in a turn only when it is **eligible**: it has
   reached its first level, its **cooldown** has passed since it last
   appeared, it is not queued or on the field, and its own rules hold
   (`js/modules/collectables/spawn-rules.ts`).
3. Each eligible item rolls its **chance**:
   `min(1, 0.20 + recovery / 100 x misses)`, where `misses` counts its
   failed or capped rolls since it last appeared.
4. Winners are sorted by **rarity**, rarest first; only `maxSpawn` may
   appear (campaign 2, Survival 3). The rest count as misses.
5. Each winner appears at a random moment in the first 75 % of the turn
   (`spread`), at a safe point at least 150 px from the ship. When that
   moment comes, its own rules and "not on the field" are checked again;
   a winner that no longer helps does not appear and counts as a miss
   (v0.32.0, audit finding S-05).
6. Every appearance restarts the item's cooldown and misses, including
   appearances the player never collects; a boss's defeat drop does not
   (v0.31.0).
7. At a level or sector clear and at the end of a boss defeat, pickups
   still on the field are collected for the player (the **clear
   sweep**), except Gold Stars and Azure Bombs; a Purple Star is carried
   to the next normal level instead (v0.31.0).

Table columns: **Cool** is the cooldown in seconds, **Recov** the
recovery in percentage points per miss. The interval columns (audit
finding F-05):

- **Min:** the shortest possible time between two appearances.
- **Max:** the longest, if every rule stays open and no rarer item takes
  the turn's slots; a closed rule (for example a full magazine) delays
  the item without limit.
- **Rolls:** misses until the chance reaches 100 %.
- **Mean:** measured between appearances in three seeded bot runs
  (`README.md`, "How the Numbers Were Measured"). All times are seconds of
  active play.

## 1. Campaign

### 1.1 Gold Star (Own Spawner)

- **Spawn logic:** first 1.0 s after the intro, then one every
  `max(0.5, 2.5 - 0.05 x level)` s while fewer than 5 are on the field
  and the goal (10) is not reached. Normal levels only.
- **Interval:** 2.45 s at level 1, 2.0 s at 10, 1.5 s at 20, 1.0 s at
  30, 0.5 s from level 40.
- **Life:** 10 s. **Rarity:** common (not in the table).
- **Benefit:** +1 level progress, 2 points, counts toward the combo.
- **Measured:** 1,034 per campaign, 700 collected (the goal), 123 expired.

### 1.2 Spawn Table

Turn 20 s, at most 2 per turn, base chance 0.20, spread 0.75. An item
gives its rarity and first level; cooldown and recovery come from the
rarity table `collectables.rarities` in `data/game.json`, shared with
the Survival table (v0.32.0, audit finding S-01).

| Kind          | Rarity | From | Cool | Recov | Rolls | Min | Max   | Mean |
| ------------- | ------ | ---- | ---- | ----- | ----- | --- | ----- | ---- |
| `greenStar`   | 2      | 4    | 40   | 13.3  | 7     | 40  | 195   | 56   |
| `blueStar`    | 3      | 6    | 75   | 7.5   | 11    | 75  | 315   | 120  |
| `bullet`      | 4      | 61   | 133  | 4     | 20    | 133 | 555   | -    |
| `ammoStorage` | 6      | 61   | 265  | 2     | 40    | 265 | 1,095 | -    |
| `redRocket`   | 7      | 13   | 350  | 1.7   | 48    | 350 | 1,335 | 249  |
| `pilotToken`  | 9      | 1    | 554  | 1     | 83    | 554 | 2,235 | -    |

The Green and Blue means include boss-level spawns, which restart the same
clocks. The Red Rocket mean counts boss drops too: 2.7 of the 7.7 Red Rockets
per campaign come from the table (0.3 before v0.31.0, audit finding C-02). From
15 December to 15 January the `santaLife` joins the table with rarity 8 from
level 13 (Section 2.6). Bullet and Ammo Storage appeared once or twice per
campaign, too rarely for a mean.

#### Pilot Change Token (`pilotToken`)

- **Benefit:** pays for one new pilot on the Profile (v0.94.0). No points.
- **Extra rules:** signed in, none held. It is in the tables of every mode
  (`collectables.everyMode` in `data/game.json`), and its clock starts at zero
  instead of ready, so the first comes after at least 554 s of play in a run. In
  Santa Adventure the clock starts again with every visit.
- **Life:** 12 s.

#### Green Star (`greenStar`)

- **Benefit:** freezes every regular enemy and its shots for 3 s and
  cancels their attacks; bosses move and attack at half speed for 3 s.
  1 point, counts toward the combo.
- **Extra rules:** none. **Life:** 8 s.

#### Blue Star (`blueStar`)

- **Benefit:** Star Power for 10 s: enemies touched are destroyed (+5
  bonus each); bosses are knocked back 160 px. 2 points, combo.
- **Extra rules:** none. **Life:** 10 s.

#### Bullet (`bullet`)

- **Benefit:** +1 StarBlaster bullet (`collectables.kinds.bullet.amount`
  in `game.json`, one value for both modes since v0.32.0).
- **Extra rules:** a magazine exists and is not full. **Life:** 10 s.

#### Ammo Storage (`ammoStorage`)

- **Benefit:** magazine capacity +20, up to 1,000; kept in the hangar.
- **Extra rules:** a magazine exists and is below 1,000. **Life:** 10 s.

#### Red Rocket (`redRocket`)

- **Benefit:** +1 life, up to 9. Not part of the combo.
- **Extra rules:** none. **Life:** 12 s.

### 1.3 Purple Star (Combo Reward)

- **Spawn logic:** from level 10, when the combo reaches a multiple of
  10 on a normal level, at most 2 per level, one on the field at a time
  (`checkComboReward`). The combo window pauses outside play, so a chain
  carries over a level change; a Purple Star earned with the pickup
  that reaches the goal is placed at the start of the next normal level
  (`purpleDue`).
- **Life:** 6 s. **Rarity:** earned, not rolled.
- **Benefit:** a shock wave from the pickup at 1,100 px/s that destroys
  every enemy and shot it reaches; +1 point per enemy plus kill points;
  respawns pause for 3 s.
- **Measured:** 24 collected per campaign (0.3 before v0.31.0, audit
  finding C-01). The 11 per campaign under Removed in Section 3.1 were
  carried to the next level and placed again.

### 1.4 StarBlaster (Unlock Roll)

- **Spawn logic:** once per normal level from 61 to 74 until collected,
  one roll at level start with chance `0.10 + 0.90 x (L - 61) / 13`; on
  a win it appears 3 s to 12 s into the level. If it expires or the
  level clears first, the next level rolls again; level 75 never rolls
  (`js/modules/weapons/blaster-unlock.ts`).
- **Life:** 12 s. **Benefit:** the gun with a full magazine (20).

| Level | Chance | Seen by then |
| ----- | ------ | ------------ |
| 61    | 0.10   | 0.10         |
| 63    | 0.24   | 0.43         |
| 65    | 0.38   | 0.75         |
| 67    | 0.52   | 0.93         |
| 69    | 0.65   | 0.99         |
| 74    | 1.00   | 1.00         |

### 1.5 Boss Levels

Gold Stars and the spawn table pause on boss levels; their own timers
run during the fight (`updateBossSpawns`).

| Kind        | Every | Count | Life | Condition                   |
| ----------- | ----- | ----- | ---- | --------------------------- |
| `azureBomb` | 5 s   | 3     | 5 s  | at most 6 on the field      |
| `greenStar` | 25 s  | 1     | 8 s  | none on the field           |
| `blueStar`  | 40 s  | 1     | 8 s  | from boss phase 2, none out |
| `redRocket` | once  | 1     | 12 s | at the boss's defeat        |

- **Azure Bomb benefit:** damages the boss by its `bombDamage` (double
  while it is vulnerable), 1 point, combo. Bombs keep 160 px from the
  boss and 120 px from the ship, avoid live hazards and fade in over
  0.4 s. With `radar` their places show 3 s (5 s) ahead.
- **Boss Red Rocket:** it does not restart the spawn-table cooldown; if
  it is still on the field when the 3 s defeat phase ends, the clear
  sweep collects it (audit finding C-03, fixed in v0.31.0).

## 2. Survival

Gold Stars, the StarBlaster roll and Red Rockets do not exist in Survival
Mode: sectors clear by kills, the gun is part of the starting kit and
lives are replaced by shield and hull.

### 2.1 Spawn Table

Turn 15 s, at most 3 per turn, base chance 0.20, spread 0.75. Cooldown
and recovery come from the item's rarity in the shared rarity table
(`collectables.rarities` in `game.json`); a decimal rarity is
interpolated in log space between two rows, and a rarity above 8
follows `collectables.rarityFit` (spec 20.8, P-10).

The six ship component pickups (v0.43.0, spec 20.3) take the rarity of
their component's **next** level, from `rarity(k) = Rmin + ((k - 1) /
(N - 1)) x (Rmax - Rmin)`. The table below quotes their first level;
**Last** gives the rarity of the final level. Rolls, Min and Max are
for the rarity shown.

| Kind                | Rarity | Cool | Recov | Rolls | Min | Max   | Last |
| ------------------- | ------ | ---- | ----- | ----- | --- | ----- | ---- |
| `greenStar`         | 2      | 40   | 13.3  | 7     | 40  | 161   | -    |
| `weldingSet`        | 2      | 40   | 13.3  | 7     | 40  | 161   | -    |
| `bullet`            | 2      | 40   | 13.3  | 7     | 40  | 161   | -    |
| `blueStar`          | 3      | 75   | 7.5   | 11    | 75  | 251   | -    |
| `ammoStorage`       | 3      | 75   | 7.5   | 11    | 75  | 251   | 12   |
| `starEnergy`        | 4      | 133  | 4     | 20    | 133 | 446   | -    |
| `structuralElement` | 4      | 133  | 4     | 20    | 133 | 446   | 12   |
| `batteryBank`       | 4      | 133  | 4     | 20    | 133 | 446   | 15   |
| `saveToken`         | 5      | 190  | 2.8   | 29    | 190 | 641   | -    |
| `loadToken`         | 5      | 190  | 2.8   | 29    | 190 | 641   | -    |
| `batteryPack`       | 5      | 190  | 2.8   | 29    | 190 | 641   | -    |
| `bulletPack`        | 5      | 190  | 2.8   | 29    | 190 | 641   | -    |
| `shieldGenerator`   | 5      | 190  | 2.8   | 29    | 190 | 641   | 15   |
| `pirateSupport`     | 5      | 190  | 2.8   | 29    | 190 | 641   | -    |
| `armourPlate`       | 6      | 265  | 2     | 40    | 265 | 881   | 15   |
| `engineParts`       | 6      | 265  | 2     | 40    | 265 | 881   | 15   |
| `sentinelSupport`   | 6      | 265  | 2     | 40    | 265 | 881   | -    |
| `berserkerSupport`  | 7      | 350  | 1.7   | 48    | 350 | 1,086 | -    |
| `alienLaser`        | 8      | 450  | 1.2   | 67    | 450 | 1,471 | -    |
| `pilotToken`        | 9      | 554  | 1     | 83    | 554 | 1,811 | -    |

At rarity 12 an item cools for 919 s with 0.59 recovery, at rarity 15
for 1,360 s with 0.40 (P-10). Welding Sets need a damaged hull and
tokens need a signed-in account. The Quartermaster perk moves the
consumables (`weldingSet`, `bullet`, `batteryPack`, `bulletPack`,
`starEnergy`) one rarity step commoner per pick, down to rarity 1
(cooldown 17 s, recovery 30); component pickups never move.

`hullPlate` and `shieldUpgrade` left the Survival table in v0.43.0
(P-15): Structural Elements and Shield Generators replace them.
`alienLaser` joined the table in v0.45.0 (spec 20.5): it is eligible
from Structural Integrity level 5 until it is picked up, once a run.

#### Survival Item Benefits and Rules

| Kind                | Benefit                           | Extra rule         |
| ------------------- | --------------------------------- | ------------------ |
| `greenStar`         | Freeze 3 s, bosses half speed     | none               |
| `blueStar`          | Star Power 10 s, aura burn        | none               |
| `weldingSet`        | Repairs 30 hull                   | hull damaged       |
| `bullet`            | +1 bullet                         | magazine not full  |
| `starEnergy`        | Restores 50 shield                | none               |
| `saveToken`         | +1 save token, up to 5            | signed in, below 5 |
| `loadToken`         | +1 load token, up to 5            | signed in, below 5 |
| `pilotToken`        | +1 Pilot Change Token, up to 1    | signed in, none    |
| `berserkerSupport`  | 2 Berserkers for 20 s of play     | no team, no call   |
| `sentinelSupport`   | 2 Sentinels for 20 s of play      | no team, no call   |
| `pirateSupport`     | 1 Pirate for 40 s of play         | no team, no call   |
| `batteryPack`       | +50 energy                        | beam, room in cell |
| `bulletPack`        | +5 bullets                        | magazine not full  |
| `structuralElement` | Structural Integrity +1, hull +90 | below level 10     |
| `armourPlate`       | Armour Plating +1                 | below level 10     |
| `shieldGenerator`   | Shield Generators +1              | below level 10     |
| `engineParts`       | Thrusters +1, drift -5 %          | below level 10     |
| `ammoStorage`       | Ammo Magazine +1, about +47.5     | below level 20     |
| `batteryBank`       | Energy Cell +1, about +49.5       | below level 100    |
| `alienLaser`        | Unlocks the Nose Beam             | SI 5, not yet held |

The three calls of wingmen (v0.131.0) appear in Survival only, while no team
flies and no other call is on the field. Measured in eight runs of a bot with a
ship of level 3 from level 76: 0.51 calls a minute, a team on the field for 27 %
of the time, and 1.27 levels a minute instead of 1.08.

A component pickup that reaches the field and finds its component at
the maximum is refused: it disappears with no effect and the event
`collectable:refused`. Armour Plating and Shield Generators act in
damage resolution since v0.44.0 (spec 20.4). A Battery Pack needs the
Nose Beam (the Alien Laser) as well as room in the cell; SI is
Structural Integrity. Lives
are 10 s for every item here except the Green Star (8 s) and the
tokens and Alien Laser (12 s). Survival has no combo, so no item pays
combo points. Upgrade logic and caps are in `upgrades-manifest.md`.

### 2.2 Purple Star (Streak Reward)

- **Spawn logic:** one is earned for every 25 kills in a row without
  taking damage (`purpleStreak`); it is placed on the next active tick
  when none is on the field. Damage resets the streak.
- **Life:** 6 s. **Benefit:** the same shock wave as in the campaign.
- **Measured:** 18.7 collected per 30 minutes, mean gap 66 s; a Purple
  Star on the field at a sector clear is carried to the next sector
  (4.7 per run, counted under Removed in Section 3.2).

### 2.3 Kill Scrap (Not a Pickup)

Scrap goes straight to the ship; it never appears as a collectable.

| Scrap  | Chance per kill | Amount | Rule              | Salvager     |
| ------ | --------------- | ------ | ----------------- | ------------ |
| Bullet | 0.50            | 1      | magazine not full | x(1 + 0.5 n) |
| Energy | 0.30            | 5      | cell not full     | x(1 + 0.5 n) |

`n` is the number of Salvager picks; both chances stop at 1.

### 2.4 Supplies Between Waves

During the 15 s pause of "Keep 'em coming" (`missions.recharge` in
`data/endless.json`) a `weldingSet`, `starEnergy`, `bulletPack` and
`batteryPack` appear at the start and every 5 s, each only while it helps.
They do not touch the clocks of the spawn table.

### 2.5 Big Boss Levels

Levels 90, 105, 120 and every 15th after; from 106 the boss is random,
up to two come at once from 120, three from 165, four from 210 and five from
255 (`bossCounts` in `data/progression.json`). The boss-level timers of
Section 1.5 apply (Azure Bombs, Green and Blue Stars), and each defeat
drops a `weldingSet` instead of a Red Rocket while the hull is damaged,
otherwise a `bulletPack` (v0.33.0, audit finding E-05). Mini boss levels (80, 85,
95, 100, ..., v0.124.0) follow the same rules, and one drop comes per level.

### 2.6 Santa Adventure

The event (`docs/events/santa-season-2026.md`) plays Survival with a table of
its own: the Survival table without the six ship components and the Alien
Laser, and with three more items. Rarities of the Present and the nickname
token come from the server, which reads the calendar.

| Kind        | Rarity  | Benefit                             | Extra rule     |
| ----------- | ------- | ----------------------------------- | -------------- |
| `present`   | 1 to 10 | 1 point on the board of the event   | the event runs |
| `redRocket` | 7       | +1 life, up to 9                    | below 9 lives  |
| `santaLife` | 8       | +1 Santa life, up to 9              | below 9 lives  |
| `nickToken` | 7       | pays for one change of the nickname | none held yet  |

The Present and the nickname token stay on the field for 12 s. No enemy, boss,
level or other item gives points.

## 3. Measured Totals

Per run, three seeds, invincible bot, measured on v0.31.0. **Removed**
means the game took the item away before it was collected or expired:
Gold Stars at the level clear, Azure Bombs at a boss defeat, Purple
Stars carried to the next level, and items on the field when the run
stopped.

### 3.1 Campaign (Levels 1 to 75)

| Kind          | Spawned | Collected | Expired | Removed |
| ------------- | ------- | --------- | ------- | ------- |
| `goldStar`    | 1,034   | 700       | 123     | 211     |
| `azureBomb`   | 369     | 214       | 148     | 7.3     |
| `greenStar`   | 34.7    | 25.3      | 9.3     | 0       |
| `blueStar`    | 16.0    | 13.3      | 2.7     | 0       |
| `purpleStar`  | 39.7    | 24.0      | 4.7     | 11.0    |
| `redRocket`   | 7.7     | 7.7       | 0       | 0       |
| `starBlaster` | 1.0     | 1.0       | 0       | 0       |
| `bullet`      | 1.3     | 1.0       | 0.3     | 0       |
| `ammoStorage` | 1.0     | 0.7       | 0.3     | 0       |

### 3.2 Survival (30 Minutes from Level 76)

Re-measured on v0.43.0 with the D-07 telemetry helper
(`tests/helpers/telemetry.ts`, `measureEndless`), seeds 1 to 3, after
the P-20 rarities and the component pickups. **Refused** counts
component pickups touched at the maximum; none reached it in 30 minutes.

| Kind                | Spawned | Collected | Expired | Refused |
| ------------------- | ------- | --------- | ------- | ------- |
| `purpleStar`        | 22.0    | 17.0      | 2.0     | 0       |
| `greenStar`         | 20.7    | 18.0      | 2.7     | 0       |
| `bullet`            | 18.0    | 16.3      | 1.7     | 0       |
| `blueStar`          | 13.7    | 13.0      | 0.7     | 0       |
| `azureBomb`         | 11.0    | 8.7       | 1.0     | 0       |
| `starEnergy`        | 9.7     | 8.0       | 1.7     | 0       |
| `batteryBank`       | 8.0     | 7.0       | 1.0     | 0       |
| `ammoStorage`       | 7.7     | 6.0       | 1.0     | 0       |
| `bulletPack`        | 7.7     | 7.3       | 0.3     | 0       |
| `structuralElement` | 5.0     | 5.0       | 0       | 0       |
| `engineParts`       | 4.3     | 3.7       | 0.7     | 0       |
| `armourPlate`       | 4.0     | 4.0       | 0       | 0       |
| `shieldGenerator`   | 4.0     | 3.3       | 0.7     | 0       |
| `batteryPack`       | 2.0     | 2.0       | 0       | 0       |

Component levels after 30 minutes: Structural Integrity 5, Armour
Plating 4, Shield Generators 3 to 4, Maneuvering Thrusters 3 to 4, Ammo
Magazine 5 to 7, Energy Cell 7. The invincible bot takes no damage, so
it never needs a Welding Set; none appeared. Purple Star and Azure Bomb
counts are listed for completeness; the v0.31.0 table counted the
removed ones separately.

Kill scrap per 30 minutes: 135 bullets and 5 energy (the reactor kept the
cell full, so energy scrap was rarely allowed).

## 4. Ship Component Collectables

Added on 2026-12-13 and built in v0.43.0. Rules: `docs/game-design-spec.md`, Section
20.3. Every kind is in `COLLECTABLE_KINDS`, with art in all three
styles and English and Croatian names.

| Kind                | Raises or restores        | Rarity  | Mode     |
| ------------------- | ------------------------- | ------- | -------- |
| `structuralElement` | `structuralIntegrity` +1  | 4 to 12 | Survival |
| `armourPlate`       | `armourPlating` +1        | 6 to 15 | Survival |
| `shieldGenerator`   | `shieldGenerators` +1     | 5 to 15 | Survival |
| `engineParts`       | `maneuveringThrusters` +1 | 6 to 15 | Survival |
| `starEnergy`        | 50 shield HP (P-09)       | 4       | Survival |
| `alienLaser`        | Beam unlock, once per run | 8       | Survival |

The consumable rarities of P-20 are in force in Survival:
`weldingSet` 2 (was 3), `bullet` 2 (was 4), `bulletPack` 5 (was 7),
`batteryPack` 5 (was 6). `ammoStorage` and `batteryBank` take the rarity
of the next `ammoMagazine` and `energyCell` level in Survival and keep
their fixed steps in the campaign (P-19).
