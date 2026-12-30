/** Per-enemy update: portal, freeze, movement, attacks, integration. */
import { clampToArena } from '../world/arena.ts';
import type { EnemyState, System, World } from '../world/types.ts';
import { updateAttack } from './attacks.ts';
import { flyTo, movementStrategies } from './movement.ts';

const isEnemyFrozen = (world: World, enemy: EnemyState): boolean =>
  enemy.frozen > 0 || world.freeze > 0;

/** Harmless while spawning or frozen (spec 7.3, 9.5). */
export const isEnemyHarmful = (world: World, enemy: EnemyState): boolean =>
  !enemy.dead && enemy.spawning <= 0 && !isEnemyFrozen(world, enemy);

function updateEnemy(world: World, enemy: EnemyState, dt: number): void {
  enemy.prev = { ...enemy.pos };
  if (enemy.spawning > 0) {
    enemy.spawning -= dt;
    if (enemy.spawning <= 0) world.events.enqueue('enemy:spawned', { id: enemy.id, type: enemy.def.id });
    return;
  }
  enemy.frozen = Math.max(0, enemy.frozen - dt);
  if (isEnemyFrozen(world, enemy)) {
    enemy.vel = { x: 0, y: 0 };
    return;
  }
  const attacking = updateAttack(world, enemy, dt);
  const charging = enemy.attack.phase === 'active' && enemy.attack.chosen === 'ram';
  if (!attacking) {
    const goal = enemy.order?.goal ?? null;
    enemy.vel = goal === null ? movementStrategies[enemy.def.movement](world, enemy, dt) : flyTo(enemy, goal);
  } else if (!charging) {
    enemy.vel = { x: 0, y: 0 };
  }
  const radius = enemy.def.size / 2;
  const next = { x: enemy.pos.x + enemy.vel.x * dt, y: enemy.pos.y + enemy.vel.y * dt };
  const clamped = clampToArena(world.config.rules, next, radius);
  if (clamped.hitX || clamped.hitY) {
    if (enemy.def.movement === 'wander') {
      enemy.brain.heading = Math.atan2(clamped.hitY ? -enemy.vel.y : enemy.vel.y, clamped.hitX ? -enemy.vel.x : enemy.vel.x);
    }
    if (charging) enemy.attack.travelled = Infinity;
  }
  enemy.pos = clamped.pos;
  if (Math.hypot(enemy.vel.x, enemy.vel.y) > 1) enemy.heading = Math.atan2(enemy.vel.y, enemy.vel.x);
}

export const enemySystem: System = {
  id: 'enemies',
  update(world, dt) {
    for (const enemy of world.enemies) {
      if (!enemy.dead) updateEnemy(world, enemy, dt);
    }
  },
};
