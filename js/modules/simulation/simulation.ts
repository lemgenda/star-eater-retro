/** Simulation orchestrator: ordered systems, assist time scale, event flush. */
import { wingmanSystem } from '../wingmen/wingman-system.ts';
import { bossSystem } from '../bosses/boss-system.ts';
import { bossTargetSystem } from '../bosses/boss-target.ts';
import { collectableSystem } from '../collectables/collectable-system.ts';
import { collisionSystem } from '../combat/collision-system.ts';
import { projectileSystem } from '../combat/projectile-system.ts';
import { directorSystem, freeEnemyResources } from '../enemies/director.ts';
import { enemySystem } from '../enemies/enemy-system.ts';
import { playerSystem } from '../player/player-system.ts';
import { powerupSystem } from '../powerups/powerup-system.ts';
import { starBlasterSystem } from '../weapons/star-blaster.ts';
import { survivalSystem } from '../endless/survival.ts';
import { planFirstLevel } from '../endless/adaptive-level.ts';
import { lemnetSystem } from '../lemnet/lemnet-system.ts';
import { reinforcementSystem } from '../endless/reinforcement-system.ts';
import { waveSystem } from '../endless/wave-system.ts';
import { noseBeamSystem } from '../weapons/nose-beam.ts';
import { starPowerAuraSystem } from '../powerups/star-power-aura.ts';
import { levelFlowSystem, progressionSystem } from '../progression/level-flow.ts';
import type { GameConfig } from '../config/game-config.ts';
import { startLevel } from '../progression/level-flow.ts';
import { createWorld, sweepDead, type NewRunOptions } from '../world/world.ts';
import { flyTestShip } from '../endless/lent-ship.ts';
import { enterSanta } from '../santa/santa-ship.ts';
import type { InputSnapshot, System, World } from '../world/types.ts';

const cleanupSystem: System = {
  id: 'cleanup',
  update(world) {
    for (const enemy of world.enemies) if (enemy.dead) freeEnemyResources(world, enemy);
    sweepDead(world);
  },
};

/** Spec / guide system order (guide Section 6.3). */
const SYSTEMS: readonly System[] = [
  levelFlowSystem,
  playerSystem,
  starBlasterSystem,
  starPowerAuraSystem,
  survivalSystem,
  directorSystem,
  collectableSystem,
  lemnetSystem,
  enemySystem,
  bossTargetSystem,
  bossSystem,
  projectileSystem,
  noseBeamSystem,
  wingmanSystem,
  // Pulse interactions must resolve after enemy/projectile motion and before contacts.
  powerupSystem,
  collisionSystem,
  waveSystem,
  reinforcementSystem,
  progressionSystem,
  cleanupSystem,
];

export function stepWorld(world: World, input: InputSnapshot, dt: number): void {
  world.input = input;
  const scaled = world.run.assist ? dt * world.config.rules.player.assistSpeed : dt;
  world.player.prev = { ...world.player.pos };
  const freezeAtStepStart = world.freeze;
  const bossSlowAtStepStart = world.bossSlow;
  for (const system of SYSTEMS) system.update(world, scaled);
  // Freeze/slow apply to the entire tick that began while active. Expire the
  // timers only after every system has observed that tick's active state.
  if (freezeAtStepStart > 0) {
    const remaining = world.freeze - scaled;
    world.freeze = remaining <= Number.EPSILON ? 0 : Math.max(0, remaining);
  }
  if (bossSlowAtStepStart > 0) {
    const remaining = world.bossSlow - scaled;
    world.bossSlow = remaining <= Number.EPSILON ? 0 : Math.max(0, remaining);
  }
  world.time += scaled;
  world.tick += 1;
  world.events.flush();
}

/** Create a world and enter its first level. */
export function startRun(config: GameConfig, options: NewRunOptions): World {
  const world = createWorld(config, options);
  if (options.santa !== undefined) enterSanta(world, options.santa);
  if (options.testShip !== undefined) flyTestShip(world, options.testShip);
  planFirstLevel(world);
  startLevel(world);
  return world;
}
