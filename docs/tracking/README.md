# Tracking

Audit results and tracking manifests for the gameplay systems. The data
files (`data/*.json`) and the registries in the code stay the source of
truth; these documents index them, explain the logic in one place and
record what was measured.

| Document               | Holds                                             |
| ---------------------- | ------------------------------------------------- |
| `upgrades-manifest.md` | Player upgrades and their logic, by mode          |
| `spawns-manifest.md`   | Item spawns: logic, rarity, intervals, benefits   |
| `systems-manifest.md`  | Levels, enemies, bosses, scoring, saves, measures |
| `completion-report.md` | Milestones, evidence, blockers, readiness         |

The open work is in `docs/implementation-plan.md`.

## Keeping Them Current

`tests/unit/tracking-manifests.test.ts` runs with `npm run check` and
fails when:

- a collectable kind, reward, perk, mastery counter, mastery track or
  badge is missing from its manifest;
- an enemy type, boss or achievement is missing from
  `systems-manifest.md`;
- a row of either spawn table in `spawns-manifest.md` quotes a rarity,
  first level, cooldown or recovery the data does not have.

Update the manifest in the same commit when a change touches
`data/*.json`, `PICKUP_EFFECTS`, the spawn rules, `REWARD_IDS`, the
mastery sources, the perk list, the stats contract or the hangar
profile. Values the test cannot check (benefits, measured means,
formulas) are reviewed by hand in the same commit.

The measured columns come from the scripted bot (`tooling/bot-pilot.ts`)
with the `invincible` option over three seeds; the
next section describes the method. Re-measure them when a change moves
spawn timing or level pacing.

## How the Numbers Were Measured

Numbers marked **measured** come from the scripted bot with the `invincible`
option and the seeds 11, 22 and 33, first run on 2026-12-13:

- a full campaign from level 1 to the level 75 victory (2,019 s to 2,218 s of
  active play per run);
- 30 minutes of Survival Mode from level 76. Re-measured on 2026-12-30 at
  v0.134.0 (seeds 11, 22 and 33): mean level 102.3, 68.4 s per sector, with
  wingman calls (Pirate 7.0, Sentinel 4.7, Berserker 3.7). See
  `docs/audits/04-logic-mechanics-balance-audit.md` for the full summary.

The bot is a test tool, not a player: it does not chase every pickup. Counts of
pickups it left behind are an upper bound for a skilled player. Pickups that the
game itself removed do not depend on the bot.
