# Player Upgrades Manifest

> Derived snapshot originally measured at v0.30.1. Runtime data and upgrade
> registries are authoritative; historical planned/not-implemented labels
> may be stale and must be checked before being treated as open work.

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
never reach the hangar. Since v0.42.0, with `run.resetMastery` on
(`data/endless.json`), **hangar** rows last for the one Endless run
(`js/modules/endless/endless-run.ts`) and reset with a confirmed new
run; only badges still reach the hangar profile (`recordBadges`).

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
The three ship component counters count in Endless only.

## 2. Endless

### 2.1 Starting Kit

`enterEndless` (from a campaign victory) and `startRun` in Endless Mode
grant every reward id, the StarBlaster with a full magazine, the hangar's
magazine and energy capacity (full), and a shield and hull fitted from
the hangar's ship upgrades. Extended power values apply.

### 2.2 Mastery Tracks

Formula (`js/modules/mastery/mastery-curve.ts`), with `n` uses, goal
`N` (the data key `milestone`) and exponent `e = 0.6`:

```text
value(n) = start + (best - start) * min(1, n / N) ^ e
rank(n)  = min(10, floor(10 * n / N))
```

At 10 % of the goal a track has 25.1 % of its gain, at 25 % it has
43.5 %, at 50 % it has 66.0 %. A badge is awarded when `n >= N`. All
tracks of a counter progress at once (spec 20.5). The Hangar shows each
track's rank from 0 to 10 (`masteryRanks` in `arsenal.json`).

Counters (`shared/progress-contract.ts`, `MASTERY_COUNTERS`):

| Counter             | One use is                  | Recorded in          |
| ------------------- | --------------------------- | -------------------- |
| `blasterShots`      | one shot fired              | `star-blaster.ts`    |
| `beamEnergy`        | one energy unit drawn       | `nose-beam.ts`       |
| `ionPulses`         | one player Ion Pulse        | `powerup-system.ts`  |
| `starPowerSeconds`  | one second of Star Power    | `star-power-aura.ts` |
| `shieldSeconds`     | one second of active shield | `ship-mastery.ts`    |
| `shieldRegenerated` | one shield HP regenerated   | `ship-mastery.ts`    |
| `thrustSeconds`     | one second of thrust        | `ship-mastery.ts`    |

Only real use counts: a shot that leaves, energy actually drawn, a
pulse the player fires. Invalid fire, pickups and the secondary pulse
never count.

| Track                       | Start | 10 %  | 50 %  | Best  | Goal   |
| --------------------------- | ----- | ----- | ----- | ----- | ------ |
| `starBlaster.fireInterval`  | 1     | 0.774 | 0.406 | 0.1   | 10,000 |
| `starBlaster.range`         | 200   | 519   | 1,038 | 1,470 | 15,000 |
| `starBlaster.bulletSpeed`   | 400   | 701   | 1,192 | 1,600 | 20,000 |
| `starBlaster.damage`        | 10    | 17.5  | 29.8  | 40    | 25,000 |
| `noseBeam.width`            | 6     | 10.5  | 17.9  | 24    | 3,000  |
| `noseBeam.range`            | 300   | 594   | 1,072 | 1,470 | 4,500  |
| `noseBeam.reachSpeed`       | 600   | 1,203 | 2,183 | 3,000 | 6,750  |
| `noseBeam.energyUse`        | 10    | 8.49  | 6.04  | 4     | 10,500 |
| `noseBeam.cooldown`         | 8     | 6.49  | 4.04  | 2     | 15,750 |
| `noseBeam.damagePerSecond`  | 30    | 52.6  | 89.4  | 120   | 27,500 |
| `noseBeam.overheatChance`   | 0.25  | 0.195 | 0.105 | 0.03  | 13,000 |
| `noseBeam.duration`         | 2     | 3     | 4.64  | 6     | 19,000 |
| `ionPulse.radius`           | 300   | 369   | 482   | 576   | 250    |
| `ionPulse.expandTime`       | 0.75  | 0.637 | 0.453 | 0.3   | 375    |
| `ionPulse.damage`           | 20    | 40.1  | 72.8  | 100   | 750    |
| `ionPulse.push`             | 0     | 30.1  | 79.2  | 120   | 750    |
| `ionPulse.cooldown`         | 20    | 17.5  | 13.4  | 10    | 1,250  |
| `starPower.damagePerSecond` | 50    | 87.7  | 149   | 200   | 1,200  |
| `starPower.auraRadius`      | 24    | 33    | 47.8  | 60    | 800    |
| `shieldCapacitor.capacity`  | 50    | 163   | 347   | 500   | 3,600  |
| `shieldRegulator.regen`     | 1     | 3.26  | 6.94  | 10    | 50,000 |
| `rearJets.speed`            | 1     | 1.5   | 2.32  | 3     | 18,000 |

