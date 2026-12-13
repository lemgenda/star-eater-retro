# Item Spawns Manifest

Every item that can appear in the arena, split by mode: how it spawns,
how rare it is, how long it takes to come back and what it gives. Values
are read from `data/game.json`, `data/endless.json` and `data/arsenal.json`
at v0.30.1. `tests/unit/tracking-manifests.test.ts` checks that both spawn
tables below match the data and that every collectable kind is listed.

## 0. Reading the Numbers

Rarity is **not** a drop chance (audit finding F-04). The timed spawn
table (`js/modules/collectables/spawn-table.ts`) works like this:

1. Every `spawnTime` seconds of active play on a normal level is one
   **turn** (campaign 20 s, Endless 15 s). Clocks keep running across
   levels; boss levels, intros and clears do not count.
2. An item takes part in a turn only when it is **eligible**: it has
   reached its first level, its **cooldown** has passed since it last
   appeared, it is not queued or on the field, and its own rules hold
   (`js/modules/collectables/spawn-rules.ts`).
3. Each eligible item rolls its **chance**:
   `min(1, 0.20 + recovery / 100 x misses)`, where `misses` counts its
   failed or capped rolls since it last appeared.
4. Winners are sorted by **rarity**, rarest first; only `maxSpawn` may
   appear (campaign 2, Endless 3). The rest count as misses.
5. Each winner appears at a random moment in the first 75 % of the turn
   (`spread`), at a safe point at least 150 px from the ship.
6. Every appearance restarts the item's cooldown and misses, including
   boss drops and appearances the player never collects.

Table columns: **Cool** is the cooldown in seconds, **Recov** the
recovery in percentage points per miss. The interval columns (audit
finding F-05):

- **Min:** the shortest possible time between two appearances.
- **Max:** the longest, if every rule stays open and no rarer item takes
  the turn's slots; a closed rule (for example a full magazine) delays
  the item without limit.
- **Rolls:** misses until the chance reaches 100 %.
- **Mean:** measured between appearances in three seeded bot runs
  (`project-audit.md`, Section 1). All times are seconds of active play.

## 1. Campaign

### 1.1 Gold Star (Own Spawner)

- **Spawn logic:** first 1.0 s after the intro, then one every
  `max(0.5, 2.5 - 0.05 x level)` s while fewer than 5 are on the field
  and the goal (10) is not reached. Normal levels only.
- **Interval:** 2.45 s at level 1, 2.0 s at 10, 1.5 s at 20, 1.0 s at
  30, 0.5 s from level 40.
- **Life:** 10 s. **Rarity:** common (not in the table).
- **Benefit:** +1 level progress, 2 points, counts toward the combo.
- **Measured:** 1,074 per campaign, 700 collected (the goal), 165 expired.

### 1.2 Spawn Table

Turn 20 s, at most 2 per turn, base chance 0.20, spread 0.75.

| Kind          | Rarity | From | Cool | Recov | Rolls | Min | Max   | Mean |
| ------------- | ------ | ---- | ---- | ----- | ----- | --- | ----- | ---- |
| `greenStar`   | 2      | 4    | 40   | 13.3  | 7     | 40  | 195   | 55   |
| `blueStar`    | 3      | 6    | 75   | 7.5   | 11    | 75  | 315   | 115  |
| `bullet`      | 4      | 61   | 133  | 4     | 20    | 133 | 555   | 237  |
| `ammoStorage` | 6      | 61   | 265  | 2     | 40    | 265 | 1,095 | -    |
| `redRocket`   | 7      | 13   | 350  | 1.7   | 48    | 350 | 1,335 | 409  |

The Green and Blue means include boss-level spawns, which restart the
same clocks. The Red Rocket mean is almost entirely boss drops (audit
finding C-02); Ammo Storage appeared once per campaign.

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

- **Benefit:** +1 StarBlaster bullet (the amount is read from
  `endless.json`, audit finding C-05).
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
  (`checkComboReward`).
- **Life:** 6 s. **Rarity:** earned, not rolled.
- **Benefit:** a shock wave from the pickup at 1,100 px/s that destroys
  every enemy and shot it reaches; +1 point per enemy plus kill points;
  respawns pause for 3 s.
- **Measured:** 16 per campaign, almost all removed by the level clear
  in the same tick (audit finding C-01).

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
- **Boss Red Rocket:** collectable only during the 3 s defeat phase
  (audit finding C-03).

## 2. Endless

Gold Stars, the StarBlaster roll and Red Rockets do not exist in Endless
Mode: sectors clear by kills, the gun is part of the starting kit and
lives are replaced by shield and hull.

### 2.1 Spawn Table

Turn 15 s, at most 3 per turn, base chance 0.20, spread 0.75. Cooldown
and recovery come from the item's rarity (`endless.rarities`).

| Kind            | Rarity | Cool | Recov | Rolls | Min | Max   | Mean |
| --------------- | ------ | ---- | ----- | ----- | --- | ----- | ---- |
| `greenStar`     | 2      | 40   | 13.3  | 7     | 40  | 161   | 83   |
| `blueStar`      | 3      | 75   | 7.5   | 11    | 75  | 251   | 130  |
| `weldingSet`    | 3      | 75   | 7.5   | 11    | 75  | 251   | -    |
| `bullet`        | 4      | 133  | 4     | 20    | 133 | 446   | 203  |
| `saveToken`     | 5      | 190  | 2.8   | 29    | 190 | 641   | -    |
| `loadToken`     | 5      | 190  | 2.8   | 29    | 190 | 641   | -    |
| `ammoStorage`   | 6      | 265  | 2     | 40    | 265 | 881   | 324  |
| `batteryPack`   | 6      | 265  | 2     | 40    | 265 | 881   | 417  |
| `bulletPack`    | 7      | 350  | 1.7   | 48    | 350 | 1,091 | 478  |
| `batteryBank`   | 7      | 350  | 1.7   | 48    | 350 | 1,091 | 400  |
| `hullPlate`     | 7      | 350  | 1.7   | 48    | 350 | 1,091 | 401  |
| `shieldUpgrade` | 8      | 450  | 1.2   | 67    | 450 | 1,466 | 515  |

