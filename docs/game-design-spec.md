# Star Eater Retro: Game Design Specification

Version 3.0 (consolidated). Status: design baseline for implementation.

This document is the single reconciled design for Star Eater Retro. It
replaces the draft design notes (two GDD Word files, the implementation guide
drafts, the enemy and collectable overviews and the beam showcase) and the
in-repo page `src/docs/game-spec.html` (v2.1). Where the drafts disagreed,
Section 2.3 records the conflict and the decision taken.

The `data/*.json` files are the canonical source for every number in this
document. The tables here are a readable mirror and must be updated in the same
change as the JSON.

## Contents

1. Purpose and scope
2. Audit summary
3. Design pillars and core loop
4. Arena, units and time
5. Player
6. Scoring and combo
7. Collectables
8. Power-ups
9. Enemies
10. Projectiles and hazards
11. Level progression
12. Bosses
13. Survival mode
14. Meta progression and persistence
15. Fairness invariants
16. Accessibility requirements
17. Feedback map (audio and visual)
18. Cut and deferred features
19. Open questions for the owner
20. Modular ship, components and presentation styles

## 1. Purpose and scope

Star Eater Retro is a single-player, retro-styled arcade survival and
collection game in the browser. The player pilots a small ship in a closed
arena, collects stars to clear levels and avoids 16 enemy variants and 5
bosses over 75 levels, followed by a survival mode.

For its first 60 levels the player has no gun. Offence comes only from
collectables (Blue Star, Purple Star, Azure Bomb) and boss-reward power-ups
(Ion Pulse, Shield knockback). This is the defining constraint of the
design: every system must keep "dodge and collect" as the primary verb.

Revised 2026-12-11 by the Survival evolution design
(`docs/endless-evolution-design.md`): from level 61 the player may find the
StarBlaster, a gun with limited ammunition. In the campaign it is a teaser:
base stats only, one magazine of 20, and bosses are immune to it, so
"dodge and collect" stays the primary verb until Survival Mode.

## 2. Audit summary

### 2.1 Sources audited

| Source                                  | Type    | Notes                   |
| --------------------------------------- | ------- | ----------------------- |
| StarEater.docx (GDD v1.0)               | GDD     | Most complete rules     |
| StarEater2.docx (GDD v2.2)              | GDD     | SVG assets, tables      |
| Collectables Overview.txt               | Spec    | Weights, lifetimes      |
| RAMMER ENEMIES (Levels 1-14).txt        | Spec    | All 16 enemies, bosses  |
| documentation/BASIC ENEMY UNITS.md      | Spec    | Second stat set         |
| Boss Implementation Guide.txt           | Guide   | Phases, weak points     |
| Collectables System Implementation.txt  | Guide   | Spawn rules             |
| Complete Game System Implementation.txt | Guide   | Engine-agnostic outline |
| Enemy System Implementation Guide.txt   | Guide   | AI levels               |
| Player System Implementation Guide.txt  | Guide   | Movement numbers        |
| Power-ups System Implementation Gui.txt | Guide   | Unlocks, Extended Power |
| Projectile System Implementation Gu.txt | Guide   | Projectile catalogue    |
| Game Audio Best Practices.txt           | Guide   | Formats, SFX prompts    |
| AttacksShowcase (2).html                | Demo    | 8 beam render styles    |
| src/docs/game-spec.html                 | In repo | v2.1 summary page       |

The implementation guides were written for an engine with prefabs, scenes and
materials. Their architecture vocabulary does not map to a browser game and
has been translated for this project.

### 2.2 Codebase state (findings)

- 11 of 12 modules in `src/js/` are 0-byte files. Only `audio.js` has code.
- All CSS except `docs.css` is empty. `data/*.json` are empty.
- 9 of 10 test files are empty. `test-runner.js` imports file names that do
  not exist (`test-player.js`, ...) and uses inline styles.
- All 23 sound files under `src/assets/sounds/` are 0 bytes.
- The 49 SVGs are valid. They are Font Awesome Free 7.1 paths (single colour,
  CC BY 4.0 attribution comment present). They can be tinted at runtime.
- `package.json` pins `react-scripts` to `^0.0.0`. The installed package is an
  empty placeholder, so `npm start` and `npm run build` cannot work. The
  rest is untouched Create React App boilerplate.
- `audio.js` points at sound files that do not exist, contains emoji comments
  (forbidden by `CLAUDE.md`) and reads the private field `Howler._muted`.
- `src/index.html` declares `lang="en"` with a Croatian description and an
  empty body. A second CRA template lives in `public/index.html`.
- GDD v2.2 names `collectable-red-player.svg`; the repo file is
  `collectable-red-rocket.svg` (the repo name is kept).

Conclusion: there is no game logic to migrate. The TypeScript work is a
greenfield build that reuses the assets and the one audio module.

### 2.3 Conflict log and decisions

| ID  | Topic                 | Conflict in drafts            | Decision       |
| --- | --------------------- | ----------------------------- | -------------- |
| C1  | Player damage model   | Lives vs damage 4, 8, 10      | Lives only     |
| C2  | Enemy HP              | 1 to 30 HP, player has no gun | 1 to 3 hits    |
| C3  | Speed units           | 1.0-4.5 vs 50-225 px/s        | px/s, dt-based |
| C4  | Shooter range         | 600 to 800 px band            | 200 to 380 px  |
| C5  | 4-level tier counts   | 3,4,6,10 vs 3,4,7,10          | 3,4,6,10       |
| C6  | Levels 61 to 74       | 15 values for 14 levels       | 14-step ramp   |
| C7  | Shooter start level   | 15 vs 16                      | 16             |
| C8  | Boss 1 HP             | 20 vs 30                      | 20             |
| C9  | Radar source          | Boss 1 vs Boss 2              | Boss 1         |
| C10 | Shield contact        | Push 5 s / freeze 2 s / knock | Knock + freeze |
| C11 | Ion Pulse             | Instant vs 2 s; boss 1 to 10  | 0.75 s ring    |
| C12 | Star Power duration   | 15 s vs 10 s                  | 10 s           |
| C13 | Green freeze          | 2 s vs 3 s                    | 3 s            |
| C14 | Blue Star schedule    | L6 every 5 vs L7 weighted     | 6 + 5k         |
| C15 | Purple Star trigger   | Every 10 lv/combo/L16+combo   | Combo, L10+    |
| C16 | Red Rocket schedule   | L13 every 3 vs L11 weighted   | 13 + 3k        |
| C17 | Bomb rules            | 3 s vs 8 s; weighted vs set   | 3 per 5 s, 5 s |
| C18 | Gold on boss levels   | Weight 30 vs never            | Never          |
| C19 | Enemies in boss fight | Keep spawning vs none         | Summons only   |
| C20 | Boss attack sets      | Differ per draft              | Merged, 12     |
| C21 | Weak points           | -5 HP, -20% HP, 2x            | 2x windows     |
| C22 | Combo windows         | 3 s and 2 s                   | One 3 s window |
| C23 | Beam line of sight    | Needs obstacles; none exist   | No LOS         |
| C24 | Burst projectile      | Fragments vs volley 1/2/3/5   | Volley         |
| C25 | Survival start        | Button vs automatic           | Button, saved  |
| C26 | Boss time-to-kill     | Boss 5 takes 14 min on bombs  | Bomb damage    |
| C27 | Tech stack            | React CRA vs broken install   | Vite + TS      |
| C28 | Icons                 | FA icon font vs SVG rule      | SVG sprite     |
| C29 | Audio formats         | WAV/MP3 vs Opus/AAC/MP3 rule  | Ladder         |
| C30 | Gold Star value       | +2 score vs +1 progress       | Both           |
| C31 | Player hitbox         | 48 x 48 box                   | r16 hurt, r28  |
| C32 | Blue Star on bosses   | Excluded, yet 3 boss damage   | Phase 2+, rare |

Rationale for the decisions that change the drafts most:

- **C1, C2.** A lives counter and numeric damage of 4 to 10 cannot coexist
  readably. Every hit costs exactly one life. Enemy HP matters only for Ion
  Pulse, so it stays small: tank (silver) variants and Destroyers take two or
  three pulses, everything else dies to one.
- **C3, C4.** The "px/s" values 1.0 to 4.5 are per-frame values at 60 fps.
  All speeds are now pixels per second on a fixed 1280 x 720 logical arena.
  An 800 px keep-away band does not fit that arena.
- **C11.** Ion Pulse boss damage was given as 1, 2, 5 and 10 in four places.
  It is now defined relative to the boss (3 bomb-equivalents), so it stays
  meaningful from Boss 1 to Boss 5.
- **C26.** With 3 bombs per 5 s, a 500 HP boss takes over 14 minutes even at
  full collection. Each boss now has a `bombDamage` value (1, 1, 2, 3, 5) so
  the HP numbers from the GDD stay and fights land between 1 and 5 minutes.
  Since v0.10.0 HP is counted in tenths of a hit, so these read 10, 10, 20,
  30 and 50, with boss HP ten times the GDD numbers; bombs per boss are
  unchanged.
- **Owner decisions 2026-12-10.** Weaponless player (revised 2026-12-11:
  StarBlaster from level 61), 9-life cap, English then Croatian UI,
  Survival-only continues, separate Assist boards (Section 19).
- **C27.** Approved by the owner on 2026-12-10: no React. The arena is Canvas
  2D, and the HUD and dialogs are plain DOM, because a 60 Hz simulation should
  not run through a UI framework.

## 3. Design pillars and core loop

Pillars:

1. **Readable danger.** Every threat is telegraphed. A skilled player can
   avoid every hit.
2. **Progressive teaching.** Each 3 to 4 levels introduce one new behaviour.
   Each 15 levels introduce one new attack family and end with a boss that
   tests it.
3. **Risk for reward.** Combos, kills and no-hit bonuses pay for aggressive
   routing. Safe play still clears levels.
4. **Short sessions.** A level lasts 25 to 60 s. A boss lasts 1 to 5 minutes.

Core loop (normal level):

```text
Level intro (1.5 s)
  -> collect 10 Gold Stars while dodging enemies
  -> optional: use specials to kill enemies for score
  -> level clear (2 s, bonuses)
  -> next level (every 15th level is a boss)
```

Session loop: start at level 1 with 3 lives, progress through 5 bosses, each
boss unlocks a permanent (for the run) power-up, the final boss unlocks
Survival Mode.

## 4. Arena, units and time

- Logical arena: 1280 x 720 units (16:9), letterboxed and scaled to the
  viewport. All numbers in this document use logical units, written "px".
- Wall margin: entities are clamped 4 px inside the border. The player can
  never touch the border.
- Simulation: fixed step at 60 Hz. Durations are in seconds, speeds in px/s,
  turn rates in degrees per second.
- Randomness: a seeded RNG drives every random choice, so runs are
  reproducible in tests.
- Spawn safety: enemies spawn at least 300 px from the player, Gold Stars at
  least 150 px, bombs at least 120 px. Nothing spawns within 80 px of a wall.

## 5. Player

### 5.1 Body and movement

| Property         | Value                                        |
| ---------------- | -------------------------------------------- |
| Size             | 72 px (48 px before v0.75.0)                 |
| Hurtbox          | Circle, radius 16 px                         |
| Pickup radius    | Circle, radius 28 px                         |
| Max speed        | 300 px/s, diagonals normalised               |
| Acceleration     | Exponential approach, time constant 0.08 s   |
| Deceleration     | Time constant 0.10 s, 0.05 s near walls      |
| Facing           | Rotates toward velocity, 0.2 smoothing       |
| Thrust particles | While moving, 0.3 chance per tick, 0.3-0.5 s |

The hurtbox is much smaller than the ship and the pickup radius is larger. This
is deliberate arcade fairness: near misses feel good, near pickups count.

### 5.2 Controls

| Action         | Keyboard (default)  | Touch         | Gamepad    |
| -------------- | ------------------- | ------------- | ---------- |
| Move           | W A S D, arrow keys | Virtual stick | Left stick |
| Shield         | Q                   | Button        | A          |
| Ion Pulse      | E                   | Button        | B          |
| Pause / resume | P, Escape           | HUD button    | Start      |
| Mute           | M                   | Pause dialog  | -          |

All keys are remappable (Section 16). Activations are edge-triggered with a
150 ms input buffer, so a press just before a cooldown ends still fires.

### 5.3 Lives and damage

- Start with 3 lives. Maximum 9.
- Any hit (contact, projectile, beam, hazard) costs exactly 1 life.
- After a hit: 2.0 s invulnerability, sprite blinks at 2.5 Hz, screen shake
  10 px for 0.3 s, red tint 1.0 s. Enemy projectiles within 120 px are
  cleared (mercy rule).
- A beam that costs a life discharges at once (enemy beams and the Cosmic
  Ray), so no beam can outlast the invulnerability and take a second life.
  Rotating laser arms (The Machine) are arena structure and keep turning.
- The player keeps position after a hit (no respawn teleport).
- At 0 lives: Game Over.

### 5.4 Player states

States combine; resolution order is fixed (Section 8.6).

| State        | Source               | Effect                                |
| ------------ | -------------------- | ------------------------------------- |
| Normal       | Default              | Takes hits                            |
| Invulnerable | After hit, intros    | Ignores hits                          |
| Star Power   | Blue Star            | Ignores hits, kills on contact        |
| Shielded     | Shield               | Absorbs hits, knocks enemies back     |
| Warped       | Cosmic Horror attack | Controls inverted (accessibility opt) |

## 6. Scoring and combo

| Event                           | Score                                 |
| ------------------------------- | ------------------------------------- |
| Gold Star                       | +2                                    |
| Green Star                      | +1                                    |
| Blue Star                       | +2                                    |
| Purple Star                     | +1 per enemy cleared, plus kill score |
| Azure Bomb                      | +1                                    |
| Enemy killed (any source)       | Enemy points (Section 9.4)            |
| Enemy killed during Star Power  | +5 bonus                              |
| Combo pickup at combo 5 or more | +combo x 2                            |
| Level clear                     | +10 x level                           |
| Level cleared without a hit     | +5 x level                            |
| Boss defeated                   | 500, 1000, 2000, 3500, 10000          |
| Boss defeated without a hit     | +50% of boss score                    |

Combo:

- A combo counts consecutive pickups of stars (any colour) and Azure Bombs,
  each within 3.0 s of the previous one. Red Rockets do not count or break
  it.
- The combo breaks when the 3.0 s window expires or the player is hit. The
  window counts only active play and boss fights, so a chain carries over
  a level change (revised 2026-12-13).
- The HUD shows the combo from 2 upward. Collection pitch rises per step.
- Every 10th combo on a normal level from level 10 earns a Purple Star
  (Section 7.1).

## 7. Collectables

Gold Stars run on their own spawner. All other collectables use schedules
tied to level progress, which keeps them predictable and testable. A
collectable blinks at 2 Hz in its last 3 s and fades out on expiry. The
kinds in `collectables.rareCue` (Red Rocket, Blue Star, StarBlaster) also
chime when they appear and show a marker on the nearest arena edge while
they are on the field: an open arrowhead, whole inside the field.

| Item         | Sprite                     | Life | Max | Effect             |
| ------------ | -------------------------- | ---- | --- | ------------------ |
| Gold Star    | `collectable-gold-star`    | 10 s | 5   | +1 level progress  |
| Green Star   | `collectable-green-star`   | 8 s  | 1   | Freeze enemies 3 s |
| Blue Star    | `collectable-blue-star`    | 10 s | 1   | Star Power 10 s    |
| Purple Star  | `collectable-purple-star`  | 6 s  | 1   | Kill all enemies   |
| Red Rocket   | `collectable-red-rocket`   | 12 s | 1   | +1 life (max 9)    |
| Santa Life   | `collectable-santa-life`   | 12 s | 1   | +1 life (max 9)    |
| Azure Bomb   | `collectable-azure-bomb`   | 5 s  | 6   | Damage boss        |
| StarBlaster  | `collectable-star-blaster` | 12 s | 1   | Gun, full magazine |
| Bullet       | `collectable-bullet`       | 10 s | 1   | +1 bullet          |
| Ammo Storage | `collectable-ammo-storage` | 10 s | 1   | Magazine +20       |

### 7.1 Spawn rules on normal levels

Revised 2026-12-13: the progress-based schedules of the first drafts were
replaced by a timed spawn table (`data/game.json`
`collectables.spawnTable`); `docs/tracking/spawns-manifest.md` lists every
value and the measured intervals. Revised again in v0.32.0: an item gives
only its rarity and first level; its cooldown and recovery come from the
one rarity table, `collectables.rarities`, which the Survival table uses
too. The amounts of the Bullet, Bullet Pack and Battery Pack live in
`collectables.kinds` of the same file, for both modes; in Survival section 20.3
adds a least share.

