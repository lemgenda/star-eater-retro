---
paths:
  - "js/modules/core/**"
  - "js/modules/config/**"
  - "js/modules/world/**"
  - "js/modules/player/**"
  - "js/modules/enemies/**"
  - "js/modules/combat/**"
  - "js/modules/collectables/**"
  - "js/modules/powerups/**"
  - "js/modules/bosses/**"
  - "js/modules/progression/**"
  - "js/modules/simulation/**"
  - "js/modules/endless/**"
  - "js/modules/weapons/**"
  - "js/modules/mastery/**"
  - "data/**"
  - "tests/integration/**"
  - "tests/helpers/**"
---

# Simulation Invariants

The simulation is the game's rules engine. It must stay deterministic,
headless and fair; these folders are the ones `eslint.config.ts` lists in
`simulationModules`.

## Determinism

- Same seed, same inputs, same world. Randomness comes only from the
  world's seeded `Rng` (`core/rng.ts`); time only from the fixed step
  (`STEP`, 1/60 s) and world timers. `Math.random`, `Date.now`,
  `document`, `window` and `localStorage` are lint errors here.
- Systems run in the fixed order of `SYSTEMS` in
  `simulation/simulation.ts`. A new system joins that list; it is never
  called from another system.
- Systems raise domain events with `world.events.enqueue`; they flush after
  the tick. Rendering, audio, statistics and UI only listen. Nothing outside
  the simulation mutates the world except through `GameSession`.
- A folder added to the simulation is added to `simulationModules` in
  `eslint.config.ts` in the same change.

## Content and Configuration

- Numbers and content live in `data/*.json` and pass the zod schemas in
  `config/schemas.ts` at load (`loadConfig`); code does not embed tuning
  values that belong in data.
- A schema change updates the JSON, the schema and
  `docs/game-design-spec.md` together.

## Fairness

- The fairness invariants F1 to F11 (`docs/game-design-spec.md`,
  section 15) are tests in `tests/integration/simulation.test.ts`. A
  change that breaks one is a design change: fix the code or the data,
  never the test, unless the spec itself is changed first.
- Every threat must be avoidable by a player who reads its telegraph. A
  beam or hazard may not aim, snap or appear so that a hit cannot be
  dodged.
- The scripted bot (`tests/helpers/bot.ts`) and the planning bot
  (`tests/helpers/planner-bot.ts`, used for the level 75 boss) are test
  tools. Improve them when they fail a fair level; never weaken a level to
  suit them. The planning bot reseeds the random stream of every rehearsal,
  so it never foresees random draws a player could not.
