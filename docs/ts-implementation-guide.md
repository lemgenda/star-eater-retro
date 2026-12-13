# Star Eater Retro: TypeScript Implementation and Migration Guide

Audience: senior JavaScript / TypeScript developer.
Companion: `docs/game-design-spec.md` (the rules; this guide is the "how").

## Contents

1. Goals and non-goals
2. Starting point and migration stance
3. Architecture decisions
4. Toolchain and configuration
5. Target folder structure
6. Runtime architecture
7. Core types
8. Subsystem implementation notes (leaderboard and deployment: 8.17-8.19)
9. Data files and schemas
10. Testing strategy
11. Migration plan (phases)
12. Quality gates
13. Risks and mitigations
14. Implementation deviations

## 1. Goals and non-goals

Goals:

- Implement every rule in the design spec in strict TypeScript.
- Deterministic, data-driven simulation that can run headless in tests.
- Conform to the repository rules: `CLAUDE.md`, `.claude/rules/*.md` and
  the `web-frontend`, `wcag-aa`, `wcag-aaa` and `seo` skills under
  `.claude/skills/`. Read them before starting.
- 60 fps on a mid-range laptop with the worst-case scene (16 enemies, 160
  projectiles, a boss and particles).

- Shared global leaderboard across machines (design spec Section 14.1),
  with the game hosted on GitHub Pages.

Non-goals (now): multiplayer, player accounts, level editor, obstacles.

Repository rules that shape this guide (summary, not a substitute):

- No emojis anywhere (code, comments, logs, UI, metadata).
- No absolute paths in any file.
- No diagnostic suppression of any kind (`@ts-ignore`, `eslint-disable`,
  empty `catch`). Fix root causes.
- Every caught error is typed, handled and logged through the structured
  logger.
- All CSS and JS external; no inline styles, scripts or handlers.
- `main` is write-protected. Work on a `feature/...` or `claude/...`
  branch; a human promotes to `main`.

## 2. Starting point and migration stance

The audit (design spec, Section 2.2) found no game logic: 11 of 12 modules,
all data files and all sounds are empty, and the CRA toolchain cannot start
(`react-scripts` resolves to a 0.0.0 placeholder). Treat this as a greenfield
build that keeps:

- The 49 SVG sprites and icons (moved, Section 5).
- `src/js/audio.js`, ported to an `AudioPort` adapter (Section 8.12).
- The intent of the empty file layout (mapping in Section 11.2).

Files to remove after owner confirmation: CRA boilerplate (`App.js`,
`App.css`, `App.test.js`, `index.js`, `reportWebVitals.js`, `setupTests.js`,
`logo.svg`, `public/*`), the old test runner and the 0-byte placeholders.

## 3. Architecture decisions

Each decision is short-form ADR: decision, reason, consequence.

**D1. Vite + TypeScript strict.** CRA is deprecated and broken here. Vite
gives TS transpilation, hashed assets and a dev server. Consequence: one
build tool, `tsc --noEmit` for type checking.

**D2. No React; Canvas 2D for the arena, plain DOM for HUD and modals.**
A 60 Hz simulation should not run through React reconciliation, and the
`web-frontend` skill prefers framework-free reactive UI (signals). The HUD
has about 15 values and 5 modals. Consequence: smaller bundle, simpler
testing. Status: approved by the owner on 2026-12-10. React, React DOM
and every React-specific package are removed in phase 0; no module may
import them.

**D3. Fixed-timestep deterministic simulation.** 60 Hz fixed step,
accumulator loop, render interpolation, seeded RNG, no `Date.now()` or
`Math.random()` inside the simulation. Consequence: reproducible tests,
replays and bug reports.

**D4. Data-driven rules validated by schemas.** All numbers live in
`data/*.json`, validated at boot with Zod 4. TypeScript types are derived
with `z.infer`, so schema and type have one definition (SSOT). Consequence:
balancing never touches code.

**D5. Strategy registries for behaviours (Open/Closed).** Movement, aim,
enemy attacks and boss attacks are strategies in registries typed with
`satisfies Record<Id, Strategy>`, which makes the registry exhaustive at
compile time. Adding a behaviour = one new module + one registry line + one
schema enum value. No edits to loops.

**D6. Typed event bus between simulation and presentation.** The
simulation emits domain events into a queue during a tick; the queue is
flushed after the tick to audio, HUD, particles and the announcer.
Consequence: no re-entrancy, presentation never mutates simulation state.

**D7. Object pools and a uniform-grid spatial hash.** Pools for enemies,
projectiles, collectables, hazards and particles; a 64 px spatial hash for
broad-phase collision. Consequence: no GC spikes in boss fights.

**D8. Audio behind a port.** Howler stays, but only `howler-audio.ts`
imports it. Consequence: tests use a fake; a Web Audio implementation can
replace Howler later.

**D9. Canonical folder layout.** The `web-frontend` skill fixes the layout
(`index.html` at root, `css/`, `js/`, `assets/`). TypeScript sources live in
`js/` (as `.ts`); Vite emits `.js` into `dist/js/`. Game modules use
domain subfolders inside `js/modules/` because about 80 modules in one
flat folder are unmanageable. No barrel files, no side effects on import.

**D10. Shared leaderboard on Cloudflare Workers and D1.** GitHub Pages
serves static files only, so shared scores need a small API. A Cloudflare
Worker (TypeScript) with a D1 database (SQLite) runs on the free plan,
keeps the whole stack in TypeScript and lets validation reuse the game's
own scoring config. Rejected options:

| Option                           | Why not                                 |
| -------------------------------- | --------------------------------------- |
| GitHub Issues / Gists as storage | Needs a write token in the client;      |
|                                  | anyone could steal it and spam the repo |
| Supabase (Postgres + RLS)        | Good fallback; validation must be SQL   |
|                                  | functions instead of shared TypeScript  |
| Firebase Firestore               | Validation in security rules language;  |
|                                  | heavier client SDK                      |

Status: approved by the owner on 2026-12-10. Consequence: one Cloudflare
account on the free plan; the client talks to the API only through
`LeaderboardPort`, so the backend can be swapped without touching the game.

**D11. Static hosting on GitHub Pages.** The built `dist/` is deployed by a
GitHub Actions workflow on every push to `main` (which only humans merge).
Vite uses `base: './'` so the site works under the repository sub-path.
Consequence: no server for the game itself; the leaderboard is the only
moving part.

## 4. Toolchain and configuration

### 4.1 Dependencies

Remove: `react`, `react-dom`, `react-scripts`, `@testing-library/react`,
`@testing-library/user-event`, `web-vitals`.

Add (current stable versions; pin exact versions in the lockfile):

| Package                              | Purpose                         |
| ------------------------------------ | ------------------------------- |
| typescript                           | Compiler, `strict`              |
| vite                                 | Dev server and build            |
| vitest, @vitest/coverage-v8          | Unit and integration tests      |
| @vitest/ui                           | Browser test runner (`test:ui`) |
| happy-dom                            | DOM for HUD and modal tests     |
| @playwright/test                     | End-to-end tests                |
| zod                                  | Config schemas, derived types   |
| howler, @types/howler                | Audio (kept)                    |
| eslint, @eslint/js                   | Linting                         |
| typescript-eslint                    | `strictTypeChecked` rules       |
| stylelint, stylelint-config-standard | CSS linting                     |
| html-validate                        | HTML validation in CI           |
| markdownlint-cli2                    | Markdown linting (repo rule)    |
| wrangler                             | Worker dev, D1, deploy          |
| @cloudflare/workers-types            | Worker runtime types            |
| @cloudflare/vitest-pool-workers      | Worker tests in local runtime   |