The Pilot Change Token (owner, 2026-12-27) stands in the table of every mode at
rarity 9 (`collectables.everyMode`), for signed-in players who hold none. Its
clock starts at zero, not ready, so the first takes about ten minutes of play.

- **Gold Star.** First spawn 1.0 s after the level intro. Then one spawn
  every `max(0.5, 2.5 - 0.05 x level)` seconds while fewer than 5 are on
  screen and the level goal is not reached. Level goal: 10 Gold Stars.
- **Spawn table.** Every 20 s of active play on a normal level is one
  turn. An item rolls when it has reached its first level, its cooldown
  has passed, it is not queued or on the field and its own rule holds
  (Bullet and Ammo Storage need a magazine with room). Its chance is
  `min(1, 0.20 + recovery / 100 x misses)`. At most 2 winners appear
  per turn, rarest first; the others count as misses. Each appears at a
  random moment in the first 75 % of the turn.

  | Item         | Rarity | From level | Cooldown | Recovery |
  | ------------ | ------ | ---------- | -------- | -------- |
  | Green Star   | 2      | 4          | 40 s     | 13.3     |
  | Blue Star    | 3      | 6          | 75 s     | 7.5      |
  | Bullet       | 4      | 61         | 133 s    | 4        |
  | Ammo Storage | 6      | 61         | 265 s    | 2        |
  | Red Rocket   | 7      | 13         | 350 s    | 1.7      |
  | Santa Life   | 8      | 13         | 450 s    | 1.2      |

  The Santa Life gives one life like the Red Rocket, but only while the Santa
  season runs (`docs/events/santa-season-2026.md`).

- **Clocks.** Cooldowns run on active play and carry across levels. Every
  appearance restarts the item's cooldown, except a boss's defeat drop.
- **Purple Star.** From level 10, on every 10th combo, at most one on
  screen and two per level. One earned with the pickup that reaches the
  level goal appears at the start of the next normal level instead.
- **StarBlaster.** Section 3.2 of `docs/endless-evolution-design.md`.
- **Clear sweep.** When the goal is reached, pickups still on the field
  are collected for the player, except Gold Stars; a Purple Star waits
  for the next normal level.

### 7.2 Spawn rules on boss levels

- No Gold Stars and no spawn table rolls.
- **Azure Bomb.** 3 spawn together every 5.0 s from the end of the boss
  intro. Each is at least 160 px from the boss, 120 px from the player, and
  outside active hazards. They fade in over 0.4 s.
- **Green Star.** One every 25 s, life 8 s.
- **Blue Star.** From phase 2, one every 40 s, life 8 s.
- **Radar.** When unlocked, shows each bomb position 3 s (5 s with Extended
  Power) before it spawns.
- **Defeat drop.** Every boss drops a Red Rocket. In Survival Mode it
  drops a Welding Set while the hull is damaged, otherwise a Bullet Pack
  (v0.33.0). At the end of the 3.0 s defeat phase, pickups still on
  the field are collected for the player, except Azure Bombs.

### 7.3 Effects

- **Freeze (Green Star).** All regular enemies and enemy projectiles stop for
  3.0 s. Active beams cancel. Frozen enemies are harmless to touch. Bosses
  are not frozen: they move and attack at 50% speed for 3.0 s and their
  in-flight projectiles freeze.
- **Purple Star.** Kills every regular enemy on screen (kill score applies)
  and clears enemy projectiles. Respawns pause for 3.0 s.
- **Azure Bomb.** Deals `boss.bombDamage` (x2 inside a vulnerability window).

## 8. Power-ups

### 8.1 State machine

```text
Locked --(boss reward)--> Ready --(key)--> Active --(time)--> Cooldown
  ^                                                              |
  +------------------------- (new run) --------------------------+
Cooldown --(time)--> Ready
```

Radar has a separate path: `Locked -> Passive`, active automatically on boss
levels. Star Power has no Locked state: it is granted by Blue Stars only.

### 8.2 Catalogue

| Power-up   | Unlock | Trigger    | Duration | Cooldown | HUD icon          |
| ---------- | ------ | ---------- | -------- | -------- | ----------------- |
| Star Power | Always | Blue Star  | 10 s     | -        | hud-player-star-  |
| Radar      | Boss 1 | Boss level | Fight    | -        | hud-player-radar  |
| Shield     | Boss 2 | Q          | 10 s     | 30 s     | hud-player-shield |
| Ion Pulse  | Boss 3 | E          | 0.75 s   | 25 s     | hud-player-ion-   |
| Extended   | Boss 4 | Passive    | Run      | -        | none              |
| Survival   | Boss 5 | End modal  | -        | -        | hud-player-end-   |

HUD icon names are truncated in the table; the files are
`hud-player-star-power.svg`, `hud-player-ion-pulse.svg` and
`hud-player-endless-mode.svg`.

### 8.3 Star Power

- Player ignores hits. Touching a regular enemy kills it (+5 bonus).
- Touching a boss deals 3 x `bombDamage`, ends Star Power at once and knocks
  the player back 160 px.
- Visual: blue glow. The HUD icon blinks at 2 Hz for the first 3 s and the
  last 3 s.

### 8.4 Shield

- Absorbs every hit while active; projectiles touching the shield are
  destroyed.
- Enemies touching the shield are knocked back 140 px and frozen 2 s.
- Bosses touching the shield knock the player back 100 px; no damage either
  way.
- Visual: green bubble, radius 36 px, pulsing.

### 8.5 Ion Pulse

- A ring expands from the player to 225 px over 0.75 s.
- Each regular enemy the ring passes takes 10 damage (one hit per pulse).
- Enemy projectiles and missiles the ring passes are destroyed.
- A boss the ring touches takes 3 x `bombDamage` and is pushed out of the
  ring radius.
- Player glows white for 3 s after use.

### 8.6 Extended Power (Boss 4 reward)

| Stat               | Base   | Extended |
| ------------------ | ------ | -------- |
| Shield duration    | 10 s   | 15 s     |
| Shield cooldown    | 30 s   | 25 s     |
| Shield freeze      | 2 s    | 3 s      |
| Ion Pulse radius   | 225 px | 300 px   |
| Ion Pulse damage   | 10     | 20       |
| Ion Pulse cooldown | 25 s   | 20 s     |
| Radar warning      | 3 s    | 5 s      |

### 8.7 Interaction priority

When a hazard touches the player, resolve in this order and stop at the first
match:

1. Star Power active: hazard is an enemy, kill it; a projectile is ignored.
2. Shield active: absorb, apply knockback and freeze.
3. Invulnerable: ignore.
4. Otherwise: lose 1 life, start invulnerability.

## 9. Enemies

### 9.1 Archetypes and variants

Four archetypes, four variants each (16 enemy types). Variants are colour
coded and also carry a non-colour cue (1 to 4 pips on the hull) for colour
vision deficiency.

| Variant | Colour    | Pips | Role                              |
| ------- | --------- | ---- | --------------------------------- |
| Teal    | `#20b2aa` | 1    | Basic, predictable                |
| Silver  | `#c0c0c0` | 2    | Tank: more HP, slower, alternates |
| Blue    | `#1e90ff` | 3    | Elite: predicts, pressures        |
| Pink    | `#ff69b4` | 4    | Master: flanks, high tempo        |

| Archetype    | Debut | Attack                       | Sprite prefix         |
| ------------ | ----- | ---------------------------- | --------------------- |
| Rammer       | 1-3   | Telegraphed charge (contact) | `enemy-rammer-`       |
| Shooter      | 4-6   | Burst volley                 | `enemy-shooter-`      |
| Beam Shooter | 8-10  | Telegraphed beam             | `enemy-beam-shooter-` |
| Destroyer    | 12-14 | Burst or beam (weighted)     | `enemy-destroyer-`    |

Each colour is one act of the campaign (Section 11.1) and introduces all
four archetypes in the order above. A type's index (1 to 16) is its
introduction order: Teal Rammer 1, Teal Shooter 2, Teal Beam 3, Teal
Destroyer 4, Silver Rammer 5, and so on to Pink Destroyer 16. Type ranges
elsewhere in this document (levels 61 to 74, summons, Survival weights) use
this index.

### 9.2 AI building blocks

Enemies are composed from three reusable parts. This is what makes the 16
types cheap to build and tune.

#### Movement behaviours

| Id                 | Description                                       |
| ------------------ | ------------------------------------------------- |
| wander             | Random heading changes every 1.5-3 s, wall bounce |
| alternatingPursuit | Pursue at x1.5 or x0.7 speed, toggles 1.5-3 s     |
| pressurePursuit    | Close to 160-220 px, never retreats               |
| flank              | Takes an angle slot around the player (9.3)       |
| strafe             | Holds range band, moves perpendicular to player   |
| orbit              | Circles the player inside the range band          |
| figureEight        | Lissajous path around the player, 4 s period      |
| blindSpot          | Seeks the side opposite the player's velocity     |
| interceptPosition  | Positions on the player's predicted escape line   |

#### Aim levels

| Id              | Rule                                               |
| --------------- | -------------------------------------------------- |
| current         | Aim at the player's current position               |
| lead            | Aim at position + velocity x 0.25 s                |
| intercept       | Solve the intercept for projectile speed           |
| interceptBiased | Intercept, then bias 15 deg toward the escape side |

#### Attack state machine (all archetypes)

```text
Idle --(cooldown done and token granted)--> Windup (telegraph)
Windup --> Active (charge, volley or beam) --> Recover --> Idle
```

### 9.3 Director: attack tokens and angle slots

- **Attack tokens.** At most N enemies can be in Windup or Active at once.
  An enemy whose cooldown is ready waits for a token (re-check every
  0.25 s). Tokens are released 0.3 s after Active ends.
  Tokens per tier are listed in Section 11.1 (2 to 4, rising across the
  acts); levels 61 to 74: 4, Survival: 5 (6 from level 100).
- **Angle slots.** Flank and interceptPosition enemies reserve one of 8
  slots around the player, so groups spread out and cut escape routes
  instead of stacking. This implements the drafts' "coordination" without
  per-enemy pathfinding.

### 9.4 Stat tables

Columns: HP, speed (px/s), size (px), points, movement, aim. Attack columns
follow per archetype. HP is counted in tenths of a hit (since v0.10.0): one
hit removes 10 HP, so 10, 20 and 30 HP mean one, two and three hits.

**Rammers** (attack: charge)

| Variant | Lv    | HP  | Spd | Size | Pts | Move               | Aim       |
| ------- | ----- | --- | --- | ---- | --- | ------------------ | --------- |
| Teal    | 1-3   | 10  | 90  | 45   | 10  | wander             | current   |
| Silver  | 4-6   | 20  | 80  | 48   | 12  | alternatingPursuit | lead      |
| Blue    | 8-10  | 10  | 120 | 45   | 15  | pressurePursuit    | intercept |
| Pink    | 12-14 | 10  | 140 | 45   | 18  | flank              | intBiased |

| Variant | Windup | Charge spd | Distance | Steer   | Cooldown |
| ------- | ------ | ---------- | -------- | ------- | -------- |
| Teal    | 0.8 s  | 260        | 220 px   | 0       | 5.0 s    |
| Silver  | 0.7 s  | 280        | 240 px   | 0       | 6.0 s    |
| Blue    | 0.6 s  | 320        | 260 px   | 90 d/s  | 3.5 s    |
| Pink    | 0.5 s  | 360        | 300 px   | 120 d/s | 2.0 s    |

Windup telegraph: the rammer stops, flashes its outline and draws a fading
line along the charge direction.

**Shooters** (attack: burst volley)

| Variant | Lv    | HP  | Spd | Size | Pts | Move        | Aim       |
| ------- | ----- | --- | --- | ---- | --- | ----------- | --------- |
| Teal    | 16-18 | 10  | 90  | 45   | 25  | strafe      | current   |
| Silver  | 19-21 | 20  | 75  | 48   | 28  | orbit       | lead      |
| Blue    | 23-25 | 10  | 110 | 45   | 32  | figureEight | intercept |
| Pink    | 27-29 | 10  | 130 | 45   | 35  | flank       | intBiased |

| Variant | Band (px) | Shots | Spread | Proj spd | Windup | Cooldown |
| ------- | --------- | ----- | ------ | -------- | ------ | -------- |
| Teal    | 260-360   | 1     | 0 deg  | 240      | 0.5 s  | 4.5 s    |
| Silver  | 240-340   | 2     | 15 deg | 260      | 0.5 s  | 4.5 s    |
| Blue    | 200-380   | 3     | 30 deg | 300      | 0.4 s  | 2.6 s    |
| Pink    | 220-320   | 5     | 45 deg | 340      | 0.4 s  | 1.8 s    |

Projectile: `projectile-burst.svg`, radius 8 px, range 800 px.

**Beam Shooters** (attack: beam)

| Variant | Lv    | HP  | Spd | Size | Pts | Move              | Aim       |
| ------- | ----- | --- | --- | ---- | --- | ----------------- | --------- |
| Teal    | 31-33 | 10  | 70  | 45   | 40  | strafe            | current   |
| Silver  | 34-36 | 20  | 60  | 48   | 45  | blindSpot         | lead      |
| Blue    | 38-40 | 10  | 90  | 45   | 50  | interceptPosition | intercept |
| Pink    | 42-44 | 10  | 110 | 45   | 55  | flank             | intBiased |

| Variant | Band (px) | Telegraph | Active | Sweep  | Track  | Cooldown |
| ------- | --------- | --------- | ------ | ------ | ------ | -------- |
| Teal    | 180-250   | 0.8 s     | 1.4 s  | 30 deg | 0 d/s  | 4.2 s    |
| Silver  | 180-250   | 0.7 s     | 1.1 s  | 0      | 20 d/s | 5.0 s    |
| Blue    | 180-250   | 0.6 s     | 1.6 s  | 0      | 30 d/s | 3.0 s    |
| Pink    | 180-240   | 0.5 s     | 1.9 s  | 0      | 38 d/s | 2.2 s    |

Beam: length 300 px, width 6 px (hit width 10 px). Telegraph is a thin
dashed line at the start angle. Teal sweeps left-right across 30 deg; the
others track the player at the listed angular speed (Section 15, F3).

**Destroyers** (attack: burst or beam)

| Variant | Lv    | HP  | Spd | Size | Pts | Move              | Burst % |
| ------- | ----- | --- | --- | ---- | --- | ----------------- | ------- |
| Teal    | 46-48 | 20  | 50  | 53   | 60  | pressurePursuit   | 70      |
| Silver  | 49-51 | 30  | 40  | 56   | 65  | blindSpot         | 60      |
| Blue    | 53-55 | 20  | 65  | 53   | 70  | interceptPosition | 40      |
| Pink    | 57-59 | 20  | 90  | 53   | 75  | flank             | 30      |

A Destroyer uses the burst and beam parameters of the Shooter and Beam
Shooter of the same variant, with one shared cooldown: Teal 3.6 s, Silver
4.5 s, Blue 2.6 s, Pink 1.8 s. Keep-away band 200-250 px.

### 9.5 Spawning and respawning

- Enemies of a level spawn during the intro, staggered 0.3 s apart, each
  behind a 1.0 s portal telegraph (`enemy-spawn` sound).
- A killed enemy respawns as the same type 4.0 s later, with the same
  telegraph and spawn safety rules. Population therefore stays constant.
- When the level is cleared, all enemies dissolve without score.

## 10. Projectiles and hazards

| Id         | Owner          | Shape       | Speed   | Notes                |
| ---------- | -------------- | ----------- | ------- | -------------------- |
| burst      | Shooter, Destr | Circle r8   | 240-340 | Straight             |
| beam       | Beam, Destr    | Segment     | -       | Tele, track or sweep |
| meteor     | Boss 1, 5      | Circle r12  | 180     | Straight             |
| bigMeteor  | Boss 1, 5      | Circle r22  | 120     | Splits in 3 at 2.5 s |
| orbital    | Boss 1         | Column w70  | -       | Aim 1.2 s, on 0.5 s  |
| skull      | Boss 2, 5      | Circle r12  | 140-170 | Ring or spiral       |
| sweepBeam  | Boss 2         | Full width  | 160     | Moves down, one gap  |
| rotLaser   | Boss 3         | Segment 400 | 30-50 d | Arms rotate          |
| missile    | Boss 3         | Circle r10  | 200     | Homing 90 d/s, 6 s   |
| laserGrid  | Boss 3         | Lanes       | -       | Tele 1.2 s, on 2.5 s |
| toxicCloud | Boss 4         | Circle r90  | -       | Tele 1.0 s, 6 s      |
| acidDrop   | Boss 4         | Circle r30  | -       | Marker 1.0 s, impact |
| tentacle   | Boss 5         | Lane w80    | -       | Tele 0.9 s, on 0.4 s |
| cosmicRay  | Boss 5         | Segment 900 | 35 d/s  | Tracking 4 s         |
| voidBlast  | Boss 5         | Circle r320 | -       | Charge 2.0 s         |
| blackHole  | Boss 5         | Field r260  | -       | Pull up to 120 px/s  |