Notes on the logic:

- StarBlaster and Ion Pulse damage are rounded to whole numbers.
- Goals (v0.45.0, D-07): the projectile goals are the pack's, rate of
  fire first (D-08). The beam goals are the pack's divided by 100, the
  owner's standing rule for laser goals, since the reactor gives 7,200
  energy an hour; overheat chance and duration keep today's goals
  (D-09). The Ion Pulse goals are the pack's divided by 20, so the
  first equals today's measured 1.5-hour radius goal (D-10). The ship
  component goals are P-01 to P-03. All stay provisional for the owner.
- The Ion Pulse in Endless follows its tracks; the campaign keeps its
  fixed values and pushes no regular enemy. Bosses are pushed to the
  ring's edge in both modes.
- Star Power in Endless burns everything inside its aura at the
  damage per second; in the campaign it kills on contact instead.
- The Nose Beam fires only in Endless Mode, once the Alien Laser is
  picked up. Its reach grows from the nose at `reachSpeed` up to its
  range. It overheats with `overheatChance` per sweep and then locks
  for 3 cooldowns (`overheatLock`).
- The Capacitor and Regulator raise the shield pool's maximum and rate
  as they grow (never down, capped at 500 and 20/s); new capacity is
  not filled. The Rear Jets multiply thrust and top speed in Endless.

### 2.3 Mastery Badges and Milestones

| Badge             | Track or milestone         | Uses   |
| ----------------- | -------------------------- | ------ |
| `FullBurst`       | `starBlaster.fireInterval` | 10,000 |
| `UltraLongRange`  | `starBlaster.range`        | 15,000 |
| `SupersonicAmmo`  | `starBlaster.bulletSpeed`  | 20,000 |
| `StarCoreAmmo`    | `starBlaster.damage`       | 25,000 |
| `WideBeam`        | `noseBeam.width`           | 3,000  |
| `LongBeam`        | `noseBeam.range`           | 4,500  |
| `EnergyEfficient` | `noseBeam.energyUse`       | 10,500 |
| `HotThenNot`      | `noseBeam.cooldown`        | 15,750 |
| `IntenseHeat`     | `noseBeam.damagePerSecond` | 27,500 |
| `HeatSink`        | `noseBeam.overheatChance`  | 13,000 |
| `LongSweep`       | `noseBeam.duration`        | 19,000 |
| `DualLaser`       | `noseBeam.dualLaser`       | 22,000 |

Every badge keeps its id; an earned badge is never taken away. Rank
milestones (`milestones` in `arsenal.json`):

| Milestone                       | Track and rank       | Effect          |
| ------------------------------- | -------------------- | --------------- |
| `starBlaster.innerWingBlasters` | `damage` 3           | Stage 7 layer   |
| `starBlaster.thirdNoseBlaster`  | `damage` 10          | Stage 7 layer   |
| `noseBeam.dualLaser`            | `damagePerSecond` 8  | two wing beams  |
| `noseBeam.rearSweep`            | `damagePerSecond` 10 | Stage 12 sweep  |
| `ionPulse.pulseReach`           | `expandTime` 10      | radius +64 px   |
| `ionPulse.secondaryPulse`       | `damage` 10          | 2nd ring, +15 % |

`DualLaser` grows no stat: from beam damage rank 8 (or with the badge)
two wing beams fire at the best value of every beam track
(`wingBeamStats`); it no longer has its own 75,000 counter. The
secondary pulse follows the first ring 0.25 s after it fades, with half
its damage and push at the same radius, never counts as a player pulse,
and multiplies the cooldown by 1.15. The milestones marked with a stage
are drawn by the ship layers; the simulation only reports them.

### 2.4 Ship Upgrades (Ship)

`js/modules/combat/health-pool.ts`; damage drains the shield first.

