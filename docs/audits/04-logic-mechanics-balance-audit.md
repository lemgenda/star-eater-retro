# Audit 4: Logic, Mechanics and Balance

Final audit before version 1.0, [plan](../implementation-plan.md) section 8.
Started on 2026-12-29 on v0.125.3. **Status: read and measured in part. The
owner approved N2 to N5, and N1 in another form; all are built.**

## What was checked

- Read: course of a run, winning, losing and continuing, damage, shield and
  hull, collisions, StarBlaster, Nose Beam, Ion Pulse, Star Power, upgrades,
  drops, missions, waves, reinforcements, scheduler and movement of bosses,
  perks, score limits of the server.
- Calculated from `data/*.json`: strength of the gun, hull and damage of
  enemies by level, bosses in Survival.
- Flown: the test pilot of `tests/helpers/bot.ts` with a delay of 0.2 s,
  shooting all the time and using Shield and Ion Pulse.
- Read later the same day: attacks and movement of enemies, all boss attacks,
  planning of levels, Santa Adventure, saving and loading.
- Still open: flights of the campaign.

## Errors found

- [x] **L1. An empty gun after "Continue".** Hull, shield and energy were
      filled again, the magazine was not. Whoever lost with no bullets started
      again without a shot. Fixed in v0.125.4 (`continueFromCheckpoint` in
      `js/modules/progression/level-flow.ts`). Test: "continues with a full
      magazine and a full energy cell" in `tests/unit/progression.test.ts`.
- [x] **L2. The specification promised 3 lives after "Continue".** Survival has
      a hull and no lives. The text of section 13.1 is corrected.
- [x] **L3. The Word document about the upgrades was out of date.** It said they
      last for one run. A corrected copy went to the owner. Since v0.120.0 they
      are kept for good. The values compared (shield, regulator, jets, Star
      Power, Ion Pulse) match the game.
- [x] **L5. A damaged Santa save would have stopped the game.** The stored text
      was read without a check for broken JSON, so the start failed instead of
      beginning anew. No such save is known. Fixed in v0.128.1
      (`parseSnapshot`), now the one reader for Santa and for saved games.

Suspected and cleared:

- The limit of 24 shots in the air slows only a full gun that misses.
- The server does not refuse honest scores at high levels. It allows 400 points
  a second, times the factor of the level; 16 enemies returning every 5 s give
  at most 240.
- Hits weaker than the shield generators would pass the shield (rule 2 of the
  damage), but no hit is weaker than 10.

## Main finding: the ship outgrows the start of Survival

The numbers date from the time when upgrades lasted one run. Now a player keeps
them, and Survival still begins at level 76. Levels cleared out of three, mean
of four flights:

| Level | New ship | 30 % upgraded | Full ship | Full ship: hull left |
| ----- | -------- | ------------- | --------- | -------------------- |
| 76    | 0.25     | 3.00          | 3.00      | 99 %                 |
| 100   | 1.00     | 1.75          | 3.00      | 94 %                 |
| 150   | 0.00     | 0.00          | 2.75      | 28 %                 |
| 200   | 0.00     | 0.00          | 2.25      | 27 %                 |
| 300   | 0.00     | 0.00          | 0.00      | 0 %                  |

A full ship needs about 1,000 bullets to be destroyed on level 76; a new one
needs 10. At 26 to 38 s a level it takes about 40 minutes to come from level 76
to 150, where it first gets hard. Four flights are few: the direction is clear,
the exact values are not.

Stronger enemies do not solve it. Mean of six flights of a full ship, hull left
in brackets:

| Damage, hull | Level 76    | Level 100   | Level 120   | Level 150  |
| ------------ | ----------- | ----------- | ----------- | ---------- |
| 1.5 x, 1.5 x | 3.00 (99 %) | 3.00 (94 %) | 2.83 (66 %) | 1.50 (0 %) |
| 2 x, 2 x     | 3.00 (93 %) | 3.00 (80 %) | 2.50 (19 %) | 0.83 (0 %) |
| 3 x, 2 x     | 3.00 (89 %) | 3.00 (55 %) | 2.33 (9 %)  | 0.17 (0 %) |