Projectiles despawn on leaving the arena, on lifetime end, on Shield contact,
on Ion Pulse contact or on Purple Star. Missiles and big meteors explode on
walls. The enemy projectile pool is capped at 160; reaching the cap is a
design bug, logged as a warning.

The beam showcase draft is the visual reference: "enemy sustained beam" for
Beam Shooters, "instant beam" for the Orbital Strike column, "growing beam"
for the Cosmic Ray, "continuous energy beam" for Rotating Lasers.

## 11. Level progression

### 11.1 Level table

The campaign runs in four colour acts. Each act showcases one new
archetype every 3 or 4 levels, in the order Rammer, Shooter, Beam Shooter,
Destroyer, so a new player meets every attack kind before the first boss.
Later acts bring the same archetypes back in tougher colours with new
movement (Section 9.1).

The levels of a tier are its new type's `levels` in `data/enemies.json`;
the tier itself (`data/progression.json` `tiers`) gives only the type,
the counts per level and the attack tokens. The game rejects data in
which the tiers leave a gap or overlap outside the boss levels (v0.32.0).

| Levels | Act      | New type         | Counts per level | Tokens | Boss |
| ------ | -------- | ---------------- | ---------------- | ------ | ---- |
| 1-3    | 1 Teal   | Teal Rammer      | 3, 6, 10         | 2      |      |
| 4-6    | 1 Teal   | Teal Shooter     | 3, 6, 10         | 2      |      |
| 8-10   | 1 Teal   | Teal Beam        | 3, 6, 10         | 2      |      |
| 12-14  | 1 Teal   | Teal Destroyer   | 3, 6, 10         | 3      |      |
| 15     | Boss     | -                | -                | 1      | B1   |
| 16-18  | 2 Silver | Silver Rammer    | 3, 6, 10         | 2      |      |
| 19-21  | 2 Silver | Silver Shooter   | 3, 6, 10         | 3      |      |
| 23-25  | 2 Silver | Silver Beam      | 3, 6, 10         | 3      |      |
| 27-29  | 2 Silver | Silver Destroyer | 3, 6, 10         | 3      |      |
| 30     | Boss     | -                | -                | 1      | B2   |
| 31-33  | 3 Blue   | Blue Rammer      | 3, 6, 10         | 3      |      |
| 34-36  | 3 Blue   | Blue Shooter     | 3, 6, 10         | 3      |      |
| 38-40  | 3 Blue   | Blue Beam        | 3, 6, 10         | 3      |      |
| 42-44  | 3 Blue   | Blue Destroyer   | 3, 6, 10         | 4      |      |
| 45     | Boss     | -                | -                | 1      | B3   |
| 46-48  | 4 Pink   | Pink Rammer      | 3, 6, 10         | 3      |      |
| 49-51  | 4 Pink   | Pink Shooter     | 3, 6, 10         | 4      |      |
| 53-55  | 4 Pink   | Pink Beam        | 3, 5, 7          | 3      |      |
| 57-59  | 4 Pink   | Pink Destroyer   | 3, 6, 8          | 3      |      |
| 60     | Boss     | -                | -                | 1      | B4   |
| 61-74  | Mixed    | Types 5-16       | See 11.3         | 4      |      |
| 75     | Boss     | -                | -                | 1      | B5   |
| 76+    | Survival | All              | Section 13       | 5, 6   | 15k  |

### 11.2 Composition rule (levels 1 to 59)

Within a tier, the count is split between the new type and the four types
introduced just before it, whatever their archetype:

- Levels 1 to 3: 100% Teal Rammer.
- Every later tier: 70% new type, 30% cycling through the previous four
  introduced types (fewer in act 1), starting at a seeded position. Round
  the new type up; at least one enemy of the new type.

Example, level 20 (Silver Shooter tier, count 6): 5 Silver Shooters and 1
of Teal Shooter, Teal Beam, Teal Destroyer or Silver Rammer.

**Two groups** (owner, 2026-12-29; v0.130.0): a campaign level of 5 enemies or
more sends half of them at the start and the other half after 20 seconds of
play, in the same mix (`groups` in `data/progression.json`). Of 10 enemies, 5
come at once. Levels of 3 enemies, Survival and Santa Adventure are unchanged.

### 11.3 Levels 61 to 74

Counts: 6, 7, 8, 9, 10, 11, 12, 13, 14, 14, 15, 16
(levels 66 and 71 are mini bosses).

Type weights shift from lower to higher tiers across the band. For level
`L`, let `t = (L - 61) / 13` (0 to 1). Weight per type `k` in 5..16
(Silver 5-8, Blue 9-12, Pink 13-16):

```text
weight(k) = 1 + 3 * t * ((k - 5) / 11) + 3 * (1 - t) * ((16 - k) / 11)
```

Early in the band Silver types dominate; by level 74 Pink types dominate.

### 11.4 Level flow

| Phase       | Duration   | Rules                                     |
| ----------- | ---------- | ----------------------------------------- |
| Intro       | 1.5 s      | Banner "Level N", player invulnerable     |
| Active      | Until goal | 10 Gold Stars collected                   |
| Clear       | 2.0 s      | Enemies dissolve, bonuses, level-up sound |
| Boss intro  | 2.5 s      | Name card, music change, invulnerable     |
| Boss fight  | Until HP 0 | Section 12                                |
| Boss defeat | 3.0 s      | Explosion, reward card, Red Rocket drop   |

Remaining collectables vanish at Clear without effect.

### 11.5 Cut scenes

Full-page scenes of about 5 seconds (owner, 2026-12-26). Futuristic plays the
films of the owner; Modern and Retro draw the same scenes on a canvas
(`js/modules/scenes/`).

| Scene        | When                                                      |
| ------------ | --------------------------------------------------------- |
| Main intro   | Before a new campaign or a new Survival run               |
| Boss intro   | A boss arrives; several bosses one after the other        |
| Defeat intro | A boss has 5 % of its HP or less (`bossRules.critical`)   |
| Defeat       | A boss dies, each boss its own                            |
| Game over    | The last life is lost; not in Santa Adventure             |
| Victory      | The campaign is won                                       |

Before the start screen one more film plays, the same for every style (owner,
2026-12-26): a battle that turns from Futuristic into Modern and Retro, with the
logo (`js/modules/scenes/opening.ts`, 8 seconds, no sound). It plays once
until the game is closed, not after a run or when the page loads again. An
upright phone is asked to turn first, and the film waits for that. Any key, click,
tap or gamepad button ends it at once. It stays away when "Cut scenes" is off,
with Reduce motion, and behind a link from an email; the same wish of the system
counts while the player has saved no settings. When it does not start within
2.5 s, the start screen shows.

- The simulation does not step while a scene plays, so a scene changes no
  outcome and no fairness rule.
- Any key, click, tap or gamepad button ends a scene. The first 0.7 s ignore
  presses, which belong to the fight before.
- A hit that takes a boss from above 5 % to 0 plays the defeat intro and then
  the defeat, about 10 seconds together (owner, 2026-12-27).
- "Cut scenes" in Settings (on at first) and Reduce motion switch them off. Then,
  and when a film does not start within 2.5 s, the short boss scenes of the
  phases above show as before.

### 11.6 Mini bosses of the campaign

Ten levels are small boss fights (owner, 2026-12-28; v0.123.0), so that every
stretch of ordinary levels is three long. Numbers: `data/mini-bosses.json`
(schema in `js/modules/config/mini-boss-schema.ts`). The first of a kind comes
alone, the second as a pair.

| Level | Mini boss          | Bombs | Points | The next level starts with  |
| ----- | ------------------ | ----- | ------ | --------------------------- |
| 7     | 1 Meteor Commander | 12    | 130    | Star Power 10 s             |
| 11    | 2 Meteor Commander | 9     | 85     | 2 Purple Stars, 15 s apart  |
| 22    | 1 Skull Reaper     | 12    | 280    | Star Power 10 s, Green Star |
| 26    | 2 Skull Reaper     | 9     | 160    | Shield, that level only     |
| 37    | 1 The Machine      | 14    | 430    | Star Power 15 s             |
| 41    | 2 The Machine      | 10    | 235    | Ion Pulse, that level only  |
| 52    | 1 Biohazard Titan  | 16    | 580    | Red Rocket                  |
| 56    | 2 Biohazard Titan  | 12    | 310    | Extended Power, that level  |
| 66    | 1 Cosmic Horror    | 20    | 720    | StarBlaster, full magazine  |
| 71    | 2 Cosmic Horror    | 15    | 385    | Red Rocket, full magazine   |

Bombs and points are for each boss.

- **The fight** is that of Section 12: no Gold Stars, Azure Bombs do the damage.
  A mini boss is 60 % of the size of its boss, has no phases, no weak moment and
  no last stand, and there are no films. A short card names it and its skill.
- **One skill each**, drawn at random with the seed of the run. A pair has two
  different ones, and neither is the skill of the single mini boss before it.
  Mini Cosmic Horrors do not get `realityWarp`, `blackHole` or `summon`. The
  pace is that of phase 1 for the first two bosses, phase 2 for the next two
  and phase 3 for the last (`phase`).
- **Pause:** 1.6 times that of the boss between two attacks (`campaignRest`,
  v1.1.5), because the only skill comes again and again.
- **Taking turns.** The two of a pair never use their skills at the same time,
  and 1.5 s pass between them. When their ways cross, one flies around the
  other.
- **The target mark.** Of a pair only the marked one takes damage, from every
  source. The mark is drawn again every 10 s and may stay where it is. A dashed
  ring shows the next one for the last second. When one falls, the other keeps
  the mark.
- **Rewards** come when play starts on the next level. A power that is lent goes
  away with that level; its boss still unlocks it for good. A saved run keeps
  the reward of the level it starts on.
- They do not count as boss victories for achievements and statistics, drop no
  Red Rocket of their own, and give the points of the enemies they replace.
- The campaign is saved after them as after a boss (`docs/accounts-design.md`).

## 12. Bosses

### 12.1 Common framework

- **HP and bomb damage.** Each boss has HP and a `bombDamage`. Damage
  sources: Azure Bomb (1 x bombDamage), Ion Pulse (3 x), Star Power contact
  (3 x), Cosmic Horror eyes (Section 12.6).
- **Phases.** Phase 2 at 66% HP, phase 3 at 33%. A transition lasts 1.5 s:
  boss invulnerable, boss projectiles cleared, screen shake, roar.
- **Phase scaling.** Each phase has a cooldown scale and a telegraph scale.
  Telegraphs never go below 0.4 s.
- **Attack scheduler.** Weighted random from the phase table, never the same
  attack three times in a row while it has another, minimum gap = base
  cooldown x phase scale. A mini boss has one attack and repeats it.
- **Vulnerability windows.** During a window all boss damage is doubled. The
  boss shows a glowing core and the HUD bar pulses.
- **Enrage.** After 180 s (300 s for Cosmic Horror) cooldowns scale by 0.7.
- **Contact.** Touching a boss costs a life (see 8.3 and 8.4 for powers).
- **Movement.** Bosses stay inside the arena. After a wall bounce, speed
  rises x1.5 for 3 s (GDD v1 rule).
- **Radar.** Active on boss levels once unlocked (from level 30).
- **No regular spawns.** Only summons (Boss 4 and 5) add enemies; summons do
  not respawn and are capped at 6 alive.
- **Time-to-kill check.** At 50% bomb collection, each boss must be
  killable within 6 minutes by bombs alone (Section 15, F9).

| Boss             | Lv  | HP   | Bomb dmg | Hits | Size | Reward         |
| ---------------- | --- | ---- | -------- | ---- | ---- | -------------- |
| Meteor Commander | 15  | 200  | 10       | 20   | 96   | Radar          |
| Skull Reaper     | 30  | 500  | 10       | 50   | 100  | Shield         |
| The Machine      | 45  | 1000 | 20       | 50   | 120  | Ion Pulse      |
| Biohazard Titan  | 60  | 2000 | 30       | 67   | 130  | Extended Power |
| Cosmic Horror    | 75  | 5000 | 50       | 100  | 160  | Survival Mode  |

"Hits" is bombs needed without vulnerability windows.

### 12.2 Boss 1: Meteor Commander (level 15)

Teaches: reading projectile spreads and a telegraphed strike.

- Movement: horizontal patrol in the top 35% of the arena at 70 px/s.
- Base cooldown: 2.0 s. Phase scales: cooldown 1.0 / 0.75 / 0.5, telegraph
  1.0 / 0.85 / 0.7.

| Attack         | Phases | Weights  | Spec                                  |
| -------------- | ------ | -------- | ------------------------------------- |
| Meteor Spread  | 1-3    | 60/40/35 | Radial meteors 5 / 8 / 12, glow 0.8 s |
| Orbital Strike | 1-3    | 40/30/30 | Reticle 1.2 s, lock 0.4 s, beam       |
| Big Meteor     | 2-3    | -/30/35  | At player, splits in 3 after 2.5 s    |

- Vulnerability: 4 s after each Orbital Strike.

### 12.3 Boss 2: Skull Reaper (level 30)

Teaches: rings, spirals and moving through a gap.

- Movement: dashes to random points in the top 60% at 260 px/s, rests 1.2 s.
- Base cooldown: 4.0 s. Phase scales: cooldown 1.0 / 0.75 / 0.5.

| Attack        | Phases | Weights  | Spec                                  |
| ------------- | ------ | -------- | ------------------------------------- |
| Skull Barrage | 1-3    | 50/35/30 | Ring of 4 / 6 / 8 skulls, 170 px/s    |
| Reaper Sweep  | 1-3    | 50/35/35 | Beam sweeps top to bottom, 140 px gap |
| Death Spiral  | 2-3    | -/30/35  | 2 arms, 120 d/s, 8 skulls/s, 3 s      |

- Reaper Sweep: the gap position is telegraphed 1.0 s before the beam moves.
- Vulnerability: 3 s after each Reaper Sweep.

### 12.4 Boss 3: The Machine (level 45)

Teaches: rotating geometry, homing threats and lane reading.

- Movement: relocates between 3 anchors (left, centre, right, upper half)
  every 8 to 12 s. Stationary while lasers are active.
- Base cooldown: 3.0 s. Phase scales: cooldown 1.0 / 0.8 / 0.6.

| Attack          | Phases | Weights  | Spec                                  |
| --------------- | ------ | -------- | ------------------------------------- |
| Rotating Lasers | 1-3    | 45/35/35 | 3 / 4 / 6 arms, 30 / 40 / 50 d/s, 4 s |
| Missile Barrage | 1-3    | 55/35/30 | 3 / 4 / 6 homing missiles             |
| Laser Grid      | 2-3    | -/30/35  | 3 / 4 lanes, at least one 160 px gap  |

- Rotating Lasers telegraph: arms drawn dashed for 1.0 s before firing.
- Vulnerability: core exposed 4 s after Rotating Lasers end.
- Missiles can be destroyed by Shield and Ion Pulse.

### 12.5 Boss 4: Biohazard Titan (level 60)

Teaches: area denial and managing adds.

- Movement: slow pursuit at 50 px/s, keeps at least 250 px from the player.
- Base cooldown: 3.5 s. Phase scales: cooldown 1.0 / 0.8 / 0.6.
  Summon has its own 12 s cooldown.

| Attack       | Phases | Weights  | Spec                                      |
| ------------ | ------ | -------- | ----------------------------------------- |
| Summon       | 1-3    | own cd   | 2 / 3 / 5 enemies, types 1-2 / 1-6 / 3-8  |
| Toxic Clouds | 1-3    | 55/45/40 | 2 / 3 / 4 clouds, r90, linger 6 s         |
| Acid Rain    | 1-3    | 45/55/60 | 12 / 16 / 20 drops in 3 waves, 1.0 s mark |

- Vulnerability: heart exposed during Acid Rain.

### 12.6 Boss 5: Cosmic Horror (level 75, mega boss)

Tests: everything. Combined arsenal of the earlier bosses.

- Movement: teleports between 5 anchors every 10 s (0.8 s fade telegraph).
- Colour cycles teal, silver, blue, pink.
- Base cooldown: 2.5 s. Phase scales: cooldown 1.0 / 0.8 / 0.6.