Welding Sets need a damaged hull and tokens need a signed-in account, so
the invincible, offline bot gives no mean for them. The Quartermaster
perk moves the consumables (`weldingSet`, `bullet`, `batteryPack`,
`bulletPack`) one rarity step commoner per pick, down to rarity 1
(cooldown 17 s, recovery 30).

#### Endless Item Benefits and Rules

| Kind            | Benefit                       | Extra rule              |
| --------------- | ----------------------------- | ----------------------- |
| `greenStar`     | Freeze 3 s, bosses half speed | none                    |
| `blueStar`      | Star Power 10 s, aura burn    | none                    |
| `weldingSet`    | Repairs 30 hull               | hull damaged            |
| `bullet`        | +1 bullet                     | magazine not full       |
| `saveToken`     | +1 save token, up to 5        | signed in, below 5      |
| `loadToken`     | +1 load token, up to 5        | signed in, below 5      |
| `ammoStorage`   | Magazine +20, up to 1,000     | magazine below 1,000    |
| `batteryPack`   | +50 energy                    | cell not full           |
| `bulletPack`    | +5 bullets                    | magazine not full       |
| `batteryBank`   | Energy cell +50, up to 5,000  | cell below 5,000        |
| `hullPlate`     | Hull max +10, up to 500       | hull below 500          |
| `shieldUpgrade` | Shield +10 and +0.4/s regen   | shield or regen not max |

Lives are 10 s for every item here except the Green Star (8 s) and
the tokens (12 s). Endless
has no combo, so no item pays combo points. Upgrade logic and caps are
in `upgrades-manifest.md`.

### 2.2 Purple Star (Streak Reward)

- **Spawn logic:** one is earned for every 25 kills in a row without
  taking damage (`purpleStreak`); it is placed on the next active tick
  when none is on the field. Damage resets the streak.
- **Life:** 6 s. **Benefit:** the same shock wave as in the campaign.
- **Measured:** 18.7 per 30 minutes, mean gap 89 s; 10 of 56 were
  removed by a sector clear (audit finding C-04).

### 2.3 Kill Scrap (Not a Pickup)

Scrap goes straight to the ship; it never appears as a collectable.

| Scrap  | Chance per kill | Amount | Rule              | Salvager     |
| ------ | --------------- | ------ | ----------------- | ------------ |
| Bullet | 0.50            | 1      | magazine not full | x(1 + 0.5 n) |
| Energy | 0.30            | 5      | cell not full     | x(1 + 0.5 n) |

`n` is the number of Salvager picks; both chances stop at 1.

### 2.4 Mini-Boss Levels

Levels 90, 105, 120 and every 15th after; from 106 the boss is random,
from 120 a second boss joins with chance 0.2. The boss-level timers of
Section 1.5 apply (Azure Bombs, Green and Blue Stars), and each defeat
drops a `weldingSet` instead of a Red Rocket, whether or not the hull is
damaged (audit finding E-05).

## 3. Measured Totals

Per run, three seeds, invincible bot. **Removed** means the game took
the item away before it was collected or expired (mostly level clears).

### 3.1 Campaign (Levels 1 to 75)

| Kind          | Spawned | Collected | Expired | Removed |
| ------------- | ------- | --------- | ------- | ------- |
| `goldStar`    | 1,074   | 700       | 165     | 209     |
| `azureBomb`   | 395     | 216       | 174     | 5.7     |
| `greenStar`   | 37.3    | 27.7      | 8.3     | 1.3     |
| `blueStar`    | 17.7    | 9.3       | 4.7     | 3.7     |
| `purpleStar`  | 16.0    | 0.3       | 0       | 15.7    |
| `redRocket`   | 5.3     | 1.3       | 0       | 4.0     |
| `starBlaster` | 2.7     | 1.0       | 0.3     | 1.3     |
| `bullet`      | 1.7     | 0.7       | 0       | 1.0     |
| `ammoStorage` | 1.0     | 0.3       | 0.3     | 0.3     |

### 3.2 Endless (30 Minutes from Level 76)

| Kind            | Spawned | Collected | Expired | Removed |
| --------------- | ------- | --------- | ------- | ------- |
| `greenStar`     | 20.7    | 16.3      | 3.3     | 1.0     |
| `purpleStar`    | 18.7    | 14.7      | 0.7     | 3.3     |
| `blueStar`      | 13.3    | 10.0      | 1.3     | 2.0     |
| `azureBomb`     | 10.0    | 7.7       | 1.3     | 1.0     |
| `bullet`        | 8.0     | 7.7       | 0.3     | 0       |
| `ammoStorage`   | 5.7     | 5.0       | 0.3     | 0.3     |
| `hullPlate`     | 4.7     | 3.3       | 1.0     | 0.3     |
| `batteryBank`   | 4.3     | 3.3       | 0.3     | 0.7     |
| `bulletPack`    | 4.0     | 2.7       | 1.0     | 0.3     |
| `shieldUpgrade` | 4.0     | 3.3       | 0.3     | 0.3     |
| `batteryPack`   | 1.0     | 0.3       | 0       | 0.7     |
| `weldingSet`    | 1.0     | 0.7       | 0       | 0.3     |

Kill scrap per 30 minutes: 134 bullets and 5 energy (the reactor kept the
cell full, so energy scrap was rarely allowed).
