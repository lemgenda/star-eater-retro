# Audit Summary Before Version 1.0

Final audit, [plan](../implementation-plan.md) section 8, versions v0.125.2 to
v0.130.0. What is done and what is open stands only in the
[checklist](checklist.md).

## Reports

| Stage | Report                                                   |
| ----- | -------------------------------------------------------- |
| S1    | [Code](01-code-architecture-audit.md)                    |
| S2    | [Looks and screens](02-visuals-vfx-responsive-audit.md)  |
| S3    | [Sound and music](03-audio-sfx-music-audit.md)           |
| S4    | [Logic and balance](04-logic-mechanics-balance-audit.md) |
| S5    | [Tests](05-test-coverage-qa-audit.md)                    |

## Numbers changed, all approved by the owner

| Number              | Before        | Now                          |
| ------------------- | ------------- | ---------------------------- |
| Welding Set         | 30 HP         | 30 HP, at least 10 % of hull |
| Bullet Pack         | 5 bullets     | 5, at least 5 %              |
| Battery Pack        | 50 units      | 50, at least 5 %             |
| Rear Jets, at most  | 3 x           | 2 x                          |
| Survival, new start | from level 76 | or from the last checkpoint  |

The first three hold in Survival only.

In the campaign the mini boss of level 7 now takes 12 bombs (was 8), and each
of the two on level 11 takes 9 (was 6), as the owner asked on 2026-12-29. The
test pilot won all flights on both levels before and after; the fights last
about 10 s longer.

Campaign levels of 5 enemies or more send every second one 20 seconds later
(v0.130.0, owner, 2026-12-29).

## Found at the end

- [x] **R1.** Seconds of thrust and of active shield did not count in the
      campaign, although both modes should count together. Fixed in v0.128.20
      (`countThrust`, `survivalSystem`).
- [x] **R2.** The hangar did not say why a value stood still. Each card now says
      what raises it, and that nothing counts while a test option is on
      (v0.128.20).

## Published site and server, looked at by reading only

- The build holds no recorder of F8, no code of the AI player and no fixtures of
  the browser gate. The AI model file stays on purpose (owner).
- The database has all 26 migrations, no broken links between its tables, and a
  point to restore from.
- The limit of 10,000 neurons is checked before each picture; the counts of past
  days are deleted every night.
- The version answered by the site on 2026-12-29 was v0.125.1.

## Test flights of the campaign

Levels 1 to 15, 12 flights each, test pilot with a delay of 0.15 s: every level
can be cleared, no flight got stuck, and the results of v0.128.20 equal those
of v0.125.1.
Hardest for the test pilot were levels 3, 9 and 14 (1 of 12) and level 10 (2 of
12). With two groups of enemies it wins, of 24 flights each: level 3 13 times
(before 5), level 6 15 (3), level 9 10 (2), level 14 4 (1). From about level 40
it loses within 13 s, so its flights say nothing about late levels. The test pilot is weaker than a player, so this is no proof that they are
too hard.

## Not tested

- Time per frame on a slow device.
- The pictures of the last boss (level 75), all animations and the HUD in every
  mode and size.
- The sound on the live site, by ear.
- Swiping between cards on a real phone.
- Screen readers with a person.