| Attack        | Phases | Spec                                           |
| ------------- | ------ | ---------------------------------------------- |
| Tentacle Whip | 1-3    | 2 / 3 / 4 edge lanes, tele 0.9 s, on 0.4 s     |
| Cosmic Ray    | 1-3    | Tracking beam 4 s, 35 d/s, tele 1.0 s          |
| Void Blast    | 1-3    | Charge 2.0 s, r320 around boss, safe outside   |
| Meteor Spread | 2-3    | As Boss 1 phase 2                              |
| Black Hole    | 2-3    | Well 6 s, pull up to 120 px/s, spawns 3 eyes   |
| Summon        | 2-3    | 2 enemies of types 5-16, 15 s own cooldown     |
| Skull Barrage | 3      | As Boss 2 phase 3                              |
| Reality Warp  | 3      | 4 s inverted controls, 1.0 s countdown overlay |

Weights: phase 1 equal; phase 2 and 3 equal across available attacks except
Reality Warp (weight 0.5, never twice within 30 s).

- **Eyes.** During Black Hole, 3 eyes appear around the boss for 6 s. Eyes do
  not hurt. Touching an eye closes it and deals 2 x bombDamage (10).
- **Reality Warp accessibility.** With "Disable control inversion" on, the
  attack shows its visual distortion only (Section 16).
- **Defeat.** Victory sequence, `ui-final-theme`, The End modal with
  Restart and Survival buttons.

## 13. Survival mode

- Called Endless Mode until v0.67.0 (owner, 2026-12-24). Code, data files,
  saves, boards and the API keep the id `endless`.
- Needs an account (owner, 2026-12-24). A guest who chooses it is asked to
  sign up or sign in, also after winning the campaign; the victory is saved
  first. The Worker refuses Survival runs and scores without a session.
- Entered from The End modal, or from the intro at any time. A player who
  has not finished the campaign may opt out of it (owner, 2026-12-24): a
  dialog says that the run opens without the bonus perk. Such a run leaves
  the campaign map as it was, and gives neither the Ace tier nor its rank.
- Starts at level 76 with every power-up and Extended Power.
- Let `e = level - 75`.

| Parameter           | Formula                                         |
| ------------------- | ----------------------------------------------- |
| Population          | `min(16, 8 + floor((e - 1) / 4))`               |
| Type pool           | All 16 types, weights rise with tier            |
| Speed multiplier    | `min(1.4, 1 + 0.008 * e)`                       |
| Cooldown multiplier | `max(0.65, 1 - 0.007 * e)`                      |
| Enemy HP multiplier | `1 + 0.04 * min(e, 50) + 0.02 * max(0, e - 50)` |
| Attack tokens       | 5, then 6 from level 100                        |
| Kill score          | `points * (1 + 0.02 * e)`                       |

Big bosses every 15 levels (90, 105, 120, ...):

- Order Boss 1 to Boss 5, then random from level 106.
- HP at level 90 for an average player (v1.1.5, `bossHull` in
  `data/progression.json`): Meteor Commander 450, Skull Reaper 600, The Machine
  800, Biohazard Titan 1,200, Cosmic Horror 1,500. The score of the player
  (13.4) makes it 0.7 to 1.6 times that (`bossHullByScore`) and its attacks
  0.85 to 1.3 times as frequent (`bossPaceByScore`), for big and mini ones.
  After level 90, HP grows by the enemy HP multiplier above and attack cooldowns
  (divided by 1.5 at level 90) shrink by the cooldown multiplier, both relative
  to level 90. Rounded up to whole bomb hits.
- An Azure Bomb removes 4% of it (v1.1.5, 10% before; `azureBombBossShare` in
  `data/endless.json`). Three bombs come every 5 s, and they did 89 to 97% of
  the damage, so the hull hardly mattered.
- One big boss up to level 150; up to three at once from level 165, four from
  210 and five from 255 (`bossCounts` in `data/progression.json`). Section 13.4
  chooses them, and no two are of the same kind. Each gives its score when it falls;
  the level ends after the last (v0.62.0).
- Big bosses grant score and a perk choice (below); no rewards.
- **Perks.** The intro of level 76 (the bonus perk: only once the
  campaign is finished, while no perk is held) and every beaten big boss
  offer up to 3 perks below their `maxPicks` in `data/endless.json`
  (Salvager 5, Quartermaster 6, the others 4); with every perk at its cap,
  nothing is offered (v0.33.0).
- **Survival (v0.44.0).** No lives: a shield and a hull. The Shield
  power-up (key Q) switches the shield on: while it is active the shield
  absorbs hits by the rules of Section 20.4, and while it recharges the
  shield regenerates. With the power-up ready or recharging, hits go to
  the hull. Armour Plating and Shield Generators (Section 20.3) act on
  every hit. A destroyed hull ends the run. Since v0.45.0 the shield
  starts at 50 HP and 1 HP/s and grows with use through the Capacitor
  and Regulator (Section 20.3), so a fresh ship has 150 HP in all: it
  survives 10 enemy bullets up to sector 50, 7 at sector 100, and 3 boss
  contacts at sector 1 (the guards in `tests/unit/balance.test.ts`).

### 13.0 Mini boss levels of Survival

Every fifth level that has no big boss (80, 85, 95, 100, 110, 115, 125, ...) is
"Who's the boss" with mini bosses (owner, 2026-12-29; v0.124.0). They are those
of Section 11.6: 60 % of the size, one skill, no phases, no film, and only the
marked one takes damage. Numbers: `survival` in `data/mini-bosses.json`.

- **Which and how many** is chosen as for the big bosses of Section 13.4: the
  score of the player places the wanted threat between the weakest and the
  strongest possible group, and one of the three closest groups comes. A boss
  can come twice with different skills. At most one until level 85, two from
  95, three from 140, four from 185, five from 230 (`counts`).
- **Threat** of each boss with each skill (`threat`), measured again for v1.1.5
  on level 90 in 48 fights each, half with a quick and half with a slow (0.25 s)
  test pilot that shoot and take bombs with a new ship, which has no beam yet:
  0.523 times the square root of the mean damage taken, the scale that fits the
  big bosses flown in the same way. The first measurement was made while a mini
  boss stopped after two attacks.

| Boss             | Skill            | Threat |
| ---------------- | ---------------- | ------ |
| Meteor Commander | `meteorSpread`   | 8.5    |
| Meteor Commander | `orbitalStrike`  | 4.7    |
| Meteor Commander | `bigMeteor`      | 7.7    |
| Skull Reaper     | `skullBarrage`   | 7.6    |
| Skull Reaper     | `reaperSweep`    | 5.9    |
| Skull Reaper     | `deathSpiral`    | 13.9   |
| The Machine      | `rotatingLasers` | 4.2    |
| The Machine      | `missileBarrage` | 14.7   |
| The Machine      | `laserGrid`      | 7.6    |
| Biohazard Titan  | `summon`         | 6.8    |
| Biohazard Titan  | `toxicClouds`    | 11.0   |
| Biohazard Titan  | `acidRain`       | 2.6    |
| Cosmic Horror    | `tentacleWhip`   | 4.6    |
| Cosmic Horror    | `cosmicRay`      | 18.1   |
| Cosmic Horror    | `voidBlast`      | 3.8    |
| Cosmic Horror    | `meteorSpread`   | 8.4    |
| Cosmic Horror    | `skullBarrage`   | 9.4    |

- **Hull:** 60 % of that of the big boss on a boss level. StarBlaster, beam, Ion
  Pulse and Star Power damage it, as they do every boss of Survival; an Azure
  Bomb is extra and removes as much as from the big boss.
- **Taking turns:** at most half of them, rounded up, use their skills at once,
  and 1.5 s pass between two starts.
- **Escorts** come as on boss levels, from 165.
- **Points:** 100 for each point of threat (`pointsPerThreat`), so 260 to 1,810.
  A Welding Set or a Bullet Pack is left as after a big boss.
- **The next level starts with**, in turn: Star Power for 10 s, two Purple Stars
  15 s apart, a full magazine (`rewards`).
- No checkpoint and no perk; no boss victory for achievements and statistics.
- Without levels that follow the player (`active` off) and in Santa Adventure
  they do not come.

### 13.1 Survival checkpoints

The campaign (levels 1 to 75) has no continues: Game Over ends the run.
Once a run reaches Survival Mode, checkpoints apply:

- Checkpoints: level 76, and the level after each cleared big boss level
  (91, 106, 121, ...). A Survival run started from the intro starts at the
  level 76 checkpoint.
- On Game Over in Survival, the modal offers "Continue from level N" or
  "Finish run". Continuing restarts at the last checkpoint with a full hull,
  shield, magazine and energy cell, all power-ups, and the score the run had
  when it first reached that checkpoint.
- The start screen offers the same for the stored run (owner, 2026-12-29):
  "Back to the last checkpoint", once the run is past a checkpoint above level
  76. Only the latest one can be chosen; a saved game is the other way back.
- Neither a checkpoint nor a saved game sets upgrades back: the run goes on
  with the ship of today.
- Unlimited continues within the run ticket's 24 h validity.
- The run's leaderboard score is the highest score reached across all
  attempts. The entry also shows the number of continues used.
- The best attempt so far is saved as a pending run after every Game
  Over, so closing the tab instead of choosing still submits the run on
  the next launch.

### 13.2 Missions

Since v0.62.0 (owner, 2026-12-24) every Survival level asks for one mission.
Its goal grows with the level and has no upper limit
(`data/endless.json`, `missions`):

| Mission           | Goal                     | Level 76 | Grows by          |
| ----------------- | ------------------------ | -------- | ----------------- |
| Kill 'em all      | Kills of any kind        | 16       | 2 every 4 levels  |
| Hunt 'em down     | Kills of one enemy type  | 6        | 1 every 6 levels  |
| Stayin' alive     | Seconds to survive       | 60       | 5 every 10 levels |
| Keep 'em coming   | Waves to beat            | 3        | 1 every 25 levels |
| (its waves)       | Enemies in a wave        | 6        | 1 every 10 levels |
| Who's the boss    | Every boss of the level  | -        | see above         |

- Level 76 is always "Kill 'em all", and every boss level, big or mini, is
  "Who's the boss". Other levels draw one of the first four, never the one of
  the level before. No level ends by a time limit any more, except "Stayin' alive".
- "Hunt 'em down" fills 35 % of the enemy places with its target, and at least
  one; other kills give score but do not count.
- "Keep 'em coming" sends the next wave when the last one is destroyed and a
  pause of 15 s is over. At the start of the pause and every 5 s a Welding Set,
  Star Energy, a Bullet Pack and a Battery Pack appear, each only while it
  helps. There is no pause after the last wave. At most 16 enemies are on the
  field; the rest of a larger wave enters as they fall.
- The mission is named on a notice when the level starts and announced to
  screen readers. A saved run keeps its mission and target.

### 13.3 Threat and score of the player

Both are counted since v0.105.0. Only the levels of section 13.4 use them.
The numbers are `data/difficulty.json`.

- **Threat** of an enemy or a boss is five shares from 0 to 1 (hull, damage,
  pace, cunning, powers), each times its weight, times a factor for the kind.
  A share compares a ship with the strongest of its class. The damage of an
  enemy is what its attack deals each second if everything hits. Bosses change
  with each phase, so all their shares except the hull are set by hand.
- **Score of the player** runs from 0 to 1: how far the ship is upgraded, the
  levels cleared, and the form. Each cleared level moves the form by 0.4 toward
  its own mark, made of kills against hull lost, accuracy, hull kept and useful
  items picked up. The accuracy of a beam is the share of its time on a target.
- **Useful items** count little (weight 0.3; owner, 2026-12-29; v0.125.0): the
  share picked up before they vanish. An item the ship cannot use at that
  moment, such as a bullet with a full magazine, does not count; nor does an
  Azure Bomb, as shooting a boss is as good, nor what a clear sweeps in.
- A run starts with a form of 0.5. Before the player has finished the campaign
  it starts at 0.25, so the first levels are easier (`pilot.newcomerStart`).
- The form is saved with the run; an older save starts at 0.5. Campaign and
  Santa Adventure do not move it. A lost level counts too, once the player
  continues.

### 13.4 Levels that follow the player

Built in v0.107.0 and switched on in v0.109.0 (`active` in
`data/difficulty.json`). The owner approved the numbers on 2026-12-28. Admins
publish other numbers from the Sandbox (v0.108.0); a run takes them from its next
level. Santa Adventure and the campaign do not use this section.

- **Enemies.** A level keeps its mission, goal and number of ships. Its budget
  is 4 + 34 n / (n + 12) + 30 x score, between 8 and 60, where n is 1 on level
  76. Single ships are traded for stronger or weaker kinds until their threat
  meets it. Rammers with beams cost 8 % more, bursts with beams 5 %. The target
  of a hunt stays.
- **Bosses.** Levels 90, 105, 120, 135 and 150 bring the five bosses alone, in
  the order of the campaign. From 165 on the score decides which bosses come and
  how many, up to the most of section 13.2 and never two of a kind.
- **Escorts.** Two ships from level 165, one more every 30 levels, at most six.
  They do not return, and the level ends with its bosses.
- **Reinforcements** in "Kill 'em all" and "Keep 'em coming": when 75 % and
  again when 90 % of the threat is down in under 55 % of the expected time (2 s
  for each point) and more than 65 % of the hull is left. They bring 25 to 35 %
  of the threat of a full field, with a warning. They do not return, and they
  wait while 16 enemies are on the field.
- **Points** for an enemy are its threat times 16.3, rounded to 5: from 20 for a
  teal rammer to 60 for a pink destroyer, and never more than the dearest enemy
  of the campaign (75). Bosses keep theirs.

### 13.5 Wingmen

Friendly ships in Survival only (owner, 2026-12-29; v0.131.0). Three
collectables call them; the numbers are in `data/wingmen.json`.

| Role      | Ships | Time | Weapons | What it does                          |
| --------- | ----- | ---- | ------- | ------------------------------------- |
| Berserker | 2     | 20 s | all     | attacks the strongest enemy           |
| Sentinel  | 2     | 20 s | blaster | covers the player, fires at the       |
|           |       |      |         | enemies nearest to the player         |
| Pirate    | 1     | 40 s | blaster | collects, avoids fire, defends itself |

- **Berserkers** break off when the laser is empty or overheated while the Ion
  Pulse cools down, or when the shield is under 10 %. They fly 340 px away,
  recharge (shield 20 % a second) and return with a full shield and laser.
- **Sentinels** stand 62 px from the player, on the side of the shot or the enemy
  that threatens the player most; the second takes the next threat from another
  side, or widens the wall.
- **Pirates** fly to the nearest item the player has a use for. What they
  collect goes to the player. They fire at enemies within 230 px.
- **Strength:** half of the player's shield, hull and damage; the blaster fires
  at 2/3 of the rate; the laser burns 3 s and recharges in 4 s, and an empty one
  overheats with a chance of 30 % for 6 s; the Ion Pulse has 60 % of the reach
  and a cooldown of 10 s.
- **Fair play:** enemy fire hits them as it hits the player, and they can be shot
  down. A shot they catch does not reach the player. Their kills count for the
  mission, but give no points, no progress of upgrades and no statistics.
- Their time runs only during the fight; between levels and in scenes they stay
  beside the player. One team flies at a time. A saved game does not hold them.
- **Calls:** rarity 7 (Berserker), 6 (Sentinel) and 5 (Pirate). A call lies on the
  field for 12 s.
- **Look** (owner, 2026-12-29): the Interceptor, the Battle Star and the Scout in
  the colour of the pickup in Retro and Modern, prepared pictures of the Comet,
  the Thunder and the Shadow in Futuristic, at 78 % of the player's size. A ring
  in the colour of the role marks a friend; its bright arc is the time left.

Fixed rules fly them (`js/modules/wingmen/wingman-pilots.ts`). A model can hold
the same controls in the training (`docs/training-bridge.md`); the website keeps
the rules until a model beats them and the owner decides to ship its runtime.

### 13.6 LemNet

Rounds against a fleet that the Admiral buys and commands (owner,
2026-12-29). The numbers are in `data/lemnet.json`, the code is in
`js/modules/lemnet/`. The screens are in `js/modules/ui/lemnet/`. The mode is
still tested: only admins can start it, and nothing of a run is saved.

- **Course of a round:** a card names the strategy, the fleet and the budget for
  4 s before the first ship arrives. In the fight the fleet stands top right,
  with destroyed units grey, and a message says what the Admiral does. After
  the round a card shows the time, the damage taken and what the Admiral has
  learned; the next round starts 5 s later.
- **Player:** the ship of Survival with its pools and upgrades. There are no
  perks, no checkpoint and no continue. A round is won when the whole fleet
  is destroyed, or every boss of it.
