# Tracking

Audit results and tracking manifests for the gameplay systems. The data
files (`data/*.json`) and the registries in the code stay the source of
truth; these documents index them, explain the logic in one place and
record what was measured.

| Document               | Holds                                             |
| ---------------------- | ------------------------------------------------- |
| `project-audit.md`     | Review, findings, fix plan and UX plans           |
| `upgrades-manifest.md` | Player upgrades and their logic, by mode          |
| `spawns-manifest.md`   | Item spawns: logic, rarity, intervals, benefits   |
| `systems-manifest.md`  | Levels, enemies, bosses, scoring, saves, measures |
| `completion-report.md` | Milestones, evidence, blockers, readiness         |

`modular-ship-handover.md` is the closing report of the modular ship prompt pack
(Stages 0 to 13): what was built, measured and left open on 2026-12-14. It is a
historical record. The current handover is `docs/SHIP-ARCHITECTURE-HANDOVER.md`,
the open work is in `docs/MODULAR-SHIP-PROJECT-COMPLETION-CHECKLIST.md`, and
older versions of both are in `docs/archive/`.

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

The measured columns come from the scripted bot (`tests/helpers/bot.ts`)
with the `invincible` option over three seeds; `project-audit.md`,
Section 1, describes the method. Re-measure them when a change moves
spawn timing or level pacing.
