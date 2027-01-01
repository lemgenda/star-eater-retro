# Santa Season 2026/27: Event Design

Built in v0.81.0 for the season of 2026/27. **Every player with an account can
play it since v0.95.0** (owner, 2026-12-27; before that staff only). The switch
is `SANTA_ACCESS` in `shared/santa-season-2026.ts`. Guests have to register first.

## Decisions of the Owner (2026-12-26)

1. Only staff play at first; the owner opened the event to everyone on
   2026-12-27.
2. Lives go back to three at midnight in Zagreb. Without lives the player waits
   until the next day.
3. The skill level of each day is fixed, see the table below.
4. A run that is closed goes on later, also on another day. Each player has one
   run.
5. A Present is one point. The event has its own high score list.
6. Of equal scores, the one reached first is ahead.
7. The nickname token belongs to the account, cannot be given away and is used
   only when the nickname really changes.
8. A nickname cannot be changed without a token. Every registered player who
   holds none gets one each 30 days. This holds for all players and all year.
9. No achievements this season.
10. The Santa ship flies at most 1.5 times as fast as a new ship. Everything else
    follows the skill of the day.

## Calendar

All boundaries are in **Europe/Zagreb** time. The event runs from 15 December
2026, 00:00, to the end of 15 January 2027. The server reads the calendar
(`shared/santa-season-2026.ts`) and sends the values to the game, so a changed
clock on a device has no effect.

| Days                           | Skill level               |
| ------------------------------ | ------------------------- |
| 15 to 24 December              | 1 to 10, one a day        |
| 25 December                    | 10                        |
| 26 to 31 December              | 9, 8, 7, two days each    |
| 1 January until noon           | 10                        |
| 1 January from noon, 2 January | 6                         |
| 3 to 10 January                | 5, 4, 3, 2, two days each |
| 11 to 15 January               | 1                         |

## The Run

- An invitation opens once when the game starts, and again from a button on the
  start screen. It shows the lives and skill of today, the player's Presents and
  the high scores, and offers the Modern and the Futuristic style. The style and
  the Santa ship are lent for the run; the player's own come back after it.
- Survival levels, with the Santa ship at the skill level of the day in every
  part and every weapon. A new day counts from the next level on.
- Unlimited shots, three lives. A destroyed hull costs a life, and the level it
  happened on begins again with a whole ship. Red Rockets (rarity 7) give a life,
  up to nine.
- No ship components and no Alien Laser appear. Repairs, supplies, stars, Save
  and Load Tokens do, and the tokens stay after the event. So does the Pilot
  Change Token, whose ten minutes of play start again with every visit, because
  the server knows the time of the present visit only.
- Badges earned with real use stay with the player. Weapon mastery itself belongs
  to a run in this game (decision D-03), so it ends with the event.
- The run counts for no other board, save slot or statistic.

## Collectables of the Event

- **Present:** 1 point. Rarity 8 at the start, in a straight line to 2 on 23
  December, 23:59; 2 until 2 January, 23:59; then in a straight line toward 10.
- **Last Chance:** from 15 January, 21:00, the rarity is 1 until the end.
- **Nickname token:** rarity 7, from 31 December, 23:59, only for players who
  hold none.

## Server

- `santa_runs` (migration `0016_santa_season.sql`) has one row per player and
  season: Presents and when they were reached, lives and their day, level, and
  the run at the start of its latest level.
- A visit opens with `POST /santa/runs`. The game reports each Present, lost or
  gained life and level start with `PUT /santa/runs`. Only the latest visit may
  write; an older tab or device is told and stops.

### Fair Play

The server sees reports, not play. So it holds each report against what the time
of play can have brought (`server/leaderboard/src/accounts/santa-credit.ts`,
migration `0019_santa_credit.sql`):

- **Presents:** two at the start of the season, then one for each cooldown of the
  rarity of the hour (40 s at rarity 2). A new visit adds nothing.
- **Lives:** they may fall at any time. They rise by one at the start, then by
  one for each cooldown of the Red Rocket (350 s) and of the Santa Life. Without
  lives nothing brings one back before midnight.
- **Time:** from report to report, at most ten minutes each. The time between two
  visits does not count.
- What is too much is not counted and is logged as `santa.reportTrimmed`. The
  player goes on, and a later report catches up when the time allows it.

Known limits: a program that reports at the pace of perfect play, and a lost life
that is never reported, cannot be told from an honest run. Staff can ban such an
account, which takes it off the board.

## Not Built

The source design had six achievements (Xmas Miracle, Fresh Starter, Grinch,
Santa's Right Hand, Elf of the Season, Santa's Little Helper). They wait for a
later season (decision 9).

## Santa Life Collectable and Exchange (2026-12-31)

- **Availability**: in the campaign from level 13 and in Santa Adventure, only
  while the season runs (`santaSeason` of `buildSpawnTables`).
- **Rarity**: Twice as rare as `redRocket` (half the spawn rate / double the
  cooldown).
- **Art**: Futuristic `santa_life.webp`, Modern `collectable-santa-life.svg`,
  and Retro procedural pixel sprite.
- **Exchange (not built)**: Players may trade **3 Red Rockets** for **1 Santa
  Life** during the active Santa season.