- **Units** are as strong in every round as at the start of Survival, and
  destroyed ships do not come back, so a price stays true. Only the budget
  grows.
- **Budget:** three teal Rammers (3.4) in round 1, one more (1.13) each round,
  at most 60. What is left over is lost. An enemy costs its threat (13.3); the
  price of a boss was measured in test flights against ships of known price.
- **Azure Bombs** remove 17% of the hull of a boss here (`bombShare`), not 4%.
- **Limits:** 10 ships on the field at once, the others follow; 5 attack
  at the same time. One big boss, or up to 5 different mini bosses, a round.
- **Strategies:** Swarm, Crossfire, Hammer and anvil, Siege, Elite strike,
  Ambush and Flagship. The Admiral prefers those that took the most off this
  player. Ambush holds half of its ships back until the player has used the
  Shield, or for 25 s.
- **In the fight** the Admiral gives orders every 0.25 s: where each unit flies
  and whether it holds fire, and which attack a boss uses next. It watches
  course, turns, favourite area and flight of the player, and gives up a
  tactic that takes nothing off it for 6 s. Near a player with Star Power
  ships fall back without firing; from 300 px on they go on fighting.
- **The trained Admiral** takes both decisions since v1.2.0, in place of the
  preferences above: which fleet it buys and what each unit does. It has the
  same budget, limits and orders, and it draws its choices at random, each as
  likely as it rates it. The fixed rules take over when its file does not
  arrive; the pause window names who commands.
- **Fairness:** warnings, cooldowns, speeds and damage stay those of the unit.
  A boss flies only where its own movement allows and never uses an attack a
  third time in a row while it has another (section 15).

## 14. Meta progression and persistence

| Data          | Scope   | Contents                                       |
| ------------- | ------- | ---------------------------------------------- |
| Run state     | Session | Level, score, lives, unlocks, combo            |
| Global scores | Server  | Shared leaderboard for all players (14.1)      |
| Local scores  | Device  | Top 10 on this device, offline fallback        |
| Pending runs  | Device  | Finished runs not yet sent to the server       |
| Settings      | Device  | Volumes, mute, key bindings, accessibility     |
| Meta progress | Device  | Campaign finished, best level, bosses defeated |

- A new run resets all run state, including boss unlocks.
- Player name: 1 to 12 characters, trimmed; letters, digits, space, `-`,
  `_`. Always rendered as text, never as HTML.
- The bundled `high-scores.json` is only the seed for an empty local table.

### 14.1 Shared leaderboard

Players on any machine compete on one global leaderboard. The game itself is
static and hosted on GitHub Pages; scores go to a small serverless API
because GitHub Pages cannot store data. The owner approved a Cloudflare Worker
with a D1 database on 2026-12-10: it keeps one language and lets the server
check scores with the game's own rules. The game talks to it only through
`LeaderboardPort`.

#### Boards

| Board       | Contents                                   | Shown       |
| ----------- | ------------------------------------------ | ----------- |
| Campaign    | Best runs, ranked by score                 | Top 100     |
| Survival    | Survival runs, ranked by score             | Top 100     |
| New pilots  | Survival before the campaign is finished   | Top 100     |
| Weekly      | The three above, Monday 00:00 UTC on       | Top 10 each |
| Assist      | Assist-mode runs, Campaign and Survival    | Top 100     |
| This device | Local top 10, any mode                     | Top 10      |

Each entry shows rank, name, score, level reached, date, continues used
(Survival only) and an "assist" marker. Assist-mode runs are listed only on
the Assist boards and never compete with unassisted runs.

#### Player flow

1. Pressing Start asks the server for a run ticket (run id plus seed). The
   game plays that seeded run. If the server is unreachable, the run is
   offline and can only enter the device board.
2. On Game Over or Victory the run is submitted with the name, score, level
   reached, mode, bosses defeated, play time and assist flag.
3. The Game Over window shows the place on the shared board, or "Saved, will
   upload when online" when the request failed. Pending runs retry on the next
   launch while their ticket is valid (24 h).
4. The top bar shows the global best score and, on the tag of their rank, its
   holder; the device best is the fallback when offline.
5. The High scores window has a page each for: Campaign, Survival, New
   pilots, Weekly, Assist, This device.

#### Fair play rules (server side)

- One submission per run ticket; tickets expire after 24 h.
- Play time must reach the minimum for the level reached: 12 s per normal
  level cleared plus 30 s per boss defeated. (Intro and clear phases alone
  take 3.5 s per level; tune the 12 s from play-test data.)
- Score must not exceed the theoretical maximum for the level reached and
  play time (computed from the shared scoring config).
- Bosses defeated must match the level reached.
- At most 20 run tickets and 20 submissions per hour per client network.
- Names go through the name rules above and a word blocklist; rejected
  names fall back to "PILOT" plus 4 digits.
- Entries can be hidden by the owner (moderation); hidden entries vanish
  from every board.

These rules stop casual cheating, not a determined one. Because the
simulation is deterministic, a later version can upload the input log and
replay suspicious runs on the server to verify them (Section 18).

#### Privacy

- Only the chosen name, the run data above and the time are stored. No
  account, email or location.
- The client network address is never stored in plain form; only a salted
  hash for rate limiting, deleted after 7 days.
- The Intro modal states that names and scores are public.

## 15. Fairness invariants

Each invariant is an automated test over the config and the simulation.

| ID  | Invariant                                                     |
| --- | ------------------------------------------------------------- |
| F1  | Spawn distances from Section 4 hold over 10 000 seeded spawns |
| F2  | Every non-projectile attack has a telegraph of at least 0.4 s |
| F3  | Beam track speed <= 0.9 x player speed / beam length (rad/s)  |
| F4  | Homing projectile speed < player max speed                    |
| F5  | Gravity pull <= 50% of player max speed                       |
| F6  | Sweeps, grids and lane attacks leave a gap >= 96 px           |
| F7  | No two lives lost within 2.0 s                                |
| F8  | Enemies in Windup or Active <= attack tokens for the level    |
| F9  | Boss hits / (0.3 hits per s) <= 360 s for every boss          |
| F10 | Enemy projectiles on screen never reach the pool cap in tests |
| F11 | Every level 1-74 is cleared by the scripted test bot          |

F3 numbers: 0.9 x 300 / 400 = 0.675 rad/s = 38.7 deg/s, so the Pink Beam
Shooter's 38 deg/s is the ceiling. The Cosmic Ray (900 px) is exempt from F3
because it is a boss beam; it must instead be outrun at its 35 deg/s by
staying within 400 px of the boss, which a test must show. It turns at that
same rate during its telegraph too, never snapping onto the ship, so a
pilot circling inside 400 px is already clear when it goes live.

The level 75 boss needs about 100 bombs while the ship stays near it, more
than the scripted bot gathers alone. A planning test bot
(`tests/helpers/planner-bot.ts`) defeats it within three seeded attempts:
it rehearses a few moves on copies of the world whose random stream is
reseeded, so it plans only with what a player sees, never with the boss's
future random choices.

## 16. Accessibility requirements

Accessibility rules win over every other design rule.

- **Pause anywhere.** P, Escape or the HUD button. Auto-pause on tab hide or
  window blur.
- **Flashing.** Nothing flashes more than 3 times per second. Blinks in this
  document are 2 to 2.5 Hz. The only full-screen flash is one white flash
  (55 % opacity, fading in 0.4 s) when a boss is destroyed, at most once
  per fight.
- **Reduced motion.** A settings toggle, off by default: motion is part of
  the game's feel, so the system `prefers-reduced-motion` setting is not
  followed and nothing is reduced unless the player asks. When on: no
  screen shake, no parallax, particle count / 4, the boss-defeat flash at
  15 % opacity, Reality Warp distortion replaced by a static border tint.
- **Dim the background.** A slider from 0 to 80 %, 0 by default, in the settings
  and in the pause window. It darkens the background only, in every style. While
  a slider of the pause window moves, only that slider stays in front of the run.
- **Disable control inversion.** Setting, off by default; when on, Reality
  Warp never inverts controls.
- **Colour independence.** Variant pips, hazard patterns (dashes, hatching)
  and telegraph shapes carry meaning; colour is never the only cue.
- **Contrast.** HUD text at least 7:1 against its background.
- **Keyboard.** Every key is remappable; single-key shortcuts can be turned
  off. Modals are native dialogs with visible focus and focus return.
- **Screen readers.** HUD values are labelled text. A polite live region
  announces level start, boss start, phase change, life lost, power-up
  unlocked, game over. Score ticks are not announced.
- **Touch.** Targets at least 44 x 44 CSS px.
- **Assist mode (optional).** Game speed 0.8 and +2 starting lives; scores
  are flagged "assist" and ranked on separate Assist boards (14.1).
- **Readable text option.** Swap Press Start 2P for a readable fallback
  font in long texts (windows of the holoscreen).

## 17. Feedback map (audio and visual)

Every sound is computed by the game (owner, 2026-12-27): a sound chip with
pulse, triangle, noise and metal voices plays the recipes of
`data/sounds.json` once, and the result is kept. There are no sound files.
All three styles sound the same.

| Event                  | Sound                | Visual              |
| ---------------------- | -------------------- | ------------------- |
| Rear engine            | `engine` (goes on)   | Flame trail         |
| Slowing down           | `brake` (goes on)    | Front flames        |
| Gold Star pickup       | player-collect-star  | Burst, popup        |
| Combo at 5, 10, 15...  | combo-up             | Combo counter       |
| Rare pickup appears    | collectable-rare     | Arena-edge marker   |
| Clear sweep            | (pickup sound)       | Pickups fly to ship |
| Survival mission       | ui-level-up          | Ring fills to goal  |
| Green Star pickup      | collectable-freeze   | Ice tint on enemies |
| Enemies freeze         | enemy-frozen         | Ice tint            |
| Blue Star pickup       | player-powerup       | Blue glow           |
| Star Power runs out    | star-power-end       | Glow ends           |
| Purple Star pickup     | collectable-purple   | Shockwave           |
| Red Rocket pickup      | collectable-life     | Life icon pulse     |
| Azure Bomb pickup      | collectable-bomb     | Bolt to boss        |
| Bullets                | ammo-pickup          | Burst               |
| Call of wingmen        | weapon-unlocked      | Card, ships fly in  |
| Wingman fires          | player-blaster, soft | Shot in role colour |
| Wingman's Ion Pulse    | power-up-ion-pulse   | Ring in role colour |
| Wingman shot down      | shield-down, low     | Explosion           |
| Wingmen leave          | star-power-end       | Fly out, fade       |
| Energy                 | energy-pickup        | Burst               |
| Ship part              | part-pickup          | Burst               |
| Part raised one level  | part-raised          | Notice              |
| More room for either   | capacity-up          | Burst               |
| Token                  | token-pickup         | Burst               |
| StarBlaster, laser     | weapon-unlocked      | Notice              |
| Collectable expires    | collectable-expire   | Fade                |
| Pickup refused (max)   | collectable-refused  | Grey puff, notice   |
| Scrap pickup           | scrap-pickup         | Flies to ship       |
| Player hit             | player-hit           | Red tint, shake     |
| Beam or cloud burns    | player-burn          | Red tint            |
| Hull below 30 %        | `alarm` (goes on)    | Red gauge           |
| Shield absorbs a hit   | shield-block         | Bubble flash        |
| Player death           | player-die           | Explosion           |
| Enemy spawn            | enemy-spawn          | Portal              |
| Enemy ram charge       | enemy-ram            | Charge streak       |
| Enemy shot             | enemy-shoot          | Muzzle flash        |
| Enemy beam             | enemy-laser          | Beam                |
| Shot hits an enemy     | shot-hit             | Spark               |
| Enemy killed           | enemy-die            | Explosion, popup    |
| Destroyer killed       | enemy-die-big        | Explosion, popup    |
| StarBlaster shot       | player-blaster       | Muzzle spark        |
| Nose Beam starts       | player-beam          | Beam, muzzle spark  |
| Nose Beam fires        | `beam` (goes on)     | Beam                |
| Nose Beam overheats    | beam-locked          | Beam button locked  |
| Mastery badge          | mastery-badge        | Ring, badge popup   |
| Shield on              | power-up-shield      | Bubble              |
| Shield is on           | `shield` (goes on)   | Bubble              |
| Shield off             | shield-down          | Bubble ends         |
| Shield or Ion ready    | power-up-ready       | Button lights       |
| Ion Pulse              | power-up-ion-pulse   | Expanding ring      |
| Secondary Ion Pulse    | same, higher, softer | Expanding ring      |
| Radar ping             | power-up-radar       | Concentric circles  |
| Reward unlocked        | ui-unlock            | Banner              |
| Wave starts, is beaten | wave-start, -cleared | Banner              |
| Perks offered, chosen  | perk-offer, -chosen  | Window              |
| Boss intro             | boss-intro           | Name card           |
| Boss damaged           | boss-hit             | HP bar shake        |
| Boss attack announced  | attack.*             | Telegraphs          |
| Beam or danger strikes | strike.*             | Beam, blast, cloud  |
| Boss phase 2 and 3     | boss-phase           | Shake               |
| Boss last stand        | boss-critical        | Scene               |
| Boss vulnerable        | boss-vulnerable      | Glow                |
| Boss defeat            | boss-explode         | Multi-explosion     |
| Checkpoint             | ui-checkpoint        | Banner              |
| Level up               | ui-level-up          | Banner              |
| Game over              | ui-game-over         | Modal               |
| Button, in the hangar  | ui-click, ui-metal-* | -                   |
| Page of a window       | ui-tab               | -                   |
| Switch or list, slider | ui-switch, ui-slide  | -                   |
| Mouse over a button    | ui-hover             | -                   |
| Window opens, closes   | ui-open, ui-close    | -                   |
| Music                  | Section 17.1         | -                   |

Each of the 17 boss attacks has a warning of its own (`attack.<attack>`), and
each of the 12 kinds of beam, danger zone and big meteor a strike of its own
(`strike.<kind>`), heard when it can hurt.

Mixing rules: each sound has a peak level, a number of copies that may
overlap (`copies`; the oldest fades out) and a shortest time between two
starts (`gap`) in `data/sounds.json`. At most 32 effect voices play at once.
The level and pitch of the engine follow its thrust. Sounds that go on end
when the game is paused or the run is over.

One map, `js/modules/audio/audio-director.ts`, turns events into sounds, and
each sound keeps one meaning: only the shield block, the player hit and the
ready chime are shared, by events that mean the same thing
(`tests/dom/feedback-map.test.ts`). `js/modules/audio/ship-loops.ts` holds
the sounds that go on, and `js/modules/audio/ui-sounds.ts` those of buttons
and windows. Staff hear every sound on the page `sandbox/sounds.html`.

Visual effects are capped: at most 600 particles, 48 rings and 32
popups, the oldest giving way. Reduce motion keeps every state change
visible (a quarter of the particles, no shake, no tumble, a soft flash)
without the movement. While the arena is frozen (title, pause, Game
Over, dialogs) it is redrawn at most every 250 ms instead of every
frame.

Volumes (owner, 2026-12-27): a new player starts with music at 20 % and
effects at 50 %. In the pause (button, P, Escape or losing focus) both glide
to 5 %, or stay at the volume of the player when that is lower, and glide
back (`mix` in `data/sounds.json`). A volume slider moved in the pause is
heard at its real level for 1.5 s. Hiding the page suspends the whole audio
engine: everything stops at once and resumes where it was.

Sprites missing for new projectiles (skull, missile, acid drop, toxic cloud,
eye) and the `contact-ram-charge` and `beam-basic-beam` icons referenced in
the enemy draft. Beams, rings and telegraphs are drawn procedurally.

### 17.1 Music

The music is original techno (owner, 2026-12-28): a kick on every beat, a
rolling bass, a riff that hammers on E, and more bass than treble. A piece is
a 32-bar loop of 16th-note steps in A minor over A, F, G, D and E. There is no
closing cadence, so the loop never sounds like an ending. The score lives in
`data/music.json` (instruments, parts in step notation, variants) and is
synthesised at runtime by a look-ahead step sequencer
(`js/modules/audio/music/`), so loops are seamless and need no audio files.
Each different note is built once and recorded in memory; its repeats play the
recording (since v0.89.2). The music is the same in every style.

