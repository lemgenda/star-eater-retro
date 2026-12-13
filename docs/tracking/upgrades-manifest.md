# Player Upgrades Manifest

Every way the player's ship gets stronger, split by mode. Values are read
from `data/*.json` at v0.30.1; the data files stay the source of truth.
`tests/unit/tracking-manifests.test.ts` fails when an id in the code is
missing here.

Categories:

- **Unlock:** a boss reward, held for the rest of the run.
- **Pickup:** a collectable with a lasting effect.
- **Mastery:** a stat that grows with use (Endless only; counted in both
  modes).
- **Ship:** shield and hull capacity (Endless only).
- **Capacity:** magazine and energy cell size.
- **Perk:** a run bonus chosen after an Endless mini-boss.

Persistence: **run** lasts for the run; **hangar** is merged into the
hangar profile (`js/modules/profile/hangar-profile.ts`, `recordRun`) at
every level clear, boss defeat, badge, game over and victory, and never
goes down. Practice runs (warp, invincible, Killer Ram, dev start level)
never reach the hangar.

Since v0.41.0 an Endless run keeps its own **hangar** values: the
player's one Endless run (`js/modules/endless/endless-run.ts`) holds its
capacities, ship upgrades and mastery, and only its badges reach the
hangar profile. Campaign runs still write the profile. The first
Endless run after the change takes the profile's values once.

## 1. Campaign

### 1.1 Boss Rewards (Unlock)

Granted by `grantReward` when the boss is defeated
(`js/modules/powerups/powerup-system.ts`); a dev start at a later level
grants the rewards of the bosses it skips.

| Reward id       | Boss             | Level | Persistence |
| --------------- | ---------------- | ----- | ----------- |
| `radar`         | Meteor Commander | 15    | run         |
| `shield`        | Skull Reaper     | 30    | run         |
| `ionPulse`      | The Machine      | 45    | run         |
| `extendedPower` | Biohazard Titan  | 60    | run         |
| `ammoStorage`   | Biohazard Titan  | 60    | hangar      |
| `endless`       | Cosmic Horror    | 75    | meta        |
| `energyStorage` | Cosmic Horror    | 75    | hangar      |

- **`radar`:** before each Azure Bomb batch, marks where the bombs will
  appear 3 s ahead (5 s with `extendedPower`).
- **`shield`:** active power, key `shield`. Base: 10 s active, 30 s
  cooldown, contact freezes an enemy 2 s. Extended: 15 s, 25 s, 3 s.
  Knockback 140 px (bosses 100 px).
- **`ionPulse`:** active power, key `ionPulse`. An expanding ring
  (0.75 s) that damages everything it reaches. Base: radius 225 px,
  damage 10, cooldown 25 s. Extended: 300 px, 20, 20 s.
- **`extendedPower`:** switches `shield`, `ionPulse` and `radar` to
  their extended values.
- **`ammoStorage`:** an empty magazine of 20 (`unlockCapacity`).
- **`endless`:** unlocks Endless Mode on this device (meta storage).
- **`energyStorage`:** a full energy cell of 50 (`unlockCapacity`).

### 1.2 Pickups with a Lasting Effect

| Pickup        | Effect                           | Cap      | Persistence |
| ------------- | -------------------------------- | -------- | ----------- |
| `redRocket`   | +1 life                          | 9        | run         |
| `starBlaster` | The gun and a full magazine      | once     | run         |
| `ammoStorage` | Magazine +20 (bullets unchanged) | 1,000    | hangar      |
| `bullet`      | +1 bullet                        | magazine | run         |

- **Lives:** start 3, Assist +2 (`player.startLives`, `assistLives`).
- **`starBlaster`:** campaign stats stay at the track start values
  (range 200, fire interval 1 s, bullet speed 400, damage 10); bosses
  are immune to it in the campaign. If no magazine exists yet it brings
  one of 20.
- **`ammoStorage` in the campaign:** grows capacity only; the campaign
  has no fabricator, so the gain pays off in Endless Mode through the
  hangar.

### 1.3 Mastery Counting