Keep `@testing-library/dom` and `@testing-library/jest-dom` for DOM tests.

### 4.2 `package.json` scripts

```json
{
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "npm run typecheck && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit",
    "lint": "eslint . --max-warnings 0",
    "lint:css": "stylelint \"css/**/*.css\" --max-warnings 0",
    "lint:md": "markdownlint-cli2 \"**/*.md\" \"#node_modules\"",
    "validate:html": "html-validate index.html dist/index.html",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:ui": "vitest --ui",
    "test:e2e": "playwright test",
    "check": "npm run lint && npm run lint:css && npm run test"
  }
}
```

`vitest --ui` replaces the GDD's hand-made test runner page (checkbox
selection, run button, pass and fail colours).

### 4.3 `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "lib": ["ESNext", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "noPropertyAccessFromIndexSignature": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "resolveJsonModule": true,
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "types": ["vite/client"]
  },
  "include": ["js", "shared", "tests", "vite.config.ts",
    "playwright.config.ts"]
}
```

### 4.4 ESLint (flat config)

```ts
// eslint.config.ts
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'no-console': 'error',
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
    },
  },
);
```

`no-console` is an error: all output goes through `core/logger.ts`, which
owns the single console sink.

### 4.5 Vite config (output layout sketch)

```ts
// vite.config.ts
import { defineConfig } from 'vitest/config';

const assetDir = (name: string): string => {
  if (name.endsWith('.css')) return 'css';
  if (/\.(woff2|ttf|otf)$/.test(name)) return 'assets/fonts';
  if (/\.(opus|webm|m4a|mp3)$/.test(name)) return 'assets/audio/design';
  return 'assets/images/design';
};

