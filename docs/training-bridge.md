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
    `admiral`; `berserker`, `sentinel` and `pirate` fly a wingman (see below). An
    unknown one counts as `campaign`.
  - `mode`: `campaign` or `endless` (Survival). Without it the role `campaign`
    plays the campaign and every other role Survival.
  - `level`: 1 to 75 in the campaign, 76 or more in Survival.
  - `max_steps`: 3600 without it, one minute of the game.
- `{"cmd":"step","action":{...}}` moves the game by 1/60 of a second and answers
  with the observation, `reward`, `terminated`, `truncated` and `info`.
- `{"cmd":"describe"}` answers with the names of the `status` values and of
  the roles in their order, and the number of campaign levels.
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

## Lessons of the Scripted Pilot

`scripts/training-lessons.ts` is the second way into the same game. The model
flies several campaign levels side by side, and for every step the scripted
pilot (`tooling/bot-pilot.ts`) says what it would have done there. The model
learns that answer, so it practises in the trouble it gets itself into. The
trainer of the suite is `training/rl/train_shooter_lessons.py`.

The only argument is an order in JSON:

- `{"seats":12,"seed":900000000,"levels":{"15":12,"7":4}}` is practice without
  an end. A level comes up as often as its number says.
- `{"seats":12,"lessons":[{"level":15,"seed":30001}]}` is a test: each lesson is
  played once, then its seat answers zeros.

`seats` is 1 to 64. A lesson ends with the level, with the last life or after
three minutes of the game. Input and output are blocks of 32-bit floats, one
row for each seat; the first block of rows comes without an action.

| Row | Values |
| --- | --- |
| 0 to 324 | `ego`, `entities`, `entity_mask`, `status`, as above |
| 325 to 331 | the pilot's action, in the order below |
| 332 to 338 | `done`, `won`, `level`, lives lost, boss hull, seconds, `seed` |
| 339 to 347 | by how much the pilot likes each `move_dir` less than the best |

An action has seven values: `move_dir`, `aim_x`, `aim_y`, `fire`, `dash`, `ion`
and `beam`. Values 332 to 338 describe a lesson that just ended and are zero
until then; the same row already shows the next lesson. The hull is the
share the boss had left, 0 after a win and -1 if it never came.

The last nine values are the pilot's own danger scores. A harmless detour costs
a few points, a live danger zone 800. They matter: with the pilot's move alone
the model won 189 of 300 unused boss fights, with these costs 280.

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

## Wingmen of Survival

The roles `berserker`, `sentinel` and `pirate` fly a wingman: a friendly ship
that a pickup calls for 20, 20 and 40 seconds (`docs/game-design-spec.md`,
Section 13.5). Names and shapes of the observation, the action and the model
files stay as in version 2. Only the table of roles grows from 7 to 10 rows:
`role_id` 7 is `berserker`, 8 `sentinel` and 9 `pirate`. The first seven rows
and all other weights of an older checkpoint stay as they are.

### An Episode

- One call. It ends (`terminated`) when the time is over or the wingman is shot
  down. `level` is 76 or more; the campaign is refused.
- The model flies the first ship. The rules of the game fly the second one of a
  Berserker or Sentinel pair, and a scripted pilot flies the player.
- `ship`, 1 to 10, sets the level of the player's parts, on which the strength
  of the wingmen depends. Without it the seed draws one. The seed also draws the
  moment of the call, within the first ten seconds of the fight.
- `"pilot":"rules"` lets the rules of the game fly the first ship as well, and
  `action` is ignored. `info.action` then says what the rules did in the words
  of the model: a teacher for a first round of imitation, and the mark a trained
  model has to beat.
- Three things differ from the game, for the training only. The player is made
  whole below 35 % of its shield and hull, so a call lasts its time. In the role
  `pirate` the player leaves the collectables alone, and at least two useful
  ones are on the field; Survival itself drops two or three a minute.
- Between two levels the bridge steps on by itself until the fight goes on.

### What Differs in the Observation

The wingman stands in the place of the ship. Friends are rows of a new kind,
-1, -1 in columns 4 and 5, and always come first:

| Friend | Column 6 | Column 7 |
| --- | --- | --- |
| The player, always row 0 | 1 + hull | Shield |
| Another wingman | Shield and hull together | 0 |

| Value | For a wingman |
| --- | --- |
| `ego` 6 and 7 | Its own hull and shield |
| `ego` 9 | 1 while a Berserker recharges |
| `ego` 11 | Always 1: it has no magazine |
| `ego` 13 | Share of its time that is over |
| `shieldReady`, `gun` | 0 while a Berserker recharges |
| `ionReady`, `beamReady` | Berserker only; always 0 for the others |
| `beamEnergy` | Charge of its laser |
| `lives` | Hull of the player |
| `starPower`, `warped`, `combo` | Always 0 |

What the pilot of the player sees does not change: the wingmen are not in it.

### What Differs in the Action

- `aim_x` and `aim_y` turn the nose at any time, also in flight and without
  `fire`. A length below 0.1 leaves it where it is.
- `dash` does nothing. `ion` and `beam` work for a Berserker only.
- A Berserker below 10 % of its shield, or with nothing left to fire, holds its
  fire and recharges until the shield is full. The rules decide this, not the
  model; the model has to fly it out of reach.

### Rewards of the Wingmen

`info` has `damage`, `blocked`, `collected`, `destroyed` and `playerHull` beside
the usual values.