| Variant                | Plays on              | BPM | Key      | Layers |
| ---------------------- | --------------------- | --- | -------- | ------ |
| `main`                 | Start screen, windows | 126 | A minor  | 1      |
| `slow`                 | Pause                 | 84  | A minor  | 1      |
| `level`                | Levels 1-74           | 140 | A minor  | 3      |
| `endless`              | Survival levels       | 148 | C minor  | 3      |
| `victory`              | Victory, High scores  | 112 | A minor  | 1      |
| `gameOver`             | Game Over dialog      | 66  | F# minor | 1      |
| `boss.meteorCommander` | Boss 1 (level 15)     | 150 | A minor  | 3      |
| `boss.skullReaper`     | Boss 2 (level 30)     | 152 | G# minor | 3      |
| `boss.theMachine`      | Boss 3 (level 45)     | 155 | B minor  | 3      |
| `boss.biohazardTitan`  | Boss 4 (level 60)     | 157 | C minor  | 3      |
| `boss.cosmicHorror`    | Boss 5 (level 75)     | 160 | G minor  | 3      |

- **Form of the themes:** 8 bars of groove, 8 bars of melody, 4 bars without
  drums, 4 bars of build-up with a snare roll, 8 bars of everything.
- **Bosses** have no quiet part. Each is faster than the last and has a sound
  of its own: war drums and a marching snare (Meteor Commander), a line of
  bells (Skull Reaper), a robot voice with clicking servos (The Machine), a
  bubbling acid bass (Biohazard Titan), and a hum with half-tone clashes over a
  broken kick (Cosmic Horror).
- **Victory and Game Over** keep their pieces from before, with the old melody:
  a bright square lead, and a gloomy version at half speed with a heartbeat in
  place of drums.
- **A level builds up:** layer 2 joins at 30 % of the goal and layer 3 at 65 %
  (`buildUp`; `js/modules/audio/level-music.ts`). The goal is the stars of a
  Campaign level, or the kills, waves or seconds of a mission. Every level
  starts calm.
- **Boss phases do the same:** phase 2 adds layer 2 and phase 3 adds layer 3.
- **Mini bosses have no phases** (owner, 2026-12-29): the layers join when they
  have lost 30 % and 65 % of their hull together (`buildUp`).
- **Changes are smooth** (owner, 2026-12-28): from one piece to another, the
  new one starts on the next beat while the last one plays on for 1.2 s and
  fades (`crossfade`). So it is between start screen, level, boss, pause, high
  scores and Game Over, both ways.
- **Several bosses take turns** (owner, 2026-12-28): the first one named opens;
  the next theme follows after 30 s (`bossTurn`), or when the boss of the theme
  falls, and waits for a new bar. Each theme is as intense as the phase of its
  own boss, or for mini bosses as the hull lost by all.
- New layers come in at the next bar, so they fall on the beat.
- The level or Survival theme loops without stopping, across levels and
  deaths, until a boss arrives, and returns after the boss is defeated.
  Game Over switches to `gameOver` while its dialog is open; continuing
  starts the checkpoint level, whose intro brings back its theme (or the
  boss's), and leaving returns to the menu theme.
  Big bosses in Survival use their boss's variant.
- **Menus:** the start screen and its dialogs play `main`, starting at the
  first click or key press, since browsers block audio until a gesture. High
  scores plays the `victory` (winner) theme while open, then returns to the
  theme that was playing.
- **Pause:** `slow` plays at the pause level, also in Settings opened from it.
  Afterwards the piece from before goes on in the bar where it was left.
- **Hidden page:** on any screen, all audio is suspended while the page is
  hidden (another tab in front, window minimised) and resumes when it is
  shown again, so a second open copy of the game never plays under the
  one in use.
- **Timing:** a Web Worker metronome drives the scheduler (falling back to
  a main-thread timer), so throttled timers on a busy or background page
  do not starve the music. If the browser suspends the audio engine while
  the game runs, it is resumed at once or on the next key or tap.
- Mix: at a music volume of 50 % peaks stay below 0.65 of full scale. The
  themes lie within 3 dB of each other, as loud as the music before them. The
  20 % of a new player is 8 dB lower.
- Music display (owner, 2026-12-28): 20 bars from bass to treble, the name of
  the piece and its tempo (`js/modules/ui/music-display/`). It hears the music
  before the volume, so a soft setting still moves the bars. Large in the sound
  settings and the hangar, small in the bar above a run; phones have it in the
  settings only. A boss turns it red with a slow pulse of one second each way,
  the pause turns it grey. Out of sight it draws nothing, muted just once, and
  "Reduce motion" keeps it still. Retro shows blocks of lamps, Modern flat
  bars, Futuristic glowing bars in a metal rim.

## 18. Cut and deferred features

| Feature                      | Status   | Reason                          |
| ---------------------------- | -------- | ------------------------------- |
| Gravity Crush (Boss 1)       | Deferred | Arena resize breaks spawn rules |
| Overload Pulse (The Machine) | Replaced | Laser Grid covers area denial   |
| Spore Burst (Titan)          | Replaced | Acid Rain covers it             |
| Obstacles and line of sight  | Deferred | No obstacles in the arena       |
| Player weapons (showcase)    | Cut      | Conflicts with core pillar      |
| Online leaderboard           | In scope | Section 14.1                    |
| Server replay verification   | Deferred | Needs input log upload          |
| Player accounts and profiles | Deferred | Names only for now              |
| Co-op and versus             | Deferred | Future expansion list           |
| Daily runs, skins, boss rush | Deferred | Future expansion list           |

## 19. Open questions for the owner

1. Resolved 2026-12-10: React is dropped for a framework-free canvas
   build (C27).
2. Resolved 2026-12-10: no continues in the campaign; checkpoints and
   continues exist only in Survival Mode (Section 13.1).
3. Resolved 2026-12-10: assist runs are marked and ranked on separate
   Assist boards (Section 14.1).
4. Resolved 2026-12-10: the player stays weaponless. Revised 2026-12-11:
   the StarBlaster arrives from level 61 (Section 1 and
   `docs/endless-evolution-design.md`).
5. Resolved 2026-12-10: the Font Awesome derived sprites stay as
   placeholders for now; custom art can replace them without code changes.
6. Resolved 2026-12-10: maximum lives is 9.
7. Resolved 2026-12-10, revised the same day: `src/docs/game-spec.html`
   is kept as the published summary page and regenerated from the data
   files; this document stays the authoritative design. `manual.html` is
   the player manual.
8. Resolved 2026-12-10: English first, Croatian second.
9. Resolved 2026-12-10: Cloudflare (free plan) hosts the leaderboard API
   and database (Section 14.1).
10. Opened 2026-12-13: the modular ship, components and presentation
    styles. Decided rules and the proposals awaiting approval are in
    Section 20.

## 20. Modular ship, components and presentation styles

Decided by the owner on 2026-12-13 and built in v0.39.1 to v0.52.0; later
changes carry their own version. The "Built in" and "Implementation notes"
entries say what exists. Open work is in `docs/implementation-plan.md`.

Section 20.10 lists the owner decisions D-01 to D-16. The numbers that were
missing are in Section 20.8 (P-nn). The code and the notes also use the ids of
the review that led to them: C-nn for a conflict with the code, M-nn for a
missing number, A-nn for an ambiguity, O-nn for a point settled in Section 20.9.
"Stage n" is a step of that work, finished on 2026-12-14.

Each rule below is tagged with where it comes from: **owner** (a decision or a
requirement), **project** (a rule of `CLAUDE.md` or `.claude/rules/`) or
**P-nn** (an approved proposal of Section 20.8).

### 20.1 Presentation styles

- Three presentation styles, one game (owner): `retro`, `modern` and
  `futuristic` (`shared/visual-styles.ts`). Gameplay, physics, hitboxes,
  weapon statistics, spawns, progression, score and accounts are shared.
  A style changes only sprites, effects, backgrounds, HUD skin, menus and
  dialogs, fonts, sound samples and music treatment. It never changes a
  hitbox, damage, speed, spawn chance, difficulty or requirement.
- Enemy colour families (teal, silver, blue, pink) are gameplay
  information and every style keeps them (project, Section 9).
- Retro 8-bit is the default for every player and the only style for
  players who are not signed in (owner, D-01). Today's flat SVG art
  becomes the base of the Modern 2D style. Until the Retro art exists,
  every style falls back to today's art per asset.
- Access (owner, D-14, A-05 as recommended):

  | Tier                    | Styles                    | Right             |
  | ----------------------- | ------------------------- | ----------------- |
  | Tourist (signed out)    | Retro                     | none              |
  | Pilot                   | Retro, Modern             | `styleModern`     |
  | Ace (campaign finished) | Retro, Modern, Futuristic | `styleFuturistic` |
  | Moderator, Admin        | All three                 | every right       |

- The choice is saved on the device and, for signed-in players, in the
  profile. It is checked against the tier on display, on selection and
  on every load; when access is lost, the highest permitted style is
  used. Choosing a style never grants a right (owner, D-14).
- Player shots keep a fixed shape in Retro and Modern; only their colour changes,
  so a player shot never looks like an enemy shot (owner, D-15). Since v0.60.0
  that shape is an icon, `steam-blast`, which no enemy uses, instead of a line
  with a light core.
- Projectiles and collectables are icons in Modern and pixel bitmaps of the same
  subjects in Retro (owner, 2026-12-24). Each shooter colour and each kind of
  boss projectile has its own icon. The nose points along the flight, in eight
  directions in Retro; the skull stays upright. The solid body of a shot lies on
  its hit circle. The tokens are coins, in Futuristic too since v0.94.0.
- Since v0.59.0 Modern has one colour for each weapon, which follows the decal
  until it is chosen, and Futuristic has one prepared effect for each weapon,
  none of which enemies use (owner, 2026-12-24).
- The Santa ship has its own fire in Modern and Futuristic (owner, 2026-12-24):
  gifts from the StarBlaster, gold in Modern; a single beam that is red or green
  at random for each sweep; with two wing beams, red on the left and green on
  the right; a wreath, or a white ring in Modern, from the Ion Pulse. Enemy fire
  drawn in red or orange is blue while the Santa ship flies.
- Every style meets WCAG 2.2 AA: HUD text 4.5:1, HUD graphics 3:1,
  Reduce motion honoured, at most 3 flashes per second (project).
- Built in v0.40.0 (Stage 2): the asset registry
  (`js/modules/render/asset-registry.ts`) with per-asset fallback to
  today's art, the presenters the renderer runs back to front, and the
  `body[data-style]` CSS hook.
- Since v0.41.0 Retro and Futuristic have their own greyscale sprites
  (`assets/images/styles/`), and the cache multiplies the gameplay
  colour onto them, so colour still tells the enemy kind (Section 9).
  The game shows Retro, the default; style selection is Stage 8.
- Built in v0.47.0 (Stage 8): the rights, the device setting
  `visualStyle`, the profile field `visualStyle` (the Worker refuses a
  style above the tier with 403), and the Settings choice. The game
  wants the profile's choice when signed in and set, else the device's;
  a lost right falls back to the highest permitted style, logged as
  `style.fallback`, and the stored choice is kept for when the right
  returns. Until the Worker answers, the game shows the style a Tourist
  may use, then switches once the tier is known.
- Built in v0.48.0 (Stage 9), Retro 8-bit: one pixel grid of 2 arena
  units for sprites and drawn effects alike (a 640 x 360 buffer scaled up
  without smoothing), animation in steps of 1/12 s, sprites made at their
  drawn size on the grid, arena text at least the pixel font's native
  size, square dialogs with hard pixel shadows, and chip sound effects
  (square, triangle and noise). Colours, hitboxes and timings are
  unchanged; positions still move every frame, only snapped to the grid.
- Audited in v0.52.0 (Stage 13): gameplay, styles, access and assets
  checked together.
- Built in v0.51.0 (Stage 12), animation, atmosphere and audio: the
  player's own shots, beam, overheat, shield off, scrap and mastery
  badges get sounds of their own instead of borrowing enemy or combo
  sounds; a refused pickup gets a sound and a grey puff; the secondary
  Ion Pulse plays higher and softer; effects are capped and the frozen
  arena is no longer redrawn every frame (Section 17).
- Built in v0.50.0 (Stage 11), Futuristic 3D: the pre-rendered sprites
  of v0.41.0 under an art direction (gunmetal, light from the upper
  left, top-down camera, white-hot emissive accents the gameplay colour
  tints) and a 1.5 MiB budget, loaded only for Ace players who show
  it; the Exo 2 font, near-square panels with a cyan edge glow, and the
  starfield dimmed (to 44 % since v0.75.0) so no background detail
  reaches projectile brightness. The ship mount table now fits the hull design
  all styles draw.
- Built in v0.61.0, Futuristic 3D (owner, 2026-12-24): the campaign HUD shows
  images and numbers without words, which stay for screen readers. The best
  score is a gold star and a number on its plate. The first row has the icon of
  the game mode in a slot, the player's name on the plate of their rank, score,
  level, lives, Gold Stars and ammo, all of one height. The second row has the
  radar and larger round gauges on one centre line. The Shield and Ion Pulse
  rings fill during the cooldown and blink once per second when ready. An active
  Shield glows steadily while its ring empties; an Ion Pulse empties its ring at
  once. Reduce motion keeps a steady glow instead of the blink. The Green and
  Blue Star have a gauge only while they work: its ring empties and a number
  counts the seconds. On narrow screens and in touch play these two stand in the
  top left corner of the play area.
- Built in v0.62.0 (owner, 2026-12-24): the Survival HUD of Futuristic follows
  the campaign. Its first row has the mode icon, name, score, level, the bars of
  shield, hull and energy with their numbers inside, and ammo. The second row
  has the gauges; the Nose Beam ring empties while it fires and fills as it
  cools. The third row is the mission (Section 13.2): its icon in a golden slot,
  a red frame twice as high with the enemy to hunt or the remaining bosses in
  turn, and the progress or a countdown. The next big boss stands at its end.
- Built in v0.63.0 (owner, 2026-12-24): Modern and Retro have the same HUD for
  Campaign and Survival, with the same rows, gauges and star countdowns. Modern
  is SVG and CSS in solid colours: plates with a coloured edge, icon slots for
  lives and Gold Stars, and rings. Retro paints all of it in pixels on a canvas
  over the page. A rank has one to five stripes in its own colour instead of a
  plate. The words stay in the page for screen readers in every style.
- Built in v0.83.0 (owner, 2026-12-26), in every style: in a window at least 5:3
  wide, without touch controls, the rows stand beside the play area: name,
  score, level, lives or bars and ammo at the left; pause, sound, the best
  score, the gauges and the mission at the right. The boss bar stands right
  above the play area. It is larger then and still 1280 x 720 units, so nothing
  of the game changes. Squarer windows keep the rows above it.
- Also in v0.63.0 (owner, 2026-12-24), in every style: the mission stands at the
  right of the gauges, not in a third row, and the next big boss is hidden
  where it does not fit. The touch stick looks the same in every style.
- Since v0.90.0 (owner, 2026-12-26) phones and tablets show the whole game in
  landscape and on the full screen, its windows too, from the first tap on. An
  upright device is asked to turn; where the browser cannot hold landscape
  (Safari on iPhone), a run also pauses while it is upright. The player can stay
  upright, with a warning against it, by the button of that request or in the
  settings. On a sideways phone with the keyboard up, a form of the holoscreen
  shows only the field being typed in and its button.
- Ranks on the name plate (owner, 2026-12-24), each needing the one before it:
  Rookie, not registered; Pilot, registered; Ace, completed the campaign; Elite
  Ace, had every ship component and every mastery track at its maximum in one
  Survival run; Veteran, an Elite Ace registered for more than one year. The
  Elite Ace badge stays when a new run starts. A rank is for display only and
  gives no rights.
- Built in v0.85.0, all styles: every window stands in the green holoscreen of the
  cockpit, and over the dimmed picture during a run (`js/modules/ui/holo/`). Its
  pages stand on the left and its buttons carry words; long lists turn with
  arrows. Settings has only the pages the device can use, and How to play shows
  each item as the style draws it. Every window has a close button in its top
  right corner, except the perk choice and the fatal error, which need a
  decision. The icon buttons of v0.58.0 remain on the console only.
- Built in v0.82.0, all styles: the start screen is the cockpit of the ship, in
  the same layout for each style (`js/modules/ui/cockpit/`). Every window opens
  from its console. Campaign and Survival start at once when there is nothing to
  decide; otherwise, and always on phones, a popup offers to continue (chosen
  beforehand and free), to load a saved game for one Load Token, or to restart,
  with what a restart loses. Five later modes are shown switched off. A window
  below 560 x 300, an upright one, and text at 125 % or more get a plain list of
  the same buttons with names.
- Built in v0.89.0, all styles: the right screen of the cockpit shows the best
  score with the rank and name of its holder. An amber lamp on Survival tells a
  guest that it needs an account; a red lamp, with a text on the right screen
  and in the start window, says that the server does not answer. The start
  window opens by itself only when the page loads, not after a run.
- Built in v0.57.0, Futuristic 3D: enemy shots and beams show prepared art in
  the colour of the ship that fires them. Shots and boss projectiles alternate
  two flight frames, and play four hit frames where they strike the ship or its
  shield or are shot down. Reduce motion shows one still frame of each. Hit
  circles, beam widths and dashed telegraphs are unchanged. The size budget is
  15 MiB since 2026-12-24.
- Built in v0.56.0, Futuristic 3D: kills and boss defeats play prepared
  explosions, drawn behind enemies, shots and the ship so that they hide no
  danger. With Reduce motion one still frame fades out.
- Built in v0.55.0, Futuristic 3D: prepared images on the HUD, controls and
  dialogs, 23 collectables and four boss projectiles. The solid body of a
  projectile image covers its hit circle, so hitboxes stay as they were.
- Built in v0.49.0 (Stage 10), Modern 2D: today's art, with its own flat
  cel-shaded sprites for the 32 objects that were generic icons (hull,
  decal, enemies, bosses, projectiles, six collectables), the Exo 2 UI
  font (latin and latin-ext, self-hosted), text a quarter larger, and
  rounded panels with a soft shadow. Effects stay the smooth code
  drawing.

### 20.2 One Survival run per player

Built in v0.42.0 (Stage 3) except the run components (Stage 4) and the
Alien Laser (Stage 6): see the notes at the end of this section.

- A player has at most one Survival run. It holds the level, score, perks
  and checkpoint, and lives in the Survival autosave slot on the server
  (owner, D-02). Upgrades belong to the player (D-15).
- Continue and checkpoint continue resume it without limit, as today.
  Manual save slots hold snapshots of the same run; loading one replaces
  the run state and never creates a second run.
- Starting a new run is a separate action behind a confirmation dialog
  (EN and HR). It names what is given up (level, score, perks) and what is
  kept (upgrades, mastery, badges, achievements, statistics, scores).
  Buttons "Start new run" and "Cancel"; Cancel has the focus.
- Upgrades last for good (owner, 2026-12-28, D-15, in place of D-03): weapon
  mastery, ship components, capacities, hull and the Alien Laser. Uses in the
  campaign and in Survival count together. They are kept when a level is
  cleared, lost or left, also halfway, so playing a level again to grow
  stronger is a strategy the rules allow. The campaign counts uses but keeps
  its starting values. Practice runs and Santa Adventure count nothing.
- The campaign keeps lives and has no components. Its ship shows the
  base variation of every layer (owner, D-13, A-04).
- The Alien Laser unlock (Section 20.5) counts Structural Integrity
  levels (A-02).

Implementation notes (v0.42.0):

- The run's latest level start is stored on the device
  (`star-eater:v1:endless-run`) online or offline, and in the
  `auto-endless` slot for accounts that have it. Continuing it
  restores it as a new ranked run that counts one continue, as loading
  a save already did.
- Since v0.120.0 the hangar profile (`star-eater:v1:hangar`) holds every
  upgrade: counters, badges, capacities, hull, component levels and the Alien
  Laser. It takes the larger value at every cleared level, boss, badge, pause,
  end of a run and exit, and `POST /me/progress` merges it into the account
  after a cleared or lost level and on the start screen. A save restores its
  level with the upgrades of today. Upgrades of a run stored before v0.120.0
  join the profile when the game starts.
- A device keeps the progress of each account apart
  (`star-eater:v1:progress-owner`).
- A stored run that goes on sends its play time with `POST /runs`; the server
  credits as much as the player's earlier Survival tickets prove.
- The save format is unchanged: a snapshot already holds capacities,
  ship pools, perks, unlocks and counters. Component levels join it,
  with a format bump and migration, in Stage 4.

**Santa Adventure (v0.81.0).** The seasonal event is a Survival run with
`run.santa` set (`js/modules/santa/`). Its rules and dates are in
`docs/events/santa-season-2026.md`. What differs from Survival:

- The server sends the skill level of the day, the rarities and the lives; the
  simulation reads no clock. A new day takes effect at the next level start.
- Every component stands at `round(steps x skill / 10)` and every mastery
  track has `milestone x skill / 10` uses lent to it. The run's own counters
  hold real use only, so a badge is earned as in any other run.
- The Rear Jets give at most 1.5 times the speed (`rearJets.santaMax`, owner,
  2026-12-26); in Survival they reach 2 times. The ship was hard to steer.
- Destroying the hull costs a life and restarts the level with a whole ship;
  there is no checkpoint continue. Shots cost no bullets.
- Only a Present scores (1 point). The spawn table is `santa` in
  `config/spawn-tables.ts`.
- The run is not the player's one Survival run, and no board, save slot or
  statistic of the other modes sees it.

### 20.3 Components

Collectable components (owner, Part IV of the original pack). Each
eligible pickup raises its component by exactly one level. A component
at its maximum stops spawning its collectable; a pickup of a component
that became ineligible while on the field is refused with no effect.
Capacity upgrades never refill the resource.

| Component             | Base   | Max      | Steps | Rarity  | Collectable  |
| --------------------- | ------ | -------- | ----- | ------- | ------------ |
| Structural Integrity  | 100 HP | 1,000 HP | 10    | 4 to 12 | Struct. Elem |
| Armour Plating        | P-04   | P-04     | 10    | 6 to 15 | Armour Plat. |
| Shield Generators     | DA 1   | DA 10    | 10    | 5 to 15 | Shield Gen.  |
| Maneuvering Thrusters | 0 %    | 50 %     | 10    | 6 to 15 | Engine Parts |
| Ammunition Magazine   | 50     | 1,000    | 20    | 3 to 12 | Ammo Storage |
| Energy Cell           | 50     | 5,000    | 100   | 4 to 15 | Battery Bank |

- **Armour Plating** is the pack's "Hull Plating", renamed so it does not
  collide with today's `hullPlate` collectable (owner, D-05). It reduces
  hull damage by a flat amount, once, after the shield, and every hit
  still costs at least 1 hull point. Its range is set by P-04.
- **Structural Integrity** replaces today's Hull Plate (hull maximum +10
  per pickup, 500 at most), and **Shield Generators** replace today's
  Shield Upgrade (P-15). The hull never regenerates.