export default defineConfig({
  base: './',                       // GitHub Pages serves a sub-path
  build: {
    target: 'es2024',
    rollupOptions: {
      output: {
        entryFileNames: 'js/[name]-[hash].js',
        chunkFileNames: 'js/modules/[name]-[hash].js',
        assetFileNames: ({ names }) =>
          `${assetDir(names[0] ?? '')}/[name]-[hash][extname]`,
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    coverage: { provider: 'v8', thresholds: { lines: 85 } },
  },
});
```

DOM tests opt into happy-dom per file with a
`// @vitest-environment happy-dom` docblock (an environment selector, not a
suppression). Branding assets (HUD icons, favicon) can be routed to
`assets/images/branding` by name prefix (`hud-`, `favicon`).

## 5. Target folder structure

```text
index.html                      entry, Vite root
css/
  above-the-fold.css            HUD frame, intro modal, fonts
  main.css                      layers, imports components
  components/
    hud.css  modal.css  arena.css  touch-controls.css  settings.css
js/
  above-the-fold.ts             boot: fonts, intro modal, start button
  main.ts                       orchestrator: dynamic imports and wiring
  modules/
    core/        game-loop.ts fixed-clock.ts event-bus.ts rng.ts
                 vec2.ts pool.ts spatial-hash.ts logger.ts signal.ts
                 state-machine.ts disposer.ts
    config/      schemas.ts load-config.ts config-errors.ts
    input/       input-snapshot.ts keyboard-input.ts touch-input.ts
                 gamepad-input.ts key-bindings.ts
    world/       world.ts entity-id.ts
    player/      player-controller.ts player-damage.ts
    enemies/     enemy-factory.ts enemy-ai-system.ts aim.ts
                 attack-tokens.ts angle-slots.ts
                 movement/   wander.ts alternating-pursuit.ts ...
                 attacks/    ram-attack.ts burst-attack.ts beam-attack.ts
                             dual-attack.ts
    combat/      projectile-system.ts beam-system.ts hazard-system.ts
                 collision-system.ts collision-shapes.ts
                 damage-resolver.ts
    collectables/ gold-star-spawner.ts special-schedule.ts
                 bomb-scheduler.ts collectable-effects.ts combo-tracker.ts
    powerups/    powerup-system.ts star-power.ts shield.ts ion-pulse.ts
                 radar.ts freeze.ts powerup-stats.ts
    bosses/      boss-system.ts boss-controller.ts attack-scheduler.ts
                 phase-tracker.ts vulnerability.ts boss-movement.ts
                 attacks/    meteor-spread.ts orbital-strike.ts ...
    progression/ level-planner.ts director.ts level-flow.ts
                 endless-scaling.ts scoring.ts
    persistence/ storage-port.ts local-storage-adapter.ts
                 memory-storage-adapter.ts high-scores.ts settings.ts
                 meta-progress.ts
    leaderboard/ leaderboard-port.ts http-leaderboard.ts
                 offline-leaderboard.ts pending-runs.ts
                 leaderboard-service.ts
    audio/       audio-port.ts howler-audio.ts sound-catalog.ts
                 audio-director.ts
    render/      renderer.ts sprite-cache.ts viewport.ts camera-shake.ts
                 particles.ts layers/ (background, entities, hazards,
                 telegraphs, effects)
    ui/          hud.ts hud-powerups.ts boss-bar.ts announcer.ts
                 modal-controller.ts intro-modal.ts high-score-modal.ts
                 rules-modal.ts game-over-modal.ts end-modal.ts
                 settings-modal.ts i18n.ts strings-en.ts
                 strings-hr.ts
    accessibility/ preferences.ts
data/
  game.json  player.json  enemies.json  bosses.json  collectables.json
  powerups.json  progression.json  sounds.json  sprites.json
  high-scores.seed.json
assets/
  fonts/              press-start-2p-400.woff2 / .ttf / .otf
  images/branding/    logo, favicon set, hud-*.svg
  images/design/      player-, enemy-, boss-, collectable-,
                      projectile-*.svg
  audio/design/       <sound>.opus, <sound>.m4a, <sound>.mp3
shared/
  leaderboard-contract.ts       Zod request and response schemas
  score-bounds.ts               max plausible score (client and server)
server/
  leaderboard/
    wrangler.toml               Worker and D1 binding config
    tsconfig.json               extends root, workers types
    migrations/0001_init.sql    D1 schema
    src/worker.ts               router only
    src/routes/                 create-run.ts submit-score.ts
                                get-board.ts
    src/services/               run-tickets.ts score-validator.ts
                                rate-limiter.ts name-filter.ts cors.ts
                                cleanup.ts
    test/                       worker tests (local D1)
.github/
  workflows/
    ci.yml                      quality gates on every push and PR
    deploy-pages.yml            build and publish the game
    deploy-leaderboard.yml      migrate D1 and deploy the Worker
tests/
  unit/  integration/  e2e/  fixtures/  helpers/
docs/
  game-design-spec.md  ts-implementation-guide.md
```

`shared/` holds the only code imported by both the game and the Worker.
It must stay free of DOM and Worker APIs.

## 6. Runtime architecture

### 6.1 Layers

```text
+----------------------------------------------------------+
| main.ts (orchestrator): builds everything, owns disposers |
+----------------------------------------------------------+
| Presentation: renderer, HUD, modals, audio director,     |
|               particles, announcer       (reads, listens) |
+-------------------------^--------------------------------+
                          | domain events (queued per tick)
+-------------------------+--------------------------------+
| Simulation: World + ordered Systems     (pure, no DOM)    |
+-------------------------^--------------------------------+
                          | InputSnapshot (per tick)
+-------------------------+--------------------------------+
| Platform ports: input, storage, audio, clock, logger     |
+----------------------------------------------------------+
```

Rules:

- `js/modules/{core,config,world,player,enemies,combat,collectables,
  powerups,bosses,progression}` never import DOM, Howler, storage or render
  modules. An ESLint `no-restricted-imports` rule enforces this.
- Presentation reads simulation state through read-only views and events.
- Platform services are injected as interfaces (Dependency Inversion).

### 6.2 Game loop

```ts
// core/game-loop.ts (essentials)
export interface LoopCallbacks {
  step(dt: number): void;          // fixed step, seconds
  render(alpha: number): void;     // 0..1 interpolation
}

export const STEP = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;

export function startLoop(cb: LoopCallbacks): () => void {
  let acc = 0;
  let last = performance.now();
  let handle = 0;
  const frame = (now: number): void => {
    acc += Math.min((now - last) / 1000, STEP * MAX_STEPS_PER_FRAME);
    last = now;
    while (acc >= STEP) {
      cb.step(STEP);
      acc -= STEP;
    }
    cb.render(acc / STEP);
    handle = requestAnimationFrame(frame);
  };
  handle = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(handle); };
}
```

Pause stops calling `step` but keeps rendering the frozen frame. A
`visibilitychange` to hidden pauses the game (design spec, Section 16).

### 6.3 System order per tick

| #   | System               | Responsibility                               |
| --- | -------------------- | -------------------------------------------- |
| 1   | level-flow           | Phase timers (intro, active, clear, boss)    |
| 2   | player-controller    | Snapshot to velocity, facing                 |
| 3   | powerup-system       | Activations, durations, cooldowns            |
| 4   | director             | Spawns, respawns, tokens, angle slots        |
| 5   | collectable spawners | Gold spawner, special schedule, bombs, radar |
| 6   | enemy-ai-system      | Movement and attack state machines           |
| 7   | boss-system          | Boss movement, scheduler, phases             |
| 8   | projectile/beam/haz. | Motion, lifetimes, sweeps, tracking          |
| 9   | integrate            | Apply velocity x timeScale, clamp to arena   |
| 10  | collision-system     | Broad phase, narrow phase, contact list      |
| 11  | damage-resolver      | Priority rules (spec 8.7), kills, pickups    |
| 12  | scoring, progression | Score, combo, goal, phase thresholds         |
| 13  | cleanup              | Release dead entities to pools               |

After step 13 the event queue is flushed to subscribers.

### 6.4 Game state machine

```text
Boot -> Intro -> LevelIntro -> Playing -> LevelClear -> LevelIntro ...
                     |            |
                     |            +-> BossIntro -> BossFight -> BossDefeat
                     |                                  |
Playing/BossFight -> Paused -> (resume)                 +-> Victory
any play state -> GameOver                              Victory -> Endless
GameOver (Endless only) -> LevelIntro at last checkpoint  (continue)
GameOver -> Submitting -> Intro                          (finish run)
```

`run.checkpoint` stores `{ level, scoreAtCheckpoint }`; it is set on
entering level 76 and after each cleared Endless mini-boss level (design
spec 13.1). `run.bestScore` tracks the highest score across attempts and is
what the leaderboard receives, together with `run.continues`.

Implement with a typed transition table (`core/state-machine.ts`); illegal
transitions throw `IllegalTransitionError` and are logged.

### 6.5 Event catalogue (initial)

```ts
// core/game-events.ts
export interface GameEvents {
  'level:started': { level: number; isBoss: boolean };
  'level:cleared': { level: number; bonus: number; noHit: boolean };
  'player:hit': { livesLeft: number };
  'player:died': { score: number; level: number };
  'player:lifeGained': { lives: number };
  'enemy:spawned': { id: EntityId; type: EnemyTypeId };
  'enemy:killed': { id: EntityId; type: EnemyTypeId; points: number;
    cause: KillCause };
  'enemy:attackStarted': { id: EntityId; kind: AttackKind };
  'collectable:spawned': { id: EntityId; kind: CollectableKind };
  'collectable:collected': { kind: CollectableKind; score: number;
    combo: number };
  'powerup:changed': { id: PowerUpId; state: PowerUpState };
  'powerup:unlocked': { id: RewardId };
  'radar:ping': { positions: readonly Vec2[]; lead: number };
  'boss:intro': { boss: BossId };
  'boss:damaged': { boss: BossId; hp: number; max: number;
    amount: number };
  'boss:phase': { boss: BossId; phase: 1 | 2 | 3 };
  'boss:vulnerable': { boss: BossId; duration: number };
  'boss:defeated': { boss: BossId; reward: RewardId | null };
  'score:changed': { score: number; delta: number };
  'combo:changed': { combo: number };
  'game:paused': { paused: boolean };
  'game:over': { score: number; level: number };
  'game:victory': { score: number };
}
```

## 7. Core types

In the code these are mostly `z.infer` outputs of `config/schemas.ts`. They
are written out here for readability.

```ts
export type EntityId = number & { readonly __brand: 'EntityId' };

export interface Vec2 { x: number; y: number }

export type Archetype = 'rammer' | 'shooter' | 'beamShooter' | 'destroyer';
export type Variant = 'teal' | 'silver' | 'blue' | 'pink';
export type EnemyTypeId = `${Archetype}.${Variant}`;

export type MovementId =
  | 'wander' | 'alternatingPursuit' | 'pressurePursuit' | 'flank'
  | 'strafe' | 'orbit' | 'figureEight' | 'blindSpot'
  | 'interceptPosition';

export type AimLevel = 'current' | 'lead' | 'intercept' | 'interceptBiased';

export interface RamAttack {
  kind: 'ram';
  windup: number; chargeSpeed: number; chargeDistance: number;
  steerDegPerSec: number; cooldown: number;
}
export interface BurstAttack {
  kind: 'burst';
  shots: number; spreadDeg: number; projectileSpeed: number;
  range: number; windup: number; cooldown: number;
}
export interface BeamAttack {
  kind: 'beam';
  telegraph: number; active: number; length: number; width: number;
  sweepDeg: number; trackDegPerSec: number; cooldown: number;
}
export interface DualAttack {
  kind: 'dual';
  burst: BurstAttack; beam: BeamAttack;
  burstWeight: number; cooldown: number;
}
export type AttackDef = RamAttack | BurstAttack | BeamAttack | DualAttack;
export type AttackKind = AttackDef['kind'];

export interface EnemyDef {
  id: EnemyTypeId;
  hp: number; speed: number; size: number; points: number;
  movement: MovementId; aim: AimLevel;
  rangeBand: readonly [number, number] | null;
  attack: AttackDef;
  sprite: SpriteId; color: string; pips: 1 | 2 | 3 | 4;
}

export type PowerUpId = 'starPower' | 'shield' | 'ionPulse' | 'radar';
export type RewardId = 'radar' | 'shield' | 'ionPulse'
  | 'extendedPower' | 'endless';

export type PowerUpState =
  | { status: 'locked' }
  | { status: 'ready' }
  | { status: 'passive' }
  | { status: 'active'; remaining: number }
  | { status: 'cooldown'; remaining: number };

export type CollectableKind =
  | 'goldStar' | 'greenStar' | 'blueStar' | 'purpleStar'
  | 'redRocket' | 'azureBomb';

export type BossId = 'meteorCommander' | 'skullReaper' | 'theMachine'
  | 'biohazardTitan' | 'cosmicHorror';

export interface WeightedAttack { attack: BossAttackId; weight: number }

export interface PhaseDef {
  cooldownScale: number;
  telegraphScale: number;
  attacks: readonly WeightedAttack[];
  params: Readonly<Partial<Record<BossAttackId, BossAttackParams>>>;
}

export interface BossDef {
  id: BossId; level: number; hp: number; bombDamage: number;
  size: number; reward: RewardId; enrageAfter: number;
  baseCooldown: number; movement: BossMovementDef;
  phases: readonly [PhaseDef, PhaseDef, PhaseDef];
  score: number;
}

export interface LevelPlan {
  level: number;
  kind: 'normal' | 'boss' | 'endlessBoss';
  population: readonly { type: EnemyTypeId; count: number }[];
  bosses: readonly BossId[];
  attackTokens: number;
  specials: readonly SpecialSpawn[];
  scaling: { speed: number; cooldown: number; hpScale: number };
}

export type KillCause = 'starPower' | 'purpleStar' | 'ionPulse';
```

### 7.1 World shape

```ts
export interface World {
  readonly time: { now: number; tick: number };
  readonly rng: Rng;
  readonly config: GameConfig;
  readonly events: EventQueue<GameEvents>;
  run: RunState;                   // level, score, lives, unlocks, combo
  player: PlayerState;
  enemies: Pool<EnemyState>;
  projectiles: Pool<ProjectileState>;
  beams: Pool<BeamState>;
  hazards: Pool<HazardState>;
  collectables: Pool<CollectableState>;
  bosses: BossState[];
  director: DirectorState;         // tokens, slots, respawn queue
  grid: SpatialHash;
}

export interface System {
  readonly id: string;
  update(world: World, dt: number): void;
}
```

Entity state is plain data (`EnemyState` has position, velocity, hp,
`frozenUntil`, `timeScale`, attack state, behaviour scratch fields). Logic
lives in systems and strategies, not in entity classes.

## 8. Subsystem implementation notes

### 8.1 Core utilities

- **RNG.** `mulberry32(seed)`; `rng.float()`, `rng.int(min, max)`,
  `rng.pick(array)`, `rng.weighted(entries)`. One RNG per run; the seed is
  shown in the debug overlay and saved with bug reports.
- **Pool.** Fixed-capacity array of preallocated objects plus a free list;
  `acquire()` returns `T | null` (log a warning at capacity, never grow
  silently in a fight); `release(item)` resets via a `reset` callback.
  Iteration over live items without allocation.
- **Spatial hash.** 64 px cells over the 1280 x 720 arena; rebuild per tick
  (cheap at these counts). Query by circle; segments (beams) test against
  the player directly because there is one player.
- **Signal.** `signal<T>(initial)` with `get`, `set`, `subscribe` returning
  a disposer; set is a no-op when the value is equal. Used by HUD.
- **Logger.** `logger.debug|info|warning|error(event, context)`; context is
  a plain object; production sink drops `debug`. The only module allowed to
  touch `console`.

### 8.2 Input

- Keyboard listener records `code` (layout independent) into a pressed set;
  key bindings map codes to actions; `InputSnapshot` per tick:
  `{ move: Vec2 (normalised), shield: boolean (edge), ion: boolean (edge),
  pause: boolean (edge) }`.
- Buffer: an edge press stays "pending" for 150 ms; the power-up system
  consumes it when the power-up becomes ready.
- Touch: virtual stick on the left half (dead zone 0.15), two 56 px buttons;
  shown only on coarse pointers. Gamepad: polled once per animation frame
  into the same snapshot.
- Reality Warp inversion is applied inside `player-controller`, not in
  input, so the HUD and settings never see inverted state.

### 8.3 Player

```ts
// approach target velocity, frame-rate independent
const k = 1 - Math.exp(-dt / tau);       // tau 0.08 accel, 0.10 decel
vel.x += (target.x - vel.x) * k;
vel.y += (target.y - vel.y) * k;
```

Clamp position to the arena minus `radius + 4`. Facing: shortest-angle lerp
with factor 0.2 per tick. Damage goes only through `damage-resolver`.

### 8.4 Director and level planner

- `level-planner.ts` is a pure function
  `planLevel(level, config, rng): LevelPlan` implementing design spec
  Section 11 (tiers, composition rule, 61-74 weights, endless formulas,
  mini-boss rules). A golden-file test snapshots plans for levels 1 to 120
  with a fixed seed.
- `director.ts` executes the plan: staggered spawns with portal telegraphs,
  respawn queue (4 s), spawn-point sampling (rejection sampling with the
  distance rules; 30 tries, then the farthest candidate, logged), attack
  tokens and angle slots.

### 8.5 Enemy AI

Each enemy runs `movement` then `attack` per tick:

```ts
export interface AiContext {
  readonly world: World;
  readonly player: Readonly<PlayerState>;
  readonly dt: number;
}
export interface MovementBehavior {
  update(enemy: EnemyState, def: EnemyDef, ctx: AiContext): void;
}
export const movementBehaviors = {
  wander, alternatingPursuit, pressurePursuit, flank, strafe, orbit,
  figureEight, blindSpot, interceptPosition,
} satisfies Record<MovementId, MovementBehavior>;
```

Movement writes desired velocity only; `integrate` moves.

**Aim** (`enemies/aim.ts`). Intercept solution for shooter `S`, player `P`
with velocity `V`, projectile speed `s`, `D = P - S`:

```text
a = V.V - s^2,  b = 2 (D.V),  c = D.D
t = smallest positive root of a t^2 + b t + c = 0
aim point = P + V t   (fall back to P if no positive root)
```

`interceptBiased` rotates the aim vector 15 degrees toward the side the
player is moving to (sign of the cross product of `D` and `V`).

**Attack state machines** live in `enemies/attacks/*.ts` with the common
shape `Idle -> Windup -> Active -> Recover`. `dual-attack.ts` rolls the
weighted choice at Windup start and delegates to the burst or beam
implementation. Attacks request a token from `attack-tokens.ts` before
leaving Idle.

### 8.6 Projectiles, beams and hazards

- Projectiles: position, velocity, radius, lifetime, `homing` (turn rate)
  optional, `onExpire` behaviour (`none`, `split`, `explode`).
- Homing: rotate velocity toward the target by at most
  `turnRate x dt`; keep speed constant.
- Beams: origin (follows owner), angle, length, width, phase
  (`telegraph | active`), plus sweep or tracking parameters. Collision is
  circle-vs-segment:

```ts
export function distPointSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const len2 = abx * abx + aby * aby;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1,
    ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2));
  return Math.hypot(p.x - (a.x + t * abx), p.y - (a.y + t * aby));
}
// hit when distPointSegment(...) <= hurtRadius + beam.hitWidth / 2
```

- Hazards (clouds, acid markers, lanes, void blast, black hole) share one
  pool with a discriminated `kind` and the phases
  `telegraph -> active -> fading`. Telegraphs never deal damage.
- Freeze: entities carry `frozenUntil`; `timeScale` is 0 while frozen, 0.5
  for bosses. Systems multiply their `dt` by `timeScale`.

### 8.7 Collision and damage resolution

`collision-system` produces a contact list; it never applies effects.
`damage-resolver` applies the priority from design spec 8.7, emits events
and is the only place that changes lives, enemy HP and boss HP. Contacts
are processed in a stable order (by entity id) for determinism.

### 8.8 Collectables

- `gold-star-spawner.ts`: cooldown formula, max 5, stops at goal.
- `special-schedule.ts`: progress-triggered and timed specials (spec 7.1,
  7.2), driven by `LevelPlan.specials`.
- `bomb-scheduler.ts`: the 5 s triple-bomb clock. It pre-computes the next
  three positions one cycle ahead so `radar.ts` can ping them 3 s or 5 s
  early; positions are validated again at spawn (hazards may have moved)
  and nudged to the nearest valid point if needed.
- `combo-tracker.ts`: 3 s window, breaks on hit, emits `combo:changed`.
- `pickup-effects.ts`: one effect per kind in a
  `Record<CollectableKind, PickupEffect>` registry; `collectable-effects.ts`
  keeps the factory and `collect`.
- `spawn-rules.ts`: eligibility rules for the spawn table, shared and per
  kind, so new conditions never edit the table.

### 8.9 Power-ups

- `powerup-system.ts` owns the state machine per power-up and the input
  buffer. Stats come from `powerup-stats.ts`, which returns base or
  Extended values from config (`statsFor(id, extended)`), so no system
  branches on Extended Power itself.
- Each power-up module exposes `activate(world)`, `update(world, dt)` and
  `onContact(...)` where relevant.
- Ion Pulse ring: track `radius(t)`; an enemy is hit once when
  `distance - enemy.radius <= radius(t)`; keep a per-pulse `Set<EntityId>`
  of already hit targets.
- Mastery lives in `js/modules/mastery/` (since v0.12.0):
  `mastery-curve.ts` is the Section 6 formula, `mastery-tracks.ts` maps
  each use counter to its tracks (one entry per weapon or power), and
  `mastery-tracker.ts` (`recordUse`) adds uses and emits `mastery:badge`.
  `weapon-stats.ts` reads the curve in Endless Mode only.
- Weapons live in `js/modules/weapons/` (since v0.11.0): `magazine.ts`
  changes bullets and capacity and emits `ammo:changed`;
  `blaster-unlock.ts` rolls the StarBlaster pickup once per level from 61
  to 74; `weapon-stats.ts` returns the campaign base stats;
  `star-blaster.ts` is the system after `playerSystem` that fires while
  `InputSnapshot.fireHeld` is set and moves `World.playerShots`.

### 8.10 Bosses

```ts
export type AttackRunStatus = 'running' | 'done';
export interface AttackRun {
  update(dt: number): AttackRunStatus;
  cancel(): void;                    // phase transition, death
}
export interface BossAttackContext {
  readonly world: World;
  readonly boss: BossState;
  readonly params: BossAttackParams;
  readonly telegraphScale: number;
}
export interface BossAttack {
  readonly id: BossAttackId;
  start(ctx: BossAttackContext): AttackRun;
}
export const bossAttacks = {
  meteorSpread, orbitalStrike, bigMeteor, skullBarrage, reaperSweep,
  deathSpiral, rotatingLasers, missileBarrage, laserGrid, summon,
  toxicClouds, acidRain, tentacleWhip, cosmicRay, voidBlast, blackHole,
  realityWarp,
} satisfies Record<BossAttackId, BossAttack>;
```

- `boss-controller.ts`: per-boss state machine
  `Intro -> Idle -> Attacking -> Idle ... -> PhaseTransition -> Defeated`.
- `attack-scheduler.ts`: weighted pick from the phase table, no third
  repeat, minimum gap, enrage scale, separate cooldown lanes (Summon).
- `phase-tracker.ts`: HP thresholds 66% and 33%; cancels the current run,
  clears boss projectiles, 1.5 s invulnerability.
- `vulnerability.ts`: windows opened by attack completion events (for
  example `orbitalStrike` done opens 4 s). Declared in boss data as
  `{ after: BossAttackId, duration }` or `{ during: BossAttackId }`, so the
  rule is data, not code.
- Boss damage multiplier = `vulnerable ? 2 : 1`; Ion Pulse and Star Power
  use `3 x bombDamage x multiplier`.
- Endless mini-bosses reuse the same definitions with a scaling overlay
  (`hpScale 0.3`, `cooldownScale 1 / 1.5`) from `endless-scaling.ts`.

### 8.11 Scoring and progression

`scoring.ts` is a pure module of score rules (spec Section 6); it receives
events and returns deltas. `level-flow.ts` drives the level phases and
calls the planner on level change. Boss rewards update `run.unlocks`; the
Radar becomes `passive`, Shield and Ion Pulse become `ready`.

### 8.12 Audio

Port of `src/js/audio.js` to Web Audio, without Howler:

```ts
// audio/audio-port.ts
export interface AudioPort {
  unlock(): Promise<void>;            // call from the Start click
  play(id: SoundId, opts?: { rate?: number; volume?: number }): void;
  playMusic(id: MusicId | null): void;
  setMusicIntensity(level: number): void;  // boss phase - 1
  setThrust(level: number): void;     // engine loop, 0 to 1
  setPaused(paused: boolean): void;   // suspends every sound
  setHidden(hidden: boolean): void;   // page hidden: also suspends
  setMuted(muted: boolean): void;
  setVolume(bus: Bus, value: number): void;
}
```

- `SOUND_IDS` and `MUSIC_IDS` live in `config/schemas.ts`.
  `data/sounds.json` maps sound ids to recordings with a level-matching
  gain, an optional `maxSeconds` cut and `maxVoices`, plus the format
  ladder required by the `web-frontend` skill: Opus, AAC in MP4, MP3.
- `sfx/sample-bank.ts` bundles the files with `import.meta.glob`, checks
  every recording exists in every format, picks the first format
  `canPlayType` accepts and decodes them; a failed file logs
  `audio.sampleFailed` and the game keeps running.
- `sfx/effect-player.ts` plays the recording, or the synthesised patch from
  `sfx/patches.ts` while it loads or when there is no recording. It caps
  32 voices, drops restarts within 30 ms and fades out the oldest copy
  past `maxVoices`. `sfx/thrust-loop.ts` loops the engine recording at a
  level and pitch set from the ship's speed each frame.
- Music: `music/` (design spec Section 17.1). `music/ticker.ts` drives the
  scheduler from `music/tick-worker.ts` (a dedicated worker, falling back
  to `setInterval`); `context-keeper.ts` resumes a context the browser
  suspended while the game is not paused, retrying on the next gesture.
- Pause suspends the `AudioContext`, so music, effects and the engine stop
  together and resume in place; `unlock()` does not resume while paused.
  `setHidden` (from `visibilitychange`, on every screen) does the same;
  the context resumes only when it is neither paused nor hidden.
- A theme switch cuts every scheduled note: one already sounding fades
  over 30 ms, one queued in the look-ahead window is dropped. Voice gains
  start at 0, so a cut never falls back to a `GainNode`'s default of 1.
- No sound before a user gesture: `unlock()` runs from the intro Start
  button.
- `audio-director.ts` maps domain events to sounds and music (design spec
  Section 17).

### 8.13 Rendering

- One `<canvas>` in the arena container; `ResizeObserver` fits 1280 x 720
  into the container with letterboxing and scales by `devicePixelRatio`.
- `sprite-cache.ts`: load each SVG through an `Image` plus `decode()`, then
  rasterise into an `OffscreenCanvas` per (sprite, colour, size): draw the
  sprite, set `globalCompositeOperation = 'source-in'`, fill the colour.
  Cache the resulting `ImageBitmap`. The SVGs are single-colour Font
  Awesome paths, which makes this tinting exact. Draw variant pips at
  render time.
- Layer order: background grid and parallax stars, hazards, telegraphs,
  collectables, enemies, boss, projectiles, player, effects.
- Interpolate positions with `alpha` from the loop.
- Camera shake and particles are presentation only; both obey the reduced
  motion preference.
- Note (2026-12-13, v0.40.0): the code departs from this on purpose for
  the presentation styles (`docs/modular-ship-prompt-pack.md`, Stage 2).
  `renderer.ts` sets up the view and calls presenters
  (`render/presenter.ts`) in the layer order above. Sprite URLs come
  from `render/asset-registry.ts`, keyed by style, with per-asset
  fallback to `assets/images/design/`.

### 8.14 HUD and modals

- HUD markup is static in `index.html` (semantic list of labelled values,
  controls as `<button>` elements with inline SVG icons from a sprite).
  `hud.ts` binds signals to `textContent` and `hidden`; no `innerHTML`.
- Boss bar: `<progress>`-like element with `role="progressbar"`, phase
  markers at 66% and 33%.
- Modals: native `<dialog>` with `showModal()`; a `modal-controller.ts`
  pauses the game, traps focus via the dialog, restores focus on close.
  Escape closes rules and high-score modals; intro, game over and end
  modals require an explicit choice.
- `announcer.ts` writes to a visually hidden `aria-live="polite"` region,
  debounced to one message per 500 ms.
- Localisation: English (`en`, default) and Croatian (`hr`). Strings live
  in `ui/strings-en.ts` and `ui/strings-hr.ts`; the Croatian table is
  typed `satisfies Record<keyof typeof stringsEn, string>`, so a missing
  translation fails the type check. `ui/i18n.ts` picks the locale from the
  saved setting, then `navigator.languages`, then `en`, sets
  `document.documentElement.lang` and re-renders static text. The
  settings modal has a language selector. Player names are never
  translated.
- Icons: the current SVGs are Font Awesome Free paths, which are part of
  the Iconify catalogue; ship them as a build-time SVG sprite. No icon
  font, no Font Awesome CDN. Keep the CC BY 4.0 attribution in the rules
  modal credits.
- Font: self-host Press Start 2P as WOFF2 plus TTF and OTF local fallbacks
  with a metric-matched fallback `@font-face`, as the skill requires.

### 8.15 Persistence

```ts
export interface StoragePort {
  read<T>(key: StorageKey, schema: z.ZodType<T>): T | null;
  write<T>(key: StorageKey, value: T): void;
}
```

- Keys: `star-eater:v1:high-scores`, `star-eater:v1:settings`,
  `star-eater:v1:meta`, `star-eater:v1:pending-runs` and, since v0.12.0,
  `star-eater:v1:hangar`. Values are wrapped as `{ v: 1, data }` with a
  migration function per version.
- `profile/hangar-profile.ts` holds the hangar profile (mastery counters,
  badges, largest magazine) with its own `version` and a `MIGRATIONS`
  table that lifts older versions one step at a time; a counter missing
  from an older save loads as 0. `recordRun` merges a run without ever
  lowering a value; `GameSession` calls it after each cleared level, boss,
  badge, game over, victory and quit, and never for practice runs.
- `local-storage-adapter.ts` catches `DOMException` (`QuotaExceededError`,
  `SecurityError` in private modes), logs a warning and falls back to
  `memory-storage-adapter.ts` for the session.
- Data that fails schema validation is discarded with a warning (never
  trusted), and the defaults or the seed file are used.

### 8.16 Configuration loading

- JSON files are imported statically (`import enemies from
  '../../../data/enemies.json' with { type: 'json' }`) and validated with
  their Zod schema at boot. Cross-reference checks run after: every sprite,
  sound, enemy type and boss attack id resolves.
- Validation failure stops boot and shows an error dialog with the Zod
  issue paths; it is also logged as `config.invalid`.

### 8.17 Leaderboard client

```ts
// js/modules/leaderboard/leaderboard-port.ts
export interface LeaderboardPort {
  createRun(mode: GameMode): Promise<RunTicket>;
  submit(run: RunSubmission): Promise<SubmitResult>;
  board(query: BoardQuery): Promise<readonly BoardEntry[]>;
}
```

- `RunTicket`, `RunSubmission`, `SubmitResult`, `BoardQuery` and
  `BoardEntry` are `z.infer` types from `shared/leaderboard-contract.ts`.
  Every response is parsed with the same schema before use.
- `http-leaderboard.ts`: `fetch` with an `AbortController` timeout of 5 s;
  non-2xx, network errors, aborts and schema failures each map to a typed
  `LeaderboardError` (`offline`, `rejected`, `rateLimited`, `invalid`) and
  are logged; never swallowed.
- The base URL comes from the build variable `VITE_LEADERBOARD_URL`. When
  it is empty (local play, forks), `offline-leaderboard.ts` is used.
- `leaderboard-service.ts` orchestrates the flow from design spec 14.1:
  ticket on Start (seed feeds the run RNG; on failure the run is offline
  with a local seed), submit on Game Over or Victory, local top 10 always
  updated, failed submissions stored by `pending-runs.ts` and retried on
  the next launch while the ticket is under 24 h old.
- The High Score modal loads boards lazily per tab and shows a polite
  live-region message while loading or when offline.
- CSP: GitHub Pages cannot send headers, so `index.html` carries a
  `<meta http-equiv="Content-Security-Policy">` whose `connect-src` lists
  `'self'` and the Worker origin only.

### 8.18 Leaderboard service (Cloudflare Worker and D1)

Endpoints (JSON, all responses validated by the shared contract):

| Method | Route                       | Purpose                     |
| ------ | --------------------------- | --------------------------- |
| POST   | `/v1/runs`                  | Issue run ticket (id, seed) |
| POST   | `/v1/scores`                | Submit a finished run       |
| GET    | `/v1/boards/:board?limit=n` | Read a board (cached 30 s)  |

`:board` is `campaign`, `endless`, `weekly-campaign`, `weekly-endless`,
`assist-campaign` or `assist-endless`. Assist runs (`assist = 1`) appear
only on the two assist boards.

Schema (`migrations/0001_init.sql`):

```sql
CREATE TABLE runs (
  id         TEXT PRIMARY KEY,          -- crypto.randomUUID()
  seed       INTEGER NOT NULL,
  mode       TEXT NOT NULL CHECK (mode IN ('campaign', 'endless')),
  issued_at  INTEGER NOT NULL,          -- epoch ms
  ip_hash    TEXT,                      -- salted SHA-256, cleared at 7 d
  status     TEXT NOT NULL DEFAULT 'open'
             CHECK (status IN ('open', 'submitted', 'expired'))
);

CREATE TABLE scores (
  id           INTEGER PRIMARY KEY,
  run_id       TEXT NOT NULL UNIQUE REFERENCES runs (id),
  name         TEXT NOT NULL,
  score        INTEGER NOT NULL CHECK (score >= 0),
  level        INTEGER NOT NULL CHECK (level >= 1),
  mode         TEXT NOT NULL,
  bosses       INTEGER NOT NULL,
  duration_s   INTEGER NOT NULL,
  assist       INTEGER NOT NULL DEFAULT 0,
  continues    INTEGER NOT NULL DEFAULT 0,  -- Endless continues used
  created_at   INTEGER NOT NULL,
  hidden       INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX scores_board
  ON scores (mode, hidden, score DESC, created_at);
CREATE INDEX runs_rate ON runs (ip_hash, issued_at);
```

Submission pipeline (`submit-score.ts` delegates to services; one
responsibility each):

1. Parse the body with the contract schema (400 on failure).
2. `run-tickets.ts`: run exists, status `open`, issued under 24 h ago,
   mode matches (409 otherwise).
3. `rate-limiter.ts`: at most 20 tickets and 20 submissions per hour per
   `ip_hash` (429 with `Retry-After`). The hash is
   `SHA-256(IP_HASH_SALT + CF-Connecting-IP)`; the salt is a Worker
   secret.
4. `score-validator.ts`: bosses defeated match the level, play time meets
   the minimum, score <= `maxScore(level, duration, mode)` from
   `shared/score-bounds.ts` (422 with a reason code on failure; rejected
   runs are logged for tuning).
5. `name-filter.ts`: name rules and blocklist; replacement name on fail.
6. Insert the score and mark the run `submitted` in one D1 batch; return
   the rank in the run's boards.

Score bound (sketch, all inputs from `data/*.json`):

```text
maxScore = sum over cleared levels of (level clear + no-hit bonus
           + 10 Gold Stars + combo cap)
         + sum of boss scores and boss no-hit bonuses
         + duration_s * scoreBounds.maxKillPointsPerSecond[band]
```

`maxKillPointsPerSecond` is measured from bot and play-test runs and set
with a 2x margin; a unit test asserts every bot run stays under the bound.

Operations:

- CORS: `cors.ts` allows only origins in the `ALLOWED_ORIGINS` variable
  (the GitHub Pages origin and `http://localhost:5173` for development)
  and answers preflight requests.
- Reads use the Workers Cache API with a 30 s TTL per board.
- A daily Cron Trigger (`cleanup.ts`) clears `ip_hash` older than 7 days
  and marks open runs older than 24 h as `expired`.
- Moderation: the owner hides an entry with
  `wrangler d1 execute` (`UPDATE scores SET hidden = 1 WHERE id = ?`).
- Structured logs: JSON objects written to the Worker log, the server-side
  equivalent of `core/logger.ts` (one `log.ts` module owns the sink).

### 8.19 Deployment

`deploy-pages.yml` (GitHub Pages, source "GitHub Actions"):

```yaml
name: deploy-pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run check
      - run: npm run build
        env:
          VITE_LEADERBOARD_URL: ${{ vars.LEADERBOARD_URL }}
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
      - id: deployment
        uses: actions/deploy-pages@v4
```

Use the current major versions of these actions at implementation time.

`deploy-leaderboard.yml` runs on pushes to `main` that touch `server/**`
or `shared/**`: install, run Worker tests, then
`wrangler d1 migrations apply leaderboard --remote` and `wrangler deploy`.
GitHub secrets: `CLOUDFLARE_API_TOKEN` (scoped to Workers and D1 for this
account only), `CLOUDFLARE_ACCOUNT_ID`. Worker secret `IP_HASH_SALT` is set
once with `wrangler secret put`.

One-time setup by the owner:

1. Repository Settings, Pages: source "GitHub Actions".
2. Create the Cloudflare account, the D1 database `leaderboard` and the
   API token; add the two GitHub secrets.
3. Deploy the Worker once; set the repository variable `LEADERBOARD_URL`
   to its URL and `ALLOWED_ORIGINS` in `wrangler.toml` to the Pages
   origin.

## 9. Data files and schemas

Example entries (values from the design spec).

```json
{
  "id": "rammer.blue",
  "hp": 1, "speed": 120, "size": 30, "points": 15,
  "movement": "pressurePursuit", "aim": "intercept",
  "rangeBand": null,
  "attack": {
    "kind": "ram", "windup": 0.6, "chargeSpeed": 320,
    "chargeDistance": 260, "steerDegPerSec": 90, "cooldown": 3.5
  },
  "sprite": "enemy-rammer-blue", "color": "#1e90ff", "pips": 3
}
```

```json
{
  "id": "meteorCommander", "level": 15, "hp": 200, "bombDamage": 10,
  "size": 96, "reward": "radar", "enrageAfter": 180,
  "baseCooldown": 2.0, "score": 500,
  "movement": { "kind": "patrol", "speed": 70, "band": [0, 0.35] },
  "vulnerability": [{ "after": "orbitalStrike", "duration": 4 }],
  "phases": [
    { "cooldownScale": 1.0, "telegraphScale": 1.0,
      "attacks": [
        { "attack": "meteorSpread", "weight": 60 },
        { "attack": "orbitalStrike", "weight": 40 }
      ],
      "params": { "meteorSpread": { "count": 5, "speed": 180 } } }
  ]
}
```

The example shows one phase; the schema requires exactly three.

```json
{
  "tiers": [
    { "levels": [7, 10], "newType": "beamShooter.teal",
      "counts": [3, 4, 6, 10], "tokens": 2 }
  ],
  "composition": { "newTypeShare": 0.7, "recentTypes": 4 },
  "bossLevels": { "15": "meteorCommander", "30": "skullReaper" }
}
```

## 10. Testing strategy

| Layer       | Tool       | What                                      |
| ----------- | ---------- | ----------------------------------------- |
| Unit        | Vitest     | Pure modules: aim, pool, rng, planner,    |
|             |            | scoring, combo, scheduler, state machines |
| Config      | Vitest     | Schemas, cross references, assets exist   |
|             |            | and are non-empty                         |
| Invariants  | Vitest     | Design spec F1 to F11                     |
| Simulation  | Vitest     | Headless runs with scripted input         |
| DOM         | Vitest +   | HUD bindings, modals, announcer           |
|             | happy-dom  |                                           |
| Worker      | Vitest +   | Routes, validator, rate limits, cleanup   |
|             | workers    | against a local D1                        |
|             | pool       |                                           |
| Contract    | Vitest     | Client and Worker agree on shared schemas |
| End-to-end  | Playwright | Boot, intro, play, pause, game over, save |
|             |            | (leaderboard API mocked with page routes) |
| Performance | Playwright | Stress scene frame times                  |

Headless harness:

```ts
const sim = createSimulation({ seed: 42, startLevel: 15,
  input: scriptedBot('bomb-collector') });
sim.runFor(240);                     // seconds of game time
expect(sim.world.bosses).toHaveLength(0);
```

- `scriptedBot` strategies: `idle`, `star-collector` (greedy path to the
  nearest star with simple hazard avoidance), `bomb-collector`. F11 uses
  `star-collector` on every level 1 to 74.
- The asset test would have caught the 0-byte audio files: every sound in
  `sounds.json` must exist in all three formats and be non-empty.
- Golden plans: `tests/fixtures/level-plans.json`, regenerated only by an
  explicit script, reviewed in the diff.
- Performance budget: simulation step under 4 ms and render under 8 ms at
  the 95th percentile in the stress scene, on CI hardware calibrated once.

### 10.1 Manual testing aids

- `?invincible` (for example `http://localhost:5173/?invincible`) gives the
  player a permanent shield: every hit is absorbed and enemies are knocked
  back and frozen, as with the Shield power-up. `app/dev-options.ts` reads
  it only when `import.meta.env.DEV` is true, so production builds ignore
  it.
- Test runs record nothing: `GameSession.finish` returns the `practice`
  outcome without submitting to the leaderboard, saving a local high score
  or updating unlock progress, and Game Over saves no pending run.

## 11. Migration plan (phases)

Work on a feature branch. Each phase ends green on all quality gates
(Section 12) and with the README changelog updated (repository rule).

### 11.1 Phases

| Phase | Scope                                 | Done when               |
| ----- | ------------------------------------- | ----------------------- |
| 0     | Toolchain reset, layout, asset move   | Empty page builds, CI   |
|       |                                       | green                   |
| 1     | Core: loop, rng, bus, pool, grid,     | Unit tests pass, core   |
|       | logger, state machine, input, config  | fully covered           |
| 2     | Vertical slice: player, Gold Stars,   | Levels 1-14 playable    |
|       | teal act, levels 1-14, HUD, modals,   |                         |
|       | storage, audio port, renderer         |                         |
| 3     | Specials: Green, Blue, Purple, Red,   | Spec 6-7 tests pass     |
|       | combo                                 |                         |
| 4     | Projectiles, beams, Shooters, Beam    | Levels 16-59 playable,  |
|       | Shooters, Destroyers, tokens, slots   | F2-F4 and F8 pass       |
| 5     | Boss framework, bombs, Boss 1 and 2,  | Levels 15 and 30 beaten |
|       | Radar, Shield                         | by bot, F9 passes       |
| 6     | Boss 3 and 4, Ion Pulse, Extended     | Levels 45-74 complete   |
|       | Power, levels 61-74                   |                         |
| 7     | Boss 5, victory, Endless,             | Full run, endless to    |
|       | mini-bosses                           | level 120               |
| 8     | Audio content, effects, a11y pass,    | WCAG checks, e2e and    |
|       | touch and gamepad, performance        | perf green              |
| 9     | Shared leaderboard: contract, Worker, | Two machines see each   |
|       | D1, client service, offline queue     | other's scores on the   |
|       |                                       | deployed site           |

Phase 9 depends only on phase 2 (Game Over flow) and can run in parallel
with phases 3 to 8. The GitHub Pages pipeline is part of phase 0, so every
merge to `main` is playable online from the start.

Phase 0 tasks:

1. Branch from `main`.
2. Replace dependencies and scripts (Section 4); delete `node_modules` and
   the lockfile and reinstall.
3. Create the folder layout (Section 5); move SVGs from
   `src/assets/graphics/` to `assets/images/{branding,design}/`; move sound
   placeholders to `assets/audio/design/` (they are replaced in phase 8).
4. Write `index.html` (valid skeleton, `lang`, meta description in the
   chosen language, external CSS and module script only).
5. Add CI: typecheck, lint, stylelint, markdownlint, html-validate, tests,
   build (`ci.yml`), and the GitHub Pages workflow (Section 8.19).
6. Remove CRA files, the old test runner and the 0-byte placeholders
   (owner approved; `src/` and `public/` cleared on 2026-12-10). Keep
   `src/docs/game-spec.html`: the owner reversed the retirement, so it is
   rebuilt on `css/docs.css` and kept in step with the data files.

### 11.2 File mapping (old to new)

| Old (`src/`)          | New                                           |
| --------------------- | --------------------------------------------- |
| js/main.js            | js/main.ts                                    |
| js/game-engine.js     | modules/core/game-loop.ts, state-machine.ts,  |
|                       | progression/level-flow.ts                     |
| js/player.js          | modules/player/*                              |
| js/enemies.js         | modules/enemies/*                             |
| js/projectiles.js     | modules/combat/*                              |
| js/powerups.js        | modules/powerups/*                            |
| js/levels.js          | modules/progression/*                         |
| js/ui.js              | modules/ui/hud*.ts, boss-bar.ts, announcer.ts |
| js/modals.js          | modules/ui/*-modal.ts, modal-controller.ts    |
| js/storage.js         | modules/persistence/*                         |
| js/audio.js (ported)  | modules/audio/*                               |
| js/particles.js       | modules/render/particles.ts                   |
| data/config.json      | data/game.json, player.json, powerups.json    |
| data/levels.json      | data/progression.json                         |
| data/high-scores.json | data/high-scores.seed.json                    |
| css/*.css             | css/above-the-fold.css, main.css,             |
|                       | components/*.css                              |
| tests/*               | tests/unit, integration, e2e (`*.test.ts`)    |
| docs/game-spec.html   | Kept; rebuilt on css/docs.css (spec Q7)       |
| (none)                | manual.html (player manual) at root           |
| index.html, public/   | index.html at root                            |

## 12. Quality gates

A change is done only when all of these pass with zero errors and zero
warnings:

1. `npm run typecheck`
2. `npm run lint`, `npm run lint:css`, `npm run lint:md`
3. `npm run test` (coverage threshold met)
4. `npm run build`, then `npm run validate:html` on the built page
5. `npm run test:e2e` for phases 2 onward; Worker tests for phase 9
6. Manual: keyboard-only playthrough of one level and one boss; screen
   reader check of HUD and modals; reduced-motion check; no console output
   other than logger lines; no broken asset requests in the network panel.
7. README changelog entry for the change.

## 13. Risks and mitigations

| Risk                                   | Mitigation                     |
| -------------------------------------- | ------------------------------ |
| Balance off once played                | All numbers in JSON; invariant |
|                                        | tests keep fairness while      |
|                                        | tuning                         |
| Audio assets late or missing           | Port tolerates load errors;    |
|                                        | asset test flags gaps          |
| SVG tinting cost on low-end devices    | Pre-rasterised cache at load   |
| Too many simultaneous threats          | Attack tokens, projectile cap  |
| Determinism broken by stray randomness | Lint rule bans `Math.random`   |
|                                        | and `Date.now` in simulation   |
| Scope (5 bosses, 17 boss attacks)      | Phase gates; bosses ship one   |
|                                        | at a time behind data          |
| Faked leaderboard scores               | Tickets, bounds, rate limits;  |
|                                        | replay verification later      |
| Free-tier limits or provider change    | `LeaderboardPort` isolates the |
|                                        | backend; offline mode works    |
| Abusive names                          | Name rules, blocklist, hidden  |
|                                        | flag for moderation            |

## 14. Implementation deviations

The first implementation (2026-12-10) differs from this guide in the
following ways. Each is deliberate; revisit them only with a reason.

| Area            | Guide                   | Implemented and why              |
| --------------- | ----------------------- | -------------------------------- |
| Entity storage  | Object pools            | Plain arrays compacted in place  |
|                 |                         | once per tick; simpler, and no   |
|                 |                         | allocation hot spot was measured |
| Movement        | Separate integrate step | Each system integrates its own   |
|                 |                         | entities; order stays fixed      |
| Audio (D12)     | Howler with files       | Web Audio: 25 recordings (Opus,  |
|                 |                         | AAC, MP3) via `data/sounds.json` |
|                 |                         | with synthesised fallback and 15 |
|                 |                         | synthesised-only sounds          |
| Music           | Looping music files     | Synthesised score in             |
|                 |                         | `data/music.json`, look-ahead    |
|                 |                         | sequencer on a worker clock      |
|                 |                         | (spec 17.1)                      |
| Font files      | WOFF2 plus OTF          | WOFF2 (latin, latin-ext) plus    |
|                 |                         | TTF: no upstream OTF exists      |
| DOM tests       | happy-dom               | jsdom 29: happy-dom types need   |
|                 |                         | `@types/node` 25 (Node 22 here)  |
| Test runner     | Vitest 5                | Vitest 4.1: html-validate 10     |
|                 |                         | peer range                       |
| Lint tools      | Latest majors           | Stylelint 17, html-validate 10:  |
|                 |                         | the latest need Node 22.22+      |
| Worker SQL port | D1 types everywhere     | `SqlDatabase` port; D1 only in   |
|                 |                         | `bindings.ts`; tests use sql.js  |
| E2E browser     | Playwright              | Not added yet; an in-process     |
|                 |                         | client-to-Worker test covers the |
|                 |                         | leaderboard flow end to end      |
