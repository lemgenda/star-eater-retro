# Audit 5: Tests

Final audit before version 1.0, [plan](../implementation-plan.md) section 8.
Started on 2026-12-29 on v0.128.10. **Status: map made, first gaps closed. The
whole suite and its coverage have not run on this branch yet.**

## Map

Coverage at the last full run was 94.2 % of lines. Followed import by import,
these files are reached by no unit test:

| File                                   | Tested by                         |
| -------------------------------------- | --------------------------------- |
| `js/main.ts`, `js/above-the-fold.ts`   | Browser gate                      |
| `js/service-worker.ts`                 | Browser gate                      |
| `js/beta.ts`                           | Browser gate                      |
| `js/modules/app/browser-fixtures.ts`   | Is itself part of the gate        |
| `js/modules/audio/music/tick-worker.ts`| Browser gate; 17 lines            |
| `server/leaderboard/src/worker.ts`     | `worker-entry.test.ts`, as built  |
| Five pages of the sandbox              | Browser gate, in part             |

What the names of the tests promise in the areas the prompt asks for:

| Area                               | Judgement                             |
| ---------------------------------- | ------------------------------------- |
| Collisions, damage, shield         | Good: one test for each rule          |
| Drops, rarity                      | Good                                  |
| Levels, win and loss               | Good; campaign flights wait           |
| Wanted threat, waves, bosses       | Good                                  |
| Sound, pause, change of theme      | Good                                  |
| Styles, portraits, staff tools     | Good                                  |
| Sign-in, limits, published numbers | Good                                  |
| Start of a run, Santa, beta desk   | Were missing, closed now              |

## Error found by the new tests

- [x] **T1. The reason why a Santa run stopped was lost.** When another device
      took the run over and the server did not answer the next question, the
      window said only that the server could not be reached. It now says both.
      Fixed in v0.128.11 (`santa-invitation.ts`).

## Added

- `tests/unit/run-starter.test.ts` (v0.128.10).
- `tests/dom/tester-desk.test.ts`: who may report, what is sent.
- `tests/dom/santa-door.test.ts`: who is invited, the borrowed ship and style,
  refusals, another device.
- `tests/unit/santa-api.test.ts`: what is sent, and answers that do not fit.
- `tests/dom/scene-setup.test.ts`: films only for Futuristic.
- `tests/dom/fatal-error.test.ts`: message and change of language.

## Still open

- The whole suite with coverage, the build and the browser gate: they wait for
  the end of the AI training.
