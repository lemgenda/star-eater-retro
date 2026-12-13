# S.O.L.I.D. Architecture

Every module under `js/`, `shared/` and `server/leaderboard/src/` follows
these principles. The examples are the patterns already in the code; extend
them rather than inventing parallel ones.

1. **Single Responsibility.** One module, one reason to change.
   - `js/main.ts` only constructs services and wires callbacks. Dialog
     flows, widgets and presenters live in their own modules
     (`ui/run-end-dialogs.ts`, `ui/best-score-badge.ts`,
     `ui/warp-prompt.ts`, `app/settings-presenter.ts`).
   - Simulation systems each own one concern (`player-system.ts`,
     `enemy-system.ts`, `collision-system.ts`, ...); rendering, audio and
     UI never mutate the world.
   - Worker route handlers parse and answer; queries and rules live in
     `accounts/` and `services/`.
   - A module that grows a second concern is split; around 300 lines is
     the point to check.

2. **Open/Closed.** Add behaviour by registering, not by editing a loop.
   - Boss attacks: add a strategy to `bossAttacks` in
     `bosses/boss-attacks.ts`; `satisfies Registry` proves every
     `BossAttackId` has one.
   - Simulation step: add a `System` to the ordered list in
     `simulation/simulation.ts`.
   - Content (enemies, bosses, levels, sounds, music) is data in
     `data/*.json`, validated by `config/schemas.ts`.
   - `switch` over a union must stay exhaustive
     (`switch-exhaustiveness-check`).

3. **Liskov Substitution.** Every implementation honours its port's whole
   contract, so callers never branch on the concrete type:
   `HttpLeaderboard` and `OfflineLeaderboard` (`LeaderboardPort`),
   `SynthAudio` and test doubles (`AudioPort`), `browserStorage` and
   `MemoryStore` (`StoragePort`, `RawStore`), `browserScheduler` and the
   test scheduler (`FrameScheduler`).

4. **Interface Segregation.** Depend on the slice you use. Prefer
   `Pick<GameSession, 'pause' | 'resume'>`-style option types and small
   options objects over passing whole services or loose argument lists.

5. **Dependency Inversion.** High-level code depends on ports and injected
   functions, not on `window`, `localStorage`, `fetch`, `Date.now` or
   hard-coded URLs: the leaderboard URL comes from `VITE_LEADERBOARD_URL`,
   time from world time or an injected clock, randomness from the seeded
   `Rng`. Constructors take what they need; modules have no side effects
   on import (except the boot script and the orchestrator).

No barrel files and no re-exports: import a symbol from the module that
defines it. Circular imports are not allowed; extract a third module.
