# Training Bridge

`scripts/training-bridge.ts` lets the trainer of the AI player fly the real
game: the simulation of the site, without its pictures and sound. A changed
rule reaches the training with the code. The first simulator,
`scripts/headless_bridge.mjs`, has rules of its own and stays until the owner
changes over.

```sh
node scripts/training-bridge.ts
```

It needs Node 22.18 or later and `npm ci`. One JSON command per line goes in,
one JSON answer per line comes out; messages of the game go to standard error.

## Commands

- `{"cmd":"reset"}` starts an episode and answers with an observation. All of
  this is optional:
  - `seed`: the same seed and actions give the same episode.
  - `role`: `campaign`, `autopilot`, `shepherd`, `ant`, `hunter`, `assassin` or
    `admiral`. An unknown one counts as `campaign`.
  - `mode`: `campaign` or `endless` (Survival). Without it the role `campaign`
    plays the campaign and every other role Survival.
  - `level`: 1 to 75 in the campaign, 76 or more in Survival.
  - `max_steps`: 3600 without it, one minute of the game.
- `{"cmd":"step","action":{...}}` moves the game by 1/60 of a second and answers
  with the observation, `reward`, `terminated`, `truncated` and `info`.
- `{"cmd":"describe"}` answers with the names of the `status` values in their
  order and the number of campaign levels.
- A mistake is answered with `{"error":"..."}`; the bridge goes on.

## Action

- `move_dir`: 0 is none, then clockwise from 1 (up) to 8 (up and left).
- `aim_x`, `aim_y`: turn the ship while `move_dir` is 0 and `fire` is 1. The gun
  shoots where the ship is facing.
- `fire`, `dash` (the Shield), `ion` and `beam`: 0 or 1. The last two are new
  and optional. A power that is not ready does nothing.

## Observation

`js/modules/ai/world-view.ts` builds it, for the training and for the autopilot
of the development server.

`ego` has 16 values: position, velocity, cosine and sine of the facing, lives or
hull, shield, cooldown of the gun, cooldown of the Shield, invulnerability,
ammunition, level / 10, clock of the episode, enemies and bosses / 16,
collectables / 8.

`entities` has the 32 nearest things in rows of 8, `entity_mask` marks the rows
in use. Columns 0 to 3 are the place relative to the ship and the velocity.

| Columns 4, 5 | What it is | Column 6 | Column 7 |
| --- | --- | --- | --- |
| 1, 0 | Enemy | Health, 0 to 1 | Seconds until it can attack |
| 1, 0 | Boss | 1 + health, unmarked 2 + health | Seconds until it can attack |
| 0, 1 | Shot | Seconds left | Size |
| 0, 1 | Beam or danger zone | Seconds left | Minus the warning left, or 0 |
| -1, 0 | Collectable | Gold Star 1, others 2 | Size |
| -1, 0 | Announced Gold Star | 0.5 | Minus the seconds until it comes |
| -1, 0 | Eye of a boss | 2 | 0 |

Beams and zones are shown at their point nearest to the ship. Seconds stop at 2.

`status` is new: 21 values from 0 to 1 (`describe` names them). A model of
version 1, like the file in use, does not take them.

## Model Files the Game Can Fly

`StarEaterOnnxBot` in `js/ai-agent-bridge.ts` gives a model the inputs it names
and refuses one that names an unknown input. Agreed with the trainer on
2026-12-28:

| Input | Type and shape | Version |
| --- | --- | --- |
| `ego` | float32, 1 x 16 | 1, 2 |
| `entities` | float32, 1 x 32 x 8; rows of zeros are empty | 1, 2 |
| `h_in` | float32, 1 x 1 x 256 | 1, 2 |
| `status` | float32, 1 x 21, in the order of `describe` | 2 |
| `role_id` | int64, 1; the place in `SHOOTER_ROLES`, from 0 | 2 |

| Output | Shape | Version |
| --- | --- | --- |
| `move_logits` | 1 x 9; drawn by lot with temperature 0.5 | 1, 2 |
| `aim_xy` | 1 x 2 | 1, 2 |
| `fire_logit`, `dash_logit` | 1 x 1; on above 0 | 1, 2 |
| `ion_logit`, `beam_logit` | 1 x 1; on above 0 | 2 |
| `value` | 1 x 1 | 1, 2 |
| `h_out` | 1 x 1 x 256 | 1, 2 |

Recording your own flight (F8) works on the development server only, since
v0.128.3.

The autopilot (F9 on the development server) flies the campaign as `campaign`
and the other modes as `autopilot`.

## Speed

Measured on 2026-12-28 on a quiet computer with 12 threads, one request at a
time for each process:

