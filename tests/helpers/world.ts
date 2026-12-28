/** Shared fixtures: validated config, fresh worlds and a stepping helper. */
import { loadConfig, type GameConfig } from '../../js/modules/config/game-config.ts';
import { STEP } from '../../js/modules/core/game-loop.ts';
import { startRun, stepWorld } from '../../js/modules/simulation/simulation.ts';
import { NO_INPUT, type GameMode, type HangarSnapshot, type InputSnapshot, type World } from '../../js/modules/world/types.ts';

let cached: GameConfig | null = null;

export function config(): GameConfig {
  cached ??= loadConfig();
  return cached;
}

export interface WorldOptions {
  readonly seed?: number;
  readonly mode?: GameMode;
  readonly assist?: boolean;
  readonly startLevel?: number;
  readonly disableInversion?: boolean;
  readonly invincible?: boolean;
  readonly warp?: boolean;
  readonly killerRam?: boolean;
  readonly hangar?: HangarSnapshot;
}

export function newWorld(o: WorldOptions = {}): World {
  return startRun(config(), {
    seed: o.seed ?? 1234,
    mode: o.mode ?? 'campaign',
    assist: o.assist ?? false,
    ...(o.startLevel === undefined ? {} : { startLevel: o.startLevel }),
    ...(o.hangar === undefined ? {} : { hangar: o.hangar }),
    options: {
      disableInversion: o.disableInversion ?? false,
      invincible: o.invincible ?? false,
      warp: o.warp ?? false,
      killerRam: o.killerRam ?? false,
    },
  });
}

/** Step `seconds` of simulated time with an input source. */
export function run(world: World, seconds: number, input: (w: World) => InputSnapshot = () => NO_INPUT): void {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) stepWorld(world, input(world), STEP);
}

/** Step until `done` holds or `maxSeconds` pass; returns elapsed seconds. */
export function runUntil(
  world: World,
  done: (w: World) => boolean,
  maxSeconds: number,
  input: (w: World) => InputSnapshot = () => NO_INPUT,
): number {
  const max = Math.round(maxSeconds / STEP);
  for (let i = 0; i < max; i++) {
    if (done(world)) return i * STEP;
    stepWorld(world, input(world), STEP);
  }
  return maxSeconds;
}