| Paid for | Berserker | Sentinel | Pirate |
| --- | ---: | ---: | ---: |
| Damage of one blaster shot | 0.1 | 0.02 | 0.02 |
| The same on the target of its role, extra | 0.2 | 0.08 | 0 |
| A ship destroyed | 1 | 0.2 | 0.1 |
| A shot caught that was bound for the player | 0 | 1 | 0 |
| A collectable | 0 | 0 | 2 |
| Coming nearer to one, per half arena | 0 | 0 | 0.8 |
| Its own shield and hull, all of it | -1 | -0.5 | -2 |
| The player's shield and hull, all of it | -0.5 | -4 | -0.5 |
| A step beside the player | 0 | 0.005 | 0 |
| A step out of reach while recharging | 0.01 | 0 | 0 |
| Being shot down | -2 | -2 | -2 |

The target of a Berserker is a boss, then the ship with the most hull; that of a
Sentinel the ship nearest to the player.

## The Admiral of LemNet

The role `lemnet` is the enemy: an Admiral that buys a fleet for every round and
commands it against the player (`docs/implementation-plan.md`, section 10). It
needs a model of its own: its inputs and actions have nothing in common with the
roles above. The old role `admiral` flies the ship of the player and is not it.

### Its Reset

| Field | Values | Without it |
| --- | --- | --- |
| `role` | `lemnet` | |
| `seed` | a whole number | 42 |
| `buyer`, `commander` | `model` or `rules` | `model` |
| `opponent` | `bot` (the test pilot) or `model` | `bot` |
| `round` | the first round, 1 and up | the seed draws 1 to 40 |
| `rounds` | rounds of the episode | 10 |
| `ship` | parts of the player, 0 (bare) to 10 | the seed draws 0 to 6 |

The test pilot reacts 8 to 24 steps late, as the seed draws. With `rules` the
fixed rules of the game take that part: the bar a model has to beat.

### Whose Turn It Is

Every answer names in `turn` who decides next and holds the inputs of that side
only; the others are `null`. The next step answers for that side, in `admiral`:

| `turn` | Inputs | The step sends |
| --- | --- | --- |
| `buyer` | `buyer` | `{"choice": n}` |
| `commander` | `commander` | `{"units": [...], "reserve": 0 or 1}` |
| `player` | `player`, as for `campaign` | `{"player": {...}}`, a usual action |
| `over` | none | reset |

- The buyer chooses a strategy first, then one good after another, until it
  chooses to stop (the last choice) or nothing fits the budget. `mask` says what
  is allowed; anything else is an error. So a purchase is always legal.
- The commander decides every 0.25 seconds of the fight. `player` comes up only
  with `opponent: "model"`, once every step in between.
- `terminated`: the player is destroyed, the Admiral has won. `truncated`: all
  rounds are over.

### What the Admiral Sees

Both sides get `track`: 16 rows of 12 values, what the player did in the last
four seconds of the fight, the newest last. Rows not flown yet are 0. Beside it
`state` holds habits seen since the run began: how it turns, the middle of where
it flies, and whether it flees from ships. A memory in the model (GRU) can learn
more about one player over the rounds.

| Side | Input | Shape | Holds |
| --- | --- | --- | --- |
| Buyer | `state` | 31 | Round, budgets, ship and habits, choices |
| Buyer | `basket` | 38 | Pieces of each good bought so far |
| Buyer | `mask` | 7, then 39 | Allowed choices |
| Commander | `state` | 34 | Round, defences, habits, strategy, waiting ships |
| Commander | `units` | 15 x 17 | 10 rows for ships, then 5 for bosses |
| Commander | `unit_mask` | 15 | 1 where there is a unit |
| Commander | `attack_mask` | 15 x n | Own choice, then the attacks of bosses |

`describe` lists under `admiral` the names of the strategies, goods with their
prices, attacks and columns of the track.

### What the Commander Orders

One entry for every row of `units`; rows without a unit are ignored:

| Field | Meaning |
| --- | --- |
| `go` | 0: fly as it always does; 1: fly to `x`, `y` |
| `x`, `y` | The place, measured from the player: 1 is 500 pixels |
| `hold` | 1: start no attack (ships only) |
| `attack` | Bosses: 0 its own choice, else the place in the list of attacks |

`reserve: 1` sends the ships an Ambush holds back. Speeds, warnings, cooldowns
and damage stay those of the game; a boss flies only where its own movement
allows.

### Rewards of the Admiral

`rewards` has one number for each side.

| Paid for | Commander | Buyer |
| --- | --- | --- |
| The player's whole shield and hull | 4, at once | 4, when the round ends |
| The player destroyed | 5 | 5 |
| Its whole fleet lost | -1, by price | 0 |
| Budget left over | 0 | up to a quarter more of the above |

`info.rounds` lists every round that is over: `round`, `strategy`, `damage` (the
share of the player's whole shield and hull), `budget`, `spent` and `won`. A fight
that is broken off after 180 seconds is listed too. Measure a model and the fixed
rules over this list: `info.damage` alone is the damage of the last round.

### From the Trainer into the Game

`training/rl/export_admiral_game.py` of the training suite writes two files from
a checkpoint: `public/models/lemnet_admiral.bin` with the numbers of both models,
and `tests/fixtures/admiral-reference.json` with answers to made-up inputs.
`tests/unit/trained-admiral.test.ts` compares the game with those answers, so
both files change together. The layout of the first one is the length of a
header (32 bits), the header (JSON, the shape of every tensor by name) and the
numbers (32-bit floats, little endian). The heads that only the training needs
are left out.

In the game each decision is asked for a moment later than in the training.
`js/modules/ai/trained-admiral.ts` gives the models what they know from there:
the record of the strategies before the last round was judged, and the track of
the player up to the order before.