| Processes | First simulator | This bridge | Start of this bridge |
| ---: | ---: | ---: | ---: |
| 1 | 5,147 steps/s | 3,350 steps/s | 0.7 s |
| 4 | 12,919 steps/s | 8,431 steps/s | 1.1 s |
| 12 | 11,147 steps/s | 6,654 steps/s | 2.8 s |

With tests running at the same time, one process made 380 steps/s and four made
401, and a start took 5 s.

## Rewards

The values of the roles are those of the first simulator, with the softer wall
penalties of the owner's newer copy. Where the real game differs:

- A lost life costs `dmg` x 1.5. Survival has hull and shield instead: losing
  all of both costs as much as three lives, less costs its share.
- `hit` is paid once a step, also for hits on a boss; a beaten boss pays `kill`.
- A cleared level pays 3. Since v0.125.1 a boss level does too, when its last
  boss falls; before, it paid only `kill`.
- `star` is paid for every collectable, times 1 for a Gold Star and 2 for the
  others.
- `shieldUse` is paid when the Shield really goes up.
- A new power or component pays what a ship upgrade paid.
- `hunter` and `assassin` do not start at a later wave; use `level`.

## Survival Rules Since v0.109.0

The bridge runs the real game, so all of this reaches the training by itself.
Numbers and formulas are in section 13.4 of `game-design-spec.md`.

- **Levels follow the pilot.** A pilot that flies well meets more dangerous
  kinds of enemies, one that loses hull meets weaker ones. The number of ships
  does not change. An episode starts with the form at 0.5.
- **Bosses** come alone and in campaign order at 90, 105, 120, 135 and 150. From
  165 the score of the pilot decides which and how many.
- **Escorts** fly with the bosses from level 165 and do not return. The level
  ends with its last boss, whatever is left of them.
- **Reinforcements** come twice at most in "Kill 'em all" and "Keep 'em coming",
  to a pilot that is fast and has more than 65 % of its hull.
- **Points** for a kill follow the threat of the enemy: 20 to 60 before the
  factor of the level.
- **Unchanged:** missions and goals, at most 16 enemies, damage, pickups, ship
  parts, the campaign and Santa Adventure; observation, action and model files.
- **Numbers published by an admin do not reach the training.** It reads
  `data/difficulty.json`. To train on published numbers, put them into the file.
- Compare models only on runs of the same rules: results from before v0.109.0 say
  nothing about Survival after it.

## Recorded Play of People (v0.122.0)

Beta testers and staff save their runs as small files: the seed, the start of
the run and every control since (`js/modules/recording/`). The script plays them
again on the real game and writes what the model would have seen:

```sh
node scripts/export-play.ts <recordings> <data> [role]
```

- Every `.json` file in the first folder gives a `.jsonl` file in the second.
  Each line is one step of 1/60 s: `step`, `obs`, `action`, `reward`, `done`.
  `obs` is the observation of the bridge before the step, `reward` that of the
  role (`campaign` without one).
- `action` is what the model would have to answer. It steers in eight
  directions, so a stick is rounded to the nearest of them. The keyboard turns
  the ship and starts the engine: with the engine on, `move_dir` is where the
  ship points; without it, 0.
- **Use the version that made the file.** The replay compares the place of the
  ship and the score once a second and stops where they differ; it writes the
  steps before that and says so. Other rules differ at once; another browser may
  round the last digits of a number in its own way and differ later.
- Santa Adventure is not recorded. A recording ends at 30 minutes, at a jump to
  another level and where a lost run goes on.

## Mini Bosses in Survival (v0.124.0)

Levels 80, 85, 95, 100, 110, 115, 125 and so on, every fifth without a big boss,
are fights with one to five mini bosses (`docs/game-design-spec.md`, Section
13.0). The score of the pilot decides which and how many.

- **One change in the observation:** column 6 of a boss is 2 + health while
  damage does not reach it, because the target mark is on another one. The marked
  boss, and any boss that is alone, stays at 1 + health. The same holds for the
  pairs of the campaign. Shapes and names stay, so version 1 and 2 models load.
- As every boss of Survival they take damage from the StarBlaster, the beam, the
  Ion Pulse and Star Power. Azure Bombs are extra; they hit the marked boss.
- Since v0.125.0 the useful items the pilot picks up count in its score, which
  chooses the enemies of the next levels.
- Results for Survival from before v0.125.0 cannot be compared with later ones.

## Mini Bosses (v0.123.0)

Levels 7, 11, 22, 26, 37, 41, 52, 56, 66 and 71 of the campaign are fights with
one or two mini bosses (`docs/game-design-spec.md`, Section 11.6). The names and
shapes of the observation stay the same.

- There are no Gold Stars on these levels: the way on is the Azure Bombs. A model
  that has only seen levels of stars has to learn it.
- Levels 8 to 10 and 12 to 14 have 3, 6 and 10 enemies.
- Finish a comparison of models on the old levels first. Results for levels 7 to
  14 from before v0.123.0 say nothing about them after it.