Campaign play counts toward mastery but does not apply it: shots,
pulses and Star Power seconds raise the counters and can award badges;
stats stay at their start values (`weapon-stats.ts`, `power-stats.ts`).

## 2. Endless

### 2.1 Starting Kit

`enterEndless` (from a campaign victory) and `startRun` in Endless Mode
grant every reward id, the StarBlaster with a full magazine, and a
shield and hull at their start values; since v0.42.0 every component
starts at level 0 (hull 100, magazine 50, cell 50). Extended power
values apply. A
new Endless run starts with no stored capacities, upgrades or mastery;
only the first run after v0.41.0 (or `enterEndless` from a campaign
victory, which keeps the campaign run's state) starts from the hangar's
magazine, energy cell and ship upgrades.

### 2.2 Mastery Tracks

Formula (`js/modules/mastery/mastery-curve.ts`), with `n` uses, milestone
`N` and exponent `e = 0.6`:

```text
value(n) = start + (best - start) * min(1, n / N) ^ e
```

At 10 % of the goal a track has 25.1 % of its gain, at 25 % it has
43.5 %, at 50 % it has 66.0 %. A badge is awarded when `n >= N`.

Ranks (since v0.44.0, spec 20.6): every track shows a rank from 0 to 10,
one per tenth of its goal, `rank = min(10, floor(10 * n / N))`
(`masteryRank`); the Rank column below gives the uses per rank. The
value stays continuous; the rank is what the Hangar shows. All tracks
of one counter progress at once.

Counters (`shared/progress-contract.ts`, `MASTERY_COUNTERS`). The four
weapon counters count in both modes; the three ship counters count in
Endless only. Every counter belongs to the one Endless run and resets
with it (`run.resetMastery`).

| Counter            | One use is                | Recorded in          |
| ------------------ | ------------------------- | -------------------- |
| `blasterShots`     | one shot fired            | `star-blaster.ts`    |
| `beamEnergy`       | one energy unit drawn     | `nose-beam.ts`       |
| `ionPulses`        | one Ion Pulse fired       | `powerup-system.ts`  |
| `starPowerSeconds` | one second of Star Power  | `star-power-aura.ts` |
| `shieldSeconds`    | one second, Shield active | `survival.ts`        |
| `shieldRegained`   | one shield HP regained    | `survival.ts`        |
| `thrustSeconds`    | one second of thrust      | `player-system.ts`   |

Secondary Ion Pulse rings, pickups and refused fire never count.

| Track                       | Start | 10 %  | 50 %  | Best  | Goal   | Rank  |
| --------------------------- | ----- | ----- | ----- | ----- | ------ | ----- |
| `starBlaster.range`         | 200   | 519   | 1,038 | 1,470 | 15,000 | 1,500 |
| `starBlaster.fireInterval`  | 1     | 0.774 | 0.406 | 0.1   | 10,000 | 1,000 |
| `starBlaster.bulletSpeed`   | 400   | 701   | 1,192 | 1,600 | 20,000 | 2,000 |
| `starBlaster.damage`        | 10    | 17.5  | 29.8  | 40    | 25,000 | 2,500 |
| `noseBeam.range`            | 300   | 594   | 1,072 | 1,470 | 4,500  | 450   |
| `noseBeam.width`            | 6     | 10.5  | 17.9  | 24    | 3,000  | 300   |
| `noseBeam.energyUse`        | 10    | 8.49  | 6.04  | 4     | 10,500 | 1,050 |
| `noseBeam.overheatChance`   | 0.25  | 0.195 | 0.105 | 0.03  | 13,000 | 1,300 |
| `noseBeam.duration`         | 2     | 3     | 4.64  | 6     | 19,000 | 1,900 |
| `noseBeam.cooldown`         | 8     | 6.49  | 4.04  | 2     | 15,750 | 1,575 |
| `noseBeam.damagePerSecond`  | 30    | 52.6  | 89.4  | 120   | 27,500 | 2,750 |
| `noseBeam.reachSpeed`       | 600   | 1,052 | 1,788 | 2,400 | 6,750  | 675   |
| `ionPulse.radius`           | 300   | 369   | 482   | 576   | 5,000  | 500   |
| `ionPulse.expansionSpeed`   | 400   | 601   | 928   | 1,200 | 7,500  | 750   |
| `ionPulse.damage`           | 20    | 40.1  | 72.8  | 100   | 15,000 | 1,500 |
| `ionPulse.push`             | 0     | 40.2  | 106   | 160   | 15,000 | 1,500 |
| `ionPulse.cooldown`         | 20    | 17.5  | 13.4  | 10    | 25,000 | 2,500 |
| `starPower.damagePerSecond` | 50    | 87.7  | 149   | 200   | 1,200  | 120   |
| `starPower.auraRadius`      | 24    | 33    | 47.8  | 60    | 800    | 80    |
| `capacitor.shieldCapacity`  | 50    | 163   | 347   | 500   | 3,600  | 360   |
| `regulator.shieldRegen`     | 1     | 3.26  | 6.94  | 10    | 25,000 | 2,500 |
| `rearJets.speedFactor`      | 1     | 1.5   | 2.32  | 3     | 7,200  | 720   |

The beam goals are the prompt pack's (spec 20.6) divided by 100, as
design Section 2.2 decided for every beam goal: the reactor alone
reaches them in 0.4 to 3.8 hours. Overheat chance and sweep duration
keep their goals (D-09).

Notes on the logic:

- StarBlaster damage is rounded to a whole number.
- The Nose Beam fires only in Endless Mode and only after the Alien
  Laser is collected (once per run, eligible at Structural Integrity
  level 5). A sweep grows from the nose at `reachSpeed` up to `range`.
  It overheats with `overheatChance` per sweep and then locks for 3
  cooldowns (`overheatLock`).
- Ion Pulse in Endless never goes below the extended campaign values
  (radius 300, damage 20, cooldown 20 s). The ring takes
  `radius / expansionSpeed` seconds to expand and pushes each enemy it
  reaches `push` pixels outward. Frequency Modulator (expansion speed)
  rank 10 adds 64 px of radius (`wideRing`). Ionizer (damage and push)
  rank 10 adds a secondary ring at half damage and push, 0.3 s after
  the first ends, and 15 % more cooldown (`secondary`).
- Star Power in Endless burns everything inside its aura at the
  damage per second; in the campaign it kills on contact instead.
- The Capacitor is the shield's capacity and the Regulator its
  regeneration per second (spec 20.4); the Rear Jets multiply top speed
  and thrust in Endless only (D-11).

### 2.3 Mastery Badges

Badge ids are kept; no badge was retired in v0.44.0, and an earned
badge is never taken away.

| Badge             | Track or milestone            | Uses   |
| ----------------- | ----------------------------- | ------ |
| `UltraLongRange`  | `starBlaster.range`           | 15,000 |
| `FullBurst`       | `starBlaster.fireInterval`    | 10,000 |
| `SupersonicAmmo`  | `starBlaster.bulletSpeed`     | 20,000 |
| `StarCoreAmmo`    | `starBlaster.damage`          | 25,000 |
| `LongBeam`        | `noseBeam.range`              | 4,500  |
| `WideBeam`        | `noseBeam.width`              | 3,000  |
| `EnergyEfficient` | `noseBeam.energyUse`          | 10,500 |
| `HeatSink`        | `noseBeam.overheatChance`     | 13,000 |
| `LongSweep`       | `noseBeam.duration`           | 19,000 |
| `HotThenNot`      | `noseBeam.cooldown`           | 15,750 |
| `IntenseHeat`     | `noseBeam.damagePerSecond`    | 27,500 |
| `DualLaser`       | `noseBeam.damagePerSecond` r8 | 22,000 |

`DualLaser` grows no stat: it comes with rank 8 of the beam damage track
and adds two wing beams that always fire at the best value of every
beam track (`wingBeamStats`).

### 2.4 Ship Components (Component)

Since v0.42.0 (spec 20.3, `js/modules/endless/components.ts`), ship and
capacity upgrades in Endless are **components**: each part raises its
component one level, from 0 to `levels`, and the value is
`base + step * level` (`components` in `data/endless.json`). Levels are
run state: kept in the run's saves and reset by a new run. A full
component no longer spawns; a part that arrives late is refused.

| Component              | Part                  | Base | Step | Levels |
| ---------------------- | --------------------- | ---- | ---- | ------ |
| `structuralIntegrity`  | `structuralElements`  | 100  | 90   | 10     |
| `armourPlating`        | `armourPlate`         | 5 %  | 4.5  | 10     |
| `shieldGenerators`     | `shieldGeneratorPart` | 1    | 1    | 9      |
| `maneuveringThrusters` | `engineParts`         | x1   | 0.1  | 10     |
| `ammoMagazine`         | `ammoStorage`         | 50   | 47.5 | 20     |
| `energyCell`           | `batteryBank`         | 50   | 49.5 | 100    |
| `alienLaser`           | `alienLaser`          | 0    | 1    | 1      |

- Structural Integrity is the hull maximum, the Ammunition Magazine the
  magazine and the Energy Cell the cell (rounded); raising one does not
  refill it. Maneuvering Thrusters multiply the coasting drag.
- Armour Plating and the Shield Generators feed damage resolution
  (Stage 5); the Alien Laser unlocks the beam (Stage 6). It spawns only
  from Structural Integrity level 5.
- The shield keeps today's pool: start 100, regenerating 4/s after 3 s
  without damage, until the Capacitor and Regulator replace it. Shield
  Upgrades no longer spawn; `shieldUpgrade` and `hullPlate` stay as
  kinds for older saves (a Hull Plate counts as Structural Elements).
- Repairs are not upgrades: `weldingSet` repairs 10 % of the hull
  maximum and `starEnergy` recharges 25 % of the shield.
- A continue fits a full shield and hull at the run's components.
- The first run after v0.41.0 takes the hangar's hull, magazine and
  cell, rounded up to the levels that reach them.

### 2.5 Refills

Refills that are not upgrades, listed for completeness: Ammo Fabricator
(1 bullet per 2 s while the magazine has room), kill scrap, `bullet`
(+1), `bulletPack` (+5), reactor (2 energy per second while the beam is
not firing) and `batteryPack` (+50).

### 2.6 Run Perks (Perk)

In the intro of level 76 (while no perk is held, `perks.atStart`) and
after each beaten mini-boss (levels 90, 105, 120, ...) the game offers up
to 3 different perks at random, only perks below their `maxPicks`; the
pick lasts for the run, continues included, and stacks: the bonus is
`value x picks` (`js/modules/endless/perks.ts`, `perkBonus`). Caps and
the opening choice since v0.33.0 (audit findings E-01, E-02).

| Perk            | Value | Effect per pick               | Max picks |
| --------------- | ----- | ----------------------------- | --------- |
| `salvager`      | 0.5   | Scrap chances +50 %           | 5         |
| `capacitor`     | 0.5   | Reactor regeneration +50 %    | 4         |
| `plating`       | 0.25  | Shield regeneration +25 %     | 4         |
| `magnet`        | 0.5   | Pickup radius +50 %           | 4         |
| `quartermaster` | 1     | Consumables 1 rarity commoner | 6         |

- **`salvager`:** bullet scrap chance `min(1, 0.5 x bonus)` reaches 1 at
  2 picks; energy scrap `min(1, 0.3 x bonus)` at 5 picks.
- **`quartermaster`:** affects only items marked `consumable` in
  `endless.json` (Welding Set, Bullet, Battery Pack, Bullet Pack); the
  rarity stops at 1, and the item takes that rarity's cooldown and
  recovery from the shared rarity table in `game.json`. Picks needed to
  reach rarity 1: Welding Set 2, Bullet 3, Battery Pack 5, Bullet Pack 6.
- With every perk at its cap (23 picks), nothing more is offered.

## 3. Planned (Not Implemented)

Approved direction from `docs/game-design-spec.md`, Section 20. The
components and their parts exist since v0.42.0 (Section 2.4); the
Capacitor, the Regulator, the Rear Jets and their counters since
v0.44.0 (Section 2.2). The modular ship layers and the presentation
styles wait for later stages.

With one Endless run per player (Section 20.2 of the spec), components,
capacities and mastery are run state, and the hangar no longer keeps
them across Endless runs (done in v0.41.0).