Mastery-driven components (owner): their value grows with use, on the
same curve and ranks as weapon tracks (Section 20.5).

| Component                  | Range          | Counts                   |
| -------------------------- | -------------- | ------------------------ |
| Shield Integrity Capacitor | 50 to 500 HP   | seconds of active shield |
| Shield Regulator           | 1 to 10 HP/s   | shield HP regenerated    |
| Rear Jets (Survival only)  | 1x to 2x speed | seconds of thrust        |

- The timed Shield power-up (key Q) stays (owner, D-04). "Shield-on
  time" is time with the power-up active, and the shield regenerates
  only during its cooldown. The Capacitor sets the shield's HP, the
  Generators its absorption.
- All three help in Survival only, but seconds of active shield and of
  thrust count in the campaign too: gains of both modes count together
  (owner, 2026-12-28; built in v0.128.20).
- Rear Jets exist only in Survival, and the fairness suite (F1 to F11)
  must stay green with them (owner, D-11). See P-07. Their maximum was 3x
  until v0.128.0 (owner, 2026-12-29).

Consumables (owner): Welding Tools (rarity 2, repairs existing hull
damage only), Star Energy (rarity 4, recharges existing shield HP),
Bullet (rarity 2, +1), Ammo Box (rarity 5, +5; today's Bullet Pack) and
Battery Pack (rarity 5, +50). The amounts of Welding Tools and Star
Energy are set by P-09.

In Survival three supplies give at least a share of what the ship can hold
(owner, 2026-12-29; `supplyShares` in `endless.json`): Welding Tools 10 % of
the maximum hull, an Ammo Box 5 % of the magazine, a Battery Pack 5 % of the
energy cell. The fixed amount counts while it is higher, so a new ship gets
what it always got; a full ship gets 100 hull, 50 bullets and 250 energy. The
campaign and Santa Adventure keep the fixed amounts.

Rarity of the `k`-th upgrade of a component with `N` upgrades (owner):

```text
rarity(k) = Rmin + ((k - 1) / (N - 1)) * (Rmax - Rmin)   (N > 1)
rarity(1) = Rmin                                          (N = 1)
```

The result keeps its decimals and is monotonic. Rarity stays separate
from chance, cooldown and eligibility. Cooldown and recovery for any
rarity come from today's table (`collectables.rarities`), interpolated
between neighbouring integers (owner, D-06); a test pins rarities 1 to 8
to today's values so existing spawns do not move. Rarities above 8 follow
P-10.

Implementation notes (v0.43.0, Stage 4):

- The six components are `components` in `data/endless.json` (base,
  max, steps, rarity range, collectable, whole); `loadConfig` refuses
  data whose Ammo Magazine and Energy Cell maximums differ from
  `data/arsenal.json` or whose Structural Integrity range differs from
  the hull's start and maximum (`hull.max` is now 1,000). Levels are
  `run.components`, kept in the hangar profile since v0.120.0
  (`js/modules/endless/components.ts`).
- Decimal rarity: `rarityTiming` in `shared/rarity.ts`,
  with the P-10 fit as `collectables.rarityFit` in `data/game.json`.
- A refused pickup raises `collectable:refused`; a raised level raises
  `component:raised`, which shows a notice card and is spoken.
- Armour Plating and Shield Generators are levels only until damage
  resolution (Section 20.4, Stage 5).
- A Survival run starts at the component bases: magazine 50 (was 20).
  Hangar values from before the change map to the highest level they
  reach and keep their exact size.
- Save snapshots are format 2 and carry the levels; a format 1 snapshot
  derives them from its hull and capacities. The mirror, the cloud slots
  and the local Survival run read both formats.
- Hours to each maximum, from the spawn model in
  `tests/unit/balance.test.ts`: Structural Integrity 1.5, Shield
  Generators 2.15, Armour Plating 2.3, Thrusters 2.3, Ammo Magazine
  2.75, Energy Cell 19.95. The Energy Cell's 100 steps make it the one
  long grind; the measured spawn totals are in
  `docs/tracking/spawns-manifest.md`, Section 3.2.

### 20.4 Damage resolution (Survival)

One function resolves all player damage in Survival: contact, bullets,
heavy shots, beams, boss shots and boss contact (owner). `D` is the
incoming damage, `DA` the Shield Generator absorption, `S` the shield
HP and `L` the Shield Generator level.

1. Shield inactive or depleted: no absorption and no repair.
2. `D < DA`: the hit bypasses absorption and goes to the hull. This is
   the pack's rule as written (A-01); if Stage 5 tests show that it
   breaks a fairness invariant, it returns to the owner.
3. `D >= DA`: subtract `DA`, then apply the rest to `S`.
4. The shield takes the rest without overflow: repair the hull by `L`,
   capped at the hull maximum.
5. Overflow reaches the hull: no repair.
6. The rest is zero: repair only if the shield is active and operational.
7. Armour Plating subtracts its reduction from hull damage once, after
   the shield, and the hull loses at least 1 point per hit (D-05).

The campaign keeps its rule: any hit costs one life (Section 5.3).

Implementation notes (v0.44.0, Stage 5):

- `resolveDamage` in `js/modules/combat/health-pool.ts` applies the
  seven rules; `takeDamage` in `js/modules/endless/endless-damage.ts` is
  the one path to it, for contact, bullets, heavy shots, beams, hazards,
  boss shots and boss contact. `damageGuard` reads `DA` from the Shield
  Generators value (1 to 10), `L` from their level (0 to 10) and the
  reduction from Armour Plating (0 to 9).
- In Survival the Shield power-up no longer blocks hits outright
  (`shieldBlocks`): it still knocks enemies back and freezes them on
  contact, and pushes the ship off a boss, while the blow goes through
  the shield. The campaign and the invincible option still block
  everything.
- The shield regenerates at its rate (and the Shield Booster perk) only
  while the power-up is in its cooldown; `shield.regenDelay` and the
  calm timer are gone (O-01).
- Beams and hazards deal damage per second, a few hundredths of a point
  per tick. Their absorption, repair, armour and 1-point minimum apply
  per second of exposure (`scale = dt`), so a 30/s beam against 9 armour
  costs 21 hull per second, not the 60 a per-tick minimum would.
- A-01 holds as written: with today's numbers no hit is below `DA`. The
  smallest hit is a bullet's 10 against `DA` 10 at most, and beams and
  hazards (30/s) are compared per second, so rule 2 never triggers with
  today's data. The fairness suite (F1 to F11) stays green.

### 20.5 Weapon tracks

All tracks of a weapon progress at once from real use (owner): shots
fired, beam energy drawn, and pulses fired by the player. Invalid fire
attempts, pickups and secondary pulses never count. The value stays
continuous on today's curve (`value = start + (best - start) * min(1,
n / N) ^ 0.6`). The displayed rank is `min(10, floor(10 * n / N))`, one
rank per 10 % of the goal, capped at 100 %.

Goals: the pack's goals are recorded below but stay **provisional**.
Stage 4 adds bot telemetry that reports the play time to each goal; the
owner then sets the goals in `data/` (owner, D-07). With one run per
player, a goal must be reachable within one long run.

Telemetry (v0.43.0): `measureEndless` in `tests/helpers/telemetry.ts`
runs the invincible scripted bot in Survival and extrapolates the minutes
to each goal from the counter's rate. Over 30 minutes, seeds 1 to 3, at
today's goals: the gun fires 18.3 shots a minute (range 9.1 h, fire
interval 13.7 h, bullet speed 18.2 h, damage 22.8 h); the Ion Pulse
counts 2.7 pulses a minute (radius 1.5 h, damage 2.5 h); Star Power
counts 4.0 s a minute (aura radius 3.3 h, damage 4.9 h). The bot never
fires the Nose Beam, so the beam goals have no estimate yet; that needs
a bot that uses the beam, recorded as a gap for the owner.

| Weapon     | Track               | Data id           | Pack goal | Values |
| ---------- | ------------------- | ----------------- | --------- | ------ |
| Projectile | Loading Belt        | `fireInterval`    | 10,000    | today  |
| Projectile | Targeting Sensor    | `range`           | 15,000    | today  |
| Projectile | Blaster Barrel      | `bulletSpeed`     | 20,000    | today  |
| Projectile | Custom Projectiles  | `damage`          | 25,000    | today  |
| Beam       | Laser Regulator     | `width`           | 300,000   | today  |
| Beam       | Focus Adjuster      | `range`           | 450,000   | today  |
| Beam       | Collider            | `reachSpeed`      | 675,000   | P-12   |
| Beam       | Charging Chamber    | `energyUse`       | 1,050,000 | today  |
| Beam       | Heat Sync           | `cooldown`        | 1,575,000 | today  |
| Beam       | Laser Amplifier     | `damagePerSecond` | 2,750,000 | today  |
| Ion Pulse  | Pulse Generator     | `radius`          | 5,000     | P-13   |
| Ion Pulse  | Frequency Modulator | `expandTime`      | 7,500     | P-13   |
| Ion Pulse  | Ionizer             | `damage`, `push`  | 15,000    | P-13   |
| Ion Pulse  | Coolant Plasma      | `cooldown`        | 25,000    | P-13   |

"Values: today" means the start and best values of today's track in
`data/arsenal.json` stay; only the goal and the order change.

- **Projectile** (owner, D-08): the pack's order, rate of fire first.
  Today the range goal comes first (10,000) and the rate second (15,000).
- **Beam** (owner, D-09): today's overheat chance and duration tracks
  stay, beside the pack's six. "Beam speed" is the growth of the beam's
  reach per second.
- **Ion Pulse** (owner, D-10): the pack's four tracks replace today's
  two. Their numbers are set by P-13.
- **Star Power** keeps its two tracks; the pack does not mention it.
- **Beam unlock** (owner): the Alien Laser collectable (rarity 8) becomes
  eligible at Structural Integrity level 5 of the run and is picked up
  once. Until then the beam is unavailable. Today it is available as
  soon as the energy cell has capacity.
- **Milestones** (owner): projectile damage rank 3 adds inner-wing
  blasters, and rank 10 a third nose blaster. Beam damage rank 8 adds
  the wing-tip lasers (today's `DualLaser`, which then no longer needs
  its own 75,000 counter). At beam damage rank 10 the beams sweep 100
  degrees rearward when powering down; the sweep speed is set by P-14.
  Pulse Generator rank 10 reaches 45 % of the screen (P-11), plus 5 %
  from Frequency Modulator rank 10. Ionizer rank 10 adds a half-strength
  secondary pulse after the first one fades and adds 15 % to the
  cooldown. Coolant Plasma removes up to 50 % of the base cooldown.
- **Badges** keep their ids where a track keeps its meaning; a retired
  badge is mapped in data and an earned badge is never taken away.

Implementation notes (v0.45.0, Stage 6):

- `data/arsenal.json` holds every track in goal order with its start,
  best and goal (`milestone`), the rank count (`masteryRanks`, 10) and
  per weapon a `milestones` list (`id`, `track`, `rank`, optional
  `badge`). `masteryRank` in `mastery/mastery-curve.ts` gives the rank;
  `hasMilestone` in `mastery/mastery-tracker.ts` holds when the rank is
  reached or the milestone's badge was earned, so an earned badge keeps
  its effect. The Frequency Modulator's data id is `expandTime`, the
  seconds the ring takes to reach its radius.
- Goals set from the D-07 telemetry and the pack's ratios (the owner
  may change them in `data/`): projectile 10,000 to 25,000 (the pack's,
  rate of fire first); beam 3,000 to 27,500 (the pack's divided by 100,
  the owner's standing rule for laser goals, since the reactor gives
  7,200 energy an hour; overheat chance 13,000 and duration 19,000
  stay); Ion Pulse 250 to 1,250 (the pack's divided by 20, so the first
  equals today's 1.5-hour radius goal); Capacitor 3,600 s and Regulator
  50,000 HP (P-01, P-02); Rear Jets 18,000 s of thrust (the bot thrusts
  half of the time, so P-03's 10 hours of flying is 18,000 s).
- Telemetry (v0.45.0, 30 minutes, seeds 1 to 3): gun goals at 8.8 to
  23.0 h; Ion Pulse 1.4 h (radius), 2.2 h (expansion), 4.3 h (damage
  and push), 7.2 h (cooldown); Capacitor 2.9 to 3.1 h; Rear Jets about
  20 h at the old 36,000 s, so 10 h now. The bot never fires the beam
  and is invincible, so the beam goals and the Regulator (shield HP
  regenerated) cannot be measured yet: gaps for the owner.
- `DualLaser` comes at beam damage rank 8 (22,000 energy) instead of its own
  75,000 counter; the badge keeps its id. The other milestones (inner-wing
  blasters, third nose blaster, rank 10 beam sweep) are reported by
  `hasMilestone` and drawn by the ship layers (Stages 7 and 12); they do not
  change the simulation. Superseded on 2026-12-18 by PR #98 and by PRs #95
  and #97: in Survival Mode each active blaster mount fires its own projectile,
  the wing beams start at the wing-tip mounts, and the rank 10 sweep is visual
  only.
- Ion Pulse: in Survival the tracks replace the campaign values; the ring
  carries its own expansion time, damage and push. The secondary pulse
  is scheduled 0.25 s after a player ring fades, fires with half the
  damage and push, emits `ion:fired` with `secondary: true`, and is not
  counted by mastery or by the `skills.ionPulse` statistic.
- Nose Beam: unavailable until the Alien Laser is picked up
  (`run.arsenal.alienLaser`); its reach grows at `reachSpeed` from the
  nose during a sweep. The Alien Laser enters the Survival spawn table at
  rarity 8, eligible from Structural Integrity level 5 until picked up.
  A Battery Pack spawns only once the beam is unlocked.
- The Capacitor, Regulator and Rear Jets are mastery tracks
  (`shieldCapacitor`, `shieldRegulator`, `rearJets` in `arsenal.json`)
  fed by `shieldSeconds`, `shieldRegenerated` and `thrustSeconds`
  (`endless/ship-mastery.ts`), counted in Survival only. P-07 holds:
  `tests/integration/simulation.test.ts` plays Survival with the jets at
  their maximum, and F1, F4, F8 and F10 stay green (at 3x until v0.128.0).
- The Hangar shows a rank column (0 to 10) and one row per milestone
  with the track and rank that unlocks it. In Futuristic each track,
  milestone and ship component is a card of one of six ship parts.

### 20.6 Modular ship layers

Draw order, back to front (owner): engine glow, engine, beam weapon,
hull, projectile weapon modules, decal, shield. All layers share the
ship transform (position and facing from the simulation) and use one
mount table per style. The layer state is derived every frame from the
world, never stored as a second truth.

| Layer             | Variations | Driven by                    | Colour |
| ----------------- | ---------- | ---------------------------- | ------ |
| Hull              | 10         | Structural Integrity level   | Hull   |
| Shield            | 10         | Shield Capacitor rank        | Hull   |
| Engine            | 10         | Rear Jets rank               | Hull   |
| Projectile weapon | 10 + mods  | Projectile damage rank       | Decal  |
| Beam weapon       | 10 + mods  | Beam damage rank             | Decal  |
| Ion Pulse effect  | by track   | Ion Pulse ranks              | Decal  |

- The other projectile and beam tracks each drive their own module
  (Loading Belt, Targeting Sensor, Blaster Barrel; Laser Regulator,
  Focus Adjuster, Collider, Charging Chamber, Heat Sync), never one
  merged sprite.
- Which variation a level or rank shows is set by P-16. Mount
  positions are approved by the owner from the Stage 7 layer sheet.
- The shield's glow in the hull colour is set by P-17.

Implementation notes (v0.46.0, Stage 7):

- `shipLayers` (`js/modules/render/ship-layers.ts`) derives the layers
  from the world every frame; nothing is stored. Outside Survival every
  layer shows variation 1 and only the base mount modules, whatever the
  counters hold (D-13). The decal layer has no variation of its own.
- The projectile and beam layers take their damage track's rank; their
  other tracks are modules with their own variations. Structural
  Integrity counts its level as the rank.
- `MOUNT_TABLES` (`js/modules/render/ship-mounts.ts`) gives one table
  per style; all three use today's anchors until each style's ship art
  exists. Every layer is drawn through one translate and rotate.
- Without a decal colour, weapons keep today's orange and magenta and
  the Ion Pulse ring stays white. With one, shots, beams, weapon parts
  and the ring's glow take it, keeping their light cores (D-15). A Modern weapon
  colour or a Futuristic effect replaces it for that weapon (v0.59.0).
- The mount positions and open questions for the owner are in
  `docs/architecture/modular-ship.md`.

### 20.7 Spawning

The planned collectables join the Survival spawn table with the rarity of
their next upgrade. Existing spawn priorities, the Quartermaster perk and
the boss defeat drops keep working; the Quartermaster also works on
decimal rarities. Planned collectable ids are listed in
`docs/tracking/spawns-manifest.md`, Section 4.

Built in v0.43.0; `alienLaser` joined the table in v0.45.0 (rarity 8,
from Structural Integrity level 5, once a run). The P-20 rarities are
in force, Star Energy is a consumable at rarity 4, and the Quartermaster
moves only consumables; component pickups keep the rarity of their next
level.

### 20.8 Approved proposals

Each row answers a missing number or rule (M-01 to M-14, D-10, D-12).
The owner approved all of them on 2026-12-13 ("as recommended"). The
goal rows (P-01 to P-03) stay provisional until the D-07 telemetry
reports play time, as recommended.

| Id   | For        | Proposal                                              |
| ---- | ---------- | ----------------------------------------------------- |
| P-01 | M-01       | Capacitor goal: 3,600 s of active shield              |
| P-02 | M-02       | Regulator goal: 50,000 HP regenerated (provisional)   |
| P-03 | M-03       | Rear Jets goal: 36,000 s of thrust; no burst control  |
| P-04 | C-04, D-05 | Armour Plating 0.9 per level, 9 at most; min hit 1    |
| P-05 | M-04       | Thrusters: drag 1.2 / (1 - 0.05 x level), 2.4 at most |
| P-06 | M-05, M-06 | Capacity `round(base + step x level)`, exact maximum  |
| P-07 | C-12, M-03 | Rear Jets reach 3x only if F1 to F11 stay green       |
| P-08 | C-05       | Structural Integrity +90 HP per level, 1,000 at most  |
| P-09 | M-07       | Welding Tools repair 30 hull; Star Energy 50 shield   |
| P-10 | M-08       | Rarity above 8: cooldown and recovery from a fit      |
| P-11 | M-11       | "45 % of screen" means 45 % of the arena width        |
| P-12 | M-09, M-10 | Beam reach speed 600 to 3,000 px/s                    |
| P-13 | D-10, M-12 | Ion Pulse track values and the secondary pulse        |
| P-14 | A-06       | Rank 10 beam sweep: 100 degrees over 1 s              |
| P-15 | C-04       | `hullPlate`, `shieldUpgrade` become the new parts     |
| P-16 | M-14       | Variation shown = `max(1, rank)`, for every layer     |
| P-17 | C-13       | Shield glow in hull colour, with a light core rim     |
| P-18 | M-13       | Campaign keeps lives; no shield or hull pools         |
| P-19 | Magazine   | Campaign magazine unchanged (20, +20)                 |
| P-20 | Spawning   | Adopt the pack's consumable rarities in Survival      |

Reasoning:

- **P-01 to P-03 (goals).** The Survival Shield power-up is active 15 s
  of every 40 s, so 3,600 s of active shield is about 2.7 hours of
  Survival play with the shield used on cooldown. 50,000 HP regenerated
  takes at least 4 hours: at the Regulator's mean rate (5.5 HP/s) over
  the 25 s cooldown of every 40 s cycle, with the shield always low.
  36,000 s of thrust is about 10 hours of flying. All three are
  placeholders until the D-07 telemetry measures real play. No burst
  control is added: "propulsion" is the thrust input the game already
  reads, so no new key is needed.
- **P-04 (Armour Plating).** D-05 caps the reduction below the smallest
  damage, so a hit always costs something. The smallest Survival damage
  is a bullet's 10 (before sector growth), so the reduction stops at 9:
  0.9 per level over 10 levels. The pack's 5 to 50 would reduce bullets,
  heavy shots and contact to 1 from the first sectors on, which removes
  most of the hull's danger. If the owner prefers the pack's 5 to 50,
  the minimum of 1 still applies.
- **P-05 (drift).** Coasting distance is speed divided by drag
  (`physics.drag`, 1.2 today). Halving the drift doubles the drag, so
  the reduction `0.05 x level` gives drag `1.2 / (1 - reduction)`: 2.4
  at level 10. Braking drag (3.5) does not change.
- **P-06 (capacity steps).** Magazine: 50 + 47.5 per level, rounded half
  up (98, 145, 193, ..., 1,000). Energy cell: 50 + 49.5 per level
  (100, 149, 199, ..., 5,000). Both reach the maximum exactly.
- **P-07 (Rear Jets).** Speed changes spawn safety, mercy radius timing
  and F1 to F11 (a 3x ship crosses the arena in 1.4 s). Stage 4 tests
  the 3x value; if an invariant fails, the multiplier is capped at the
  highest value that passes and the result goes to the owner. It passed;
  the owner lowered it to 2x on 2026-12-29 for easier steering.
- **P-08 (hull).** The pack's 100 to 1,000 HP over 10 levels is 90 per
  level. Today's hull reaches 500 in 40 pickups of +10.
- **P-09 (repair amounts).** Today's Welding Set repairs 30 hull
  (`hull.weldRepair`); keeping it avoids a balance change. Star Energy
  restores 50 shield HP, the Capacitor's base value, so one pickup is
  a full shield at the start of a run.
- **P-10 (rarity above 8).** Cooldown times recovery stays between 510
  and 595 across today's table, and a power fit over rarities 4 to 8
  gives an exponent of 1.76. For a rarity `r > 8`:
  `cooldown = 450 x (r / 8) ^ 1.76` and `recovery = 540 / cooldown`.
  That gives rarity 9: 554 s, 0.98; rarity 12: 919 s, 0.59; rarity 15:
  1,360 s, 0.40. Decimals between integers up to 8 are interpolated in
  log space (rarity 7.5: 397 s, 1.43).
- **P-11 (45 % of the screen).** The arena is 1,280 by 720. 45 % of the
  width is a 576 px radius, plus 5 % (64 px) from the Frequency
  Modulator: 640 px. At 640 px a pulse from the centre reaches both side
  walls. The height (324 px) would be below today's best of 400 px.
- **P-12 (beam reach speed).** Today the beam reaches its full length at
  once. Proposal: the reach grows at 600 px/s at the start (0.5 s to the
  start range of 300 px) and 3,000 px/s at best (0.49 s to 1,470 px),
  so a longer beam does not feel slower.
- **P-13 (Ion Pulse).** Pulse Generator radius 300 to 576 px (Survival
  never goes below today's extended 300 px). Frequency Modulator: ring
  expansion 0.75 s to 0.3 s, and +64 px at rank 10. Ionizer: damage 20
  to 100 (today's values) and push of regular enemies 0 to 120 px;
  bosses keep today's push to the ring's edge. Coolant Plasma: cooldown
  20 s to 10 s. The Ionizer's rank 10 multiplies the cooldown by 1.15
  after Coolant Plasma (11.5 s at best). The secondary pulse starts
  0.25 s after the first ring fades, with half the damage and half the
  push at the same radius, and never counts as a player pulse.
- **P-14 (beam sweep).** 100 degrees per second keeps the sweep readable
  and well under the snap rule. With Reduce motion the beams fade in
  place instead.
- **P-15 (retired collectables).** `hullPlate` becomes Structural
  Elements and `shieldUpgrade` becomes the Shield Generator part, so no
  two collectables raise the same value. Saves migrate their levels
  (Stage 3).
- **P-16 (variations).** A rank or level runs from 0 to 10, which is 11
  states for 10 variations. Ranks 0 and 1 both show variation 1, and
  rank 10 shows variation 10, so the final variation marks the maximum.
- **P-17 (shield colour).** Today's shield is green (`#39ff14`). In the
  hull colour, a dark custom hull would hide it, so the shield keeps a
  light core rim like player shots (D-15).