| Upgrade         | Effect                   | Cap       | Persistence |
| --------------- | ------------------------ | --------- | ----------- |
| `hullPlate`     | Hull max +10, filled     | 1,000     | hangar      |
| `shieldUpgrade` | Shield +10, regen +0.4/s | 500, 20/s | hangar      |
| `weldingSet`    | Repairs 30 hull          | hull max  | run         |
| `starEnergy`    | Restores 50 shield       | max       | run         |

- Start values: shield 50 (the Capacitor's start, v0.45.0), which
  absorbs only while the Shield power-up is active and regenerates 1/s
  (the Regulator's start) during its cooldown (v0.44.0, O-01); hull 100,
  which never regenerates.
- Since v0.43.0 neither `hullPlate` nor `shieldUpgrade` spawns (P-15):
  the hull grows through Structural Integrity (Section 2.6). Their
  effects stay registered, so an old hangar value still loads.
- A continue fits a full shield and hull, keeping every upgrade.

### 2.5 Capacity

| Upgrade       | Effect          | Cap   | Persistence |
| ------------- | --------------- | ----- | ----------- |
| `ammoStorage` | Magazine +20    | 1,000 | hangar      |
| `batteryBank` | Energy cell +50 | 5,000 | hangar      |

These fixed steps are the campaign's (P-19). In Endless both pickups
raise the `ammoMagazine` and `energyCell` components (Section 2.6).

Refills that are not upgrades, listed for completeness: Ammo Fabricator
(1 bullet per 2 s while the magazine has room), kill scrap, `bullet`
(+1), `bulletPack` (+5), reactor (2 energy per second while the beam is
not firing) and `batteryPack` (+50).

### 2.6 Ship Components (Component)

Built in v0.43.0: `js/modules/endless/components.ts`, numbers in
`components` of `data/endless.json` (spec 20.3). Each eligible pickup
raises its component one level; a component at its maximum stops
spawning its pickup and refuses one already on the field. Capacity
upgrades never refill. The levels are **run** state: they live in the
Endless run snapshot (format 2) and reset with a new run.

| Component id           | Value per level              | Steps | Rarity  |
| ---------------------- | ---------------------------- | ----- | ------- |
| `structuralIntegrity`  | Hull max 100 to 1,000 HP     | 10    | 4 to 12 |
| `armourPlating`        | Hull damage -0 to -9, min 1  | 10    | 6 to 15 |
| `shieldGenerators`     | DA 1 to 10, repair = level   | 10    | 5 to 15 |
| `maneuveringThrusters` | Drift cut 0 to 50 %          | 10    | 6 to 15 |
| `ammoMagazine`         | Magazine 50 to 1,000         | 20    | 3 to 12 |
| `energyCell`           | Energy cell 50 to 5,000      | 100   | 4 to 15 |

- Collectables: `structuralElement`, `armourPlate`, `shieldGenerator`,
  `engineParts`, `ammoStorage`, `batteryBank`.
- Whole values round half up (P-06): magazine 98, 145, 193, ...;
  cell 100, 149, 199, ...; hull 190, 280, ... (P-08).
- Thrusters set the coasting drag to `drag / (1 - value)`: 1.2 to 2.4
  (P-05); braking drag does not change.
- Hours of play to each maximum, from the spawn model in
  `tests/unit/balance.test.ts`: Structural Integrity 1.5, Shield
  Generators 2.15, Armour Plating and Thrusters 2.3, Ammo Magazine
  2.75, Energy Cell 19.95.

### 2.7 Run Perks (Perk)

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

Added 2026-12-13 by Stage 1 of `docs/modular-ship-prompt-pack.md`. Every
id below is **planned**: it is not in the code or `data/` yet, and the
tracking test does not check it. The rules are in
`docs/game-design-spec.md`, Section 20; numbers marked P-nn are
proposals the owner approved on 2026-12-13. Persistence changes with the
plan: components, capacities, unlocks and mastery become **run** state
of the one Endless run (D-02, D-03), and the hangar's ship upgrades,
capacities and counters are retired.

### 3.1 Collectable Components (Built)

Built in v0.43.0; see Section 2.6. The damage effects of
`armourPlating` and `shieldGenerators` followed in v0.44.0.

### 3.2 Mastery Components (Built)

Built in v0.45.0; see Sections 2.2 and 2.3 (`shieldCapacitor`,
`shieldRegulator`, `rearJets`).

### 3.3 Weapon Tracks (Built)

Built in v0.45.0; see Sections 2.2 and 2.3, including the `alienLaser`
unlock at `structuralIntegrity` level 5.
