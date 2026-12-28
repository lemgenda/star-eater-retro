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
| 1, 0 | Boss | 1 + health | Seconds until it can attack |
| 0, 1 | Shot | Seconds left | Size |
| 0, 1 | Beam or danger zone | Seconds left | Minus the warning left, or 0 |
| -1, 0 | Collectable | Gold Star 1, others 2 | Size |
| -1, 0 | Announced Gold Star | 0.5 | Minus the seconds until it comes |
| -1, 0 | Eye of a boss | 2 | 0 |

Beams and zones are shown at their point nearest to the ship. Seconds stop at 2.

`status` is new: 21 values from 0 to 1 (`describe` names them). The model file
in use does not take them.

## Rewards

The values of the roles are those of the first simulator, with the softer wall
penalties of the owner's newer copy. Where the real game differs:

- A lost life costs `dmg` x 1.5. Survival has hull and shield instead: losing
  all of both costs as much as three lives, less costs its share.
- `hit` is paid once a step, also for hits on a boss; a beaten boss pays `kill`.
- `star` is paid for every collectable, times 1 for a Gold Star and 2 for the
  others.
- `shieldUse` is paid when the Shield really goes up.
- A new power or component pays what a ship upgrade paid.
- `hunter` and `assassin` do not start at a later wave; use `level`.