Even three times the damage leaves the first 25 levels easy, and it closes the
road around level 150.

## Proposals for the owner

Files are those of `data/`.

| No. | Number                  | File: line       | Now | Proposed        |
| --- | ----------------------- | ---------------- | --- | --------------- |
| N1  | Start of a Survival run | `progression:36` | 76  | or a checkpoint |
| N2  | Welding Set repairs     | `endless:19`     | 30  | at least 10 %   |
| N3  | Bullet Pack holds       | `game:63`        | 5   | at least 5 %    |
| N4  | Battery Pack holds      | `game:64`        | 50  | at least 5 %    |
| N5  | Rear Jets, at most      | `arsenal:63`     | 3 x | 2 x             |

- **N1.** A player may begin at level 76 or at any checkpoint (91, 106, 121 and
  so on) they have reached before. Skipped levels give no points, so the full
  way stays worth more. New players notice nothing. The server has to learn the
  start level for its check of the shortest time and the points.
- **N2 to N4.** The gifts are fixed amounts, but the ship grows 10 to 100 times.
  5 bullets last a full gun half a second, and 30 points repair 3 % of a full
  hull. With a share of the maximum a full ship gets 100 hull, 50 bullets and
  250 energy. A new ship gets exactly what it gets today.
- **N5.** At 3 times the speed the ship crosses the arena in 1.4 s. The owner
  found the Santa ship hard to steer, and it was limited to 1.5. 2 keeps a
  clear gain. It takes speed from players who already passed 2, so it is a
  matter of taste: try full jets first.

## Numbers that stay

| Number              | File: line       | Value       | Why it stays          |
| ------------------- | ---------------- | ----------- | --------------------- |
| Damage growth       | `endless:28`     | 1 %         | Full ship ends by 300 |
| Enemy hull growth   | `endless:30`     | 4 %         | As above              |
| Survival boss hull  | `progression:51` | 30 %        | Levels feel right     |
| Survival boss, bomb | `endless:32`     | 10 %        | Ten bombs, 20 s       |
| Campaign boss hull  | `bosses:6` on    | 200 to 5000 | See below             |
| Shots in the air    | `arsenal:8`      | 24          | Slows only misses     |
| Armour, generators  | `endless:4`      | 9, 10       | Fade by level 200     |
| Energy cell levels  | `endless:8`      | 100         | Long goal, about 20 h |

Campaign bosses need 20, 50, 50, 67 and 100 bombs without other help. Three
bombs come every 5 s, so the shortest times are about 33, 83, 83, 112 and 167 s.
All are below the moment the boss gets angry (180 s, the last one 300 s). A
player who gets two of three bombs needs about 168 s for the Biohazard Titan and
250 s for the Cosmic Horror: tight, and Ion Pulse and Star Power help.

## Effect on the AI training

Part 2 of the training flies campaign levels 1 to 15. N1 to N5 touch Survival
only, so they do not hold it up, provided that the open campaign flights find
nothing.

## Next steps

- [x] The owner decided on N1 to N4 on 2026-12-29: N2 to N4 yes. N1
      only from the latest checkpoint or from any save, and going on from
      either never sets the upgrades back.
- [x] Build N1 in that form.
- [x] The owner decided on N5: 2 times is enough.
- [ ] After the training: flights of the campaign, levels 1 to 15 first, with
      more seeds, and flights with the approved numbers.

## Completed changes

- v0.125.4: L1 and L2.
- v0.126.0: N2 to N4, in Survival only.
- v0.127.0: N1 as the owner decided it, "Back to the last checkpoint" in the
  Survival window. Found while checking that upgrades stay (L4): a loaded run
  kept every upgrade except a larger shield from the Shield Upgrades of older
  versions. Fixed in `fitComponents`.
- v0.128.0: N5, the Rear Jets reach 2 times the speed.
- v0.128.1: L5, and misplaced comments put right.
