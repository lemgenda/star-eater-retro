import type { EnemyDef } from '../config/schemas.ts';
import type { Vec2 } from '../core/vec2.ts';
import { allocateId } from '../world/world.ts';
import type { EnemyState, LevelScaling, World } from '../world/types.ts';

export function createEnemy(
  world: World,
  def: EnemyDef,
  pos: Vec2,
  scaling: LevelScaling,
  summoned: boolean,
): EnemyState {
  const heading = world.rng.range(0, Math.PI * 2);
  const enemy: EnemyState = {
    id: allocateId(world),
    def,
    pos: { ...pos },
    prev: { ...pos },
    vel: { x: 0, y: 0 },
    hp: Math.round(def.hp * scaling.hpScale),
    heading,
    frozen: 0,
    spawning: world.config.rules.levelFlow.portal,
    speedScale: scaling.speed,
    cooldownScale: scaling.cooldown,
    pointsScale: scaling.points,
    summoned,
    returns: !summoned,
    lastPulse: -1,
    brain: {
      timer: world.rng.range(1.5, 3),
      heading,
      toggle: world.rng.chance(0.5),
      slot: null,
      phase: world.rng.range(0, Math.PI * 2),
      side: world.rng.chance(0.5) ? 1 : -1,
    },
    attack: {
      phase: 'idle',
      timer: 0,
      cooldown: world.rng.range(0.5, 1) * def.attack.cooldown * scaling.cooldown,
      hasToken: false,
      tokenWait: 0,
      aim: 0,
      chosen: def.attack.kind === 'ram' ? 'ram' : def.attack.kind === 'beam' ? 'beam' : 'burst',
      travelled: 0,
      beamId: null,
    },
    order: null,
    dead: false,
  };
  world.enemies.push(enemy);
  world.events.enqueue('enemy:spawning', { id: enemy.id, type: def.id, pos: { ...pos } });
  return enemy;
}