- **P-18 and P-19 (campaign).** D-13 keeps the campaign's look to the
  base layers, and the campaign has lives, so it gets no pools and no
  component progression. Its magazine stays 20 with +20 Ammo Storage.
  Each Ammo Storage also counts as one level of the Ammunition Magazine
  of Survival (owner, 2026-12-28: both modes count together).
- **P-20 (consumable rarities).** The pack gives Welding Tools rarity 2
  (today 3), Bullet 2 (today 4), Ammo Box 5 (today 7) and Battery Pack 5
  (today 6). Adopting them makes consumables commoner in Survival; the
  spawn manifest's measured totals are re-measured in Stage 4.

### 20.9 Settled points

All three were settled by the owner on 2026-12-13.

- **O-01, the passive shield pool: confirmed.** The shield absorbs only
  while the Shield power-up is active (damage rule 1) and regenerates
  during its cooldown. Today's always-on Survival shield pool, which
  regenerates after 3 s without damage, ends in Stage 5.
- **O-02, perk names: renamed.** The perks `capacitor` and `plating`
  share words with the Shield Integrity Capacitor and Armour Plating.
  Their displayed names are now Reactor Booster (Pojačivač reaktora) and
  Shield Booster (Pojačivač štita); the ids stay.
- **O-03, reference art: supplied in part.** The owner supplied two
  reference sheets (`docs/assets/references/`, see its README): ten
  variations of every ship layer, and a style sheet of player ships,
  enemies, bosses, projectiles, skills and explosions. They guide the
  Futuristic style and the layer progression of every style. They are
  references, not game assets: nothing in them ships until the owner
  supplies production art with a recorded source and licence (D-16).
  `Futuristic3D.jpg` itself is still not in the repository.

### 20.10 Owner decisions

Answered on 2026-12-13. D-07 is still open: the goals are provisional until play
time is measured. Rule A-01 stays as written unless it breaks a fairness
rule; then it goes back to the owner.

| Id   | Decision                                                      |
| ---- | ------------------------------------------------------------- |
| D-01 | Retro 8-bit pixel art is the default style                    |
| D-02 | One Survival run per player; upgrades outlive it since D-15   |
| D-03 | Replaced by D-15 (mastery belonged to the run)                |
| D-04 | Keep the timed Shield power-up (Q)                            |
| D-05 | "Armour Plating"; every hit costs at least 1                  |
| D-06 | Fit today's rarity table and interpolate decimals             |
| D-07 | Measure play time first, then set the mastery goals           |
| D-08 | The pack's order: rate at 10,000, range at 15,000             |
| D-09 | Keep overheat and duration; speed = reach growth per second   |
| D-10 | The pack's four Ion Pulse tracks; details set in Stage 1      |
| D-11 | Rear Jets in Survival only; fairness suite must stay green    |
| D-12 | Missing numbers proposed in Stage 1 for owner approval        |
| D-13 | Campaign shows the base variation of every layer              |
| D-14 | Style saved on the device and in the profile, checked by tier |
| D-15 | Upgrades last for good; campaign and Survival count together  |
| D-15 | Shots keep a fixed shape and a light core; glow in decal      |
| D-16 | Art briefs written here; the owner supplies or licenses art   |
