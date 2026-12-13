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
shield and hull at their start values. Extended power values apply. A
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

At 10 % of the milestone a track has 25.1 % of its gain, at 25 % it has
43.5 %, at 50 % it has 66.0 %. A badge is awarded when `n >= N`.

Counters (`shared/progress-contract.ts`, `MASTERY_COUNTERS`), all
counted in both modes:

| Counter            | One use is               | Recorded in          |
| ------------------ | ------------------------ | -------------------- |
| `blasterShots`     | one shot fired           | `star-blaster.ts`    |
| `beamEnergy`       | one energy unit drawn    | `nose-beam.ts`       |
| `ionPulses`        | one Ion Pulse fired      | `powerup-system.ts`  |
| `starPowerSeconds` | one second of Star Power | `star-power-aura.ts` |

| Track                       | Start | 10 %  | 50 %  | Best  | Milestone |
| --------------------------- | ----- | ----- | ----- | ----- | --------- |
| `starBlaster.range`         | 200   | 519   | 1,038 | 1,470 | 10,000    |
| `starBlaster.fireInterval`  | 1     | 0.774 | 0.406 | 0.1   | 15,000    |
| `starBlaster.bulletSpeed`   | 400   | 701   | 1,192 | 1,600 | 20,000    |
| `starBlaster.damage`        | 10    | 18    | 30    | 40    | 25,000    |
| `noseBeam.range`            | 300   | 594   | 1,072 | 1,470 | 5,000     |
| `noseBeam.width`            | 6     | 10.5  | 17.9  | 24    | 6,500     |
| `noseBeam.energyUse`        | 10    | 8.49  | 6.04  | 4     | 9,000     |
| `noseBeam.overheatChance`   | 0.25  | 0.195 | 0.105 | 0.03  | 13,000    |
| `noseBeam.duration`         | 2     | 3.00  | 4.64  | 6     | 19,000    |
| `noseBeam.cooldown`         | 8     | 6.49  | 4.04  | 2     | 28,000    |
| `noseBeam.damagePerSecond`  | 30    | 52.6  | 89.4  | 120   | 40,000    |
| `ionPulse.damage`           | 20    | 40    | 73    | 100   | 400       |
| `ionPulse.radius`           | 225   | 269   | 340   | 400   | 250       |
| `starPower.damagePerSecond` | 50    | 87.7  | 149   | 200   | 1,200     |
| `starPower.auraRadius`      | 24    | 33.0  | 47.8  | 60    | 800       |

Notes on the logic:

- StarBlaster damage is rounded to a whole number.
- Ion Pulse in Endless never goes below the extended campaign values
  (radius 300, damage 20); its cooldown stays 20 s.
- Star Power in Endless burns everything inside its aura at the
  damage per second; in the campaign it kills on contact instead.
- The Nose Beam fires only in Endless Mode. It overheats with
  `overheatChance` per sweep and then locks for 3 s (`overheatLock`).

### 2.3 Mastery Badges

| Badge             | Track or milestone         | Uses   |
| ----------------- | -------------------------- | ------ |
| `UltraLongRange`  | `starBlaster.range`        | 10,000 |
| `FullBurst`       | `starBlaster.fireInterval` | 15,000 |
| `SupersonicAmmo`  | `starBlaster.bulletSpeed`  | 20,000 |
| `StarCoreAmmo`    | `starBlaster.damage`       | 25,000 |
| `LongBeam`        | `noseBeam.range`           | 5,000  |
| `WideBeam`        | `noseBeam.width`           | 6,500  |
| `EnergyEfficient` | `noseBeam.energyUse`       | 9,000  |
| `HeatSink`        | `noseBeam.overheatChance`  | 13,000 |
| `LongSweep`       | `noseBeam.duration`        | 19,000 |
| `HotThenNot`      | `noseBeam.cooldown`        | 28,000 |
| `IntenseHeat`     | `noseBeam.damagePerSecond` | 40,000 |
| `DualLaser`       | `noseBeam` milestone       | 75,000 |

`DualLaser` grows no stat: it adds two wing beams that always fire at
the best value of every beam track (`wingBeamStats`).

### 2.4 Ship Upgrades (Ship)

`js/modules/combat/health-pool.ts`; damage drains the shield first.

| Upgrade         | Effect                   | Cap       | Persistence |
| --------------- | ------------------------ | --------- | ----------- |
| `hullPlate`     | Hull max +10, filled     | 500       | hangar      |
| `shieldUpgrade` | Shield +10, regen +0.4/s | 500, 20/s | hangar      |
| `weldingSet`    | Repairs 30 hull          | hull max  | run         |

- Start values: shield 100 regenerating 4/s after 3 s without damage;
  hull 100, which never regenerates.
- Steps to the cap: 40 Hull Plates; 40 Shield Upgrades for capacity, 40
  for regeneration (each upgrade does both).
- A continue fits a full shield and hull, keeping every upgrade.

### 2.5 Capacity

| Upgrade       | Effect          | Cap   | Persistence |
| ------------- | --------------- | ----- | ----------- |
| `ammoStorage` | Magazine +20    | 1,000 | hangar      |
| `batteryBank` | Energy cell +50 | 5,000 | hangar      |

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

Approved direction from `docs/game-design-spec.md`, Section 20. These
ids are reserved; none exists in the code yet, and the numbers there
marked Proposed wait for the owner's approval.

| Planned id              | Kind        | Replaces or extends       |
| ----------------------- | ----------- | ------------------------- |
| `structuralIntegrity`   | component   | `hullPlate` hull maximum  |
| `armourPlating`         | component   | new                       |
| `shieldGenerators`      | component   | new                       |
| `shieldCapacitor`       | mastery     | `shieldUpgrade` capacity  |
| `shieldRegulator`       | mastery     | `shieldUpgrade` regen     |
| `rearJets`              | mastery     | new                       |
| `maneuveringThrusters`  | component   | new                       |
| `ammoMagazine`          | component   | `ammoStorage` capacity    |
| `energyCell`            | component   | `batteryBank` capacity    |
| `structuralElements`    | collectable | new                       |
| `armourPlate`           | collectable | new                       |
| `shieldGeneratorPart`   | collectable | new                       |
| `engineParts`           | collectable | new                       |
| `starEnergy`            | collectable | new consumable            |
| `alienLaser`            | collectable | new; unlocks the beam     |
| `shieldSeconds`         | counter     | new mastery counter       |
| `shieldRegained`        | counter     | new mastery counter       |
| `thrustSeconds`         | counter     | new mastery counter       |

With one Endless run per player (Section 20.2 of the spec), components,
capacities and mastery are run state, and the hangar no longer keeps
them across Endless runs (done in v0.41.0).
