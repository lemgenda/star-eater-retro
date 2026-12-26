/**
 * Purple Star shock wave. Collecting the star starts a ring at the pickup
 * that grows at `powerups.purple.waveSpeed` until it has covered the whole
 * arena. Every live enemy is destroyed, and every shot cleared, the moment
 * the front reaches it, so the screen empties outward rather than all at
 * once. Each destroyed enemy scores `scoring.purplePerEnemy` plus its kill
 * points.
 */
import { distance, type Vec2 } from '../core/vec2.ts';
import { killEnemy } from '../combat/damage.ts';
import { addScore, paid } from '../progression/scoring.ts';
import type { World } from '../world/types.ts';

/** Radius that reaches the arena corner farthest from `origin`. */
function coverRadius(world: World, origin: Vec2): number {
  const { width, height } = world.config.rules.arena;
  return Math.hypot(Math.max(origin.x, width - origin.x), Math.max(origin.y, height - origin.y));
}

export function startPurpleWave(world: World, origin: Vec2): void {
  world.purpleWaves.push({ origin: { ...origin }, radius: 0, maxRadius: coverRadius(world, origin) });
  world.director.respawnPause = world.config.rules.powerups.purple.respawnPause;
}

export function updatePurpleWaves(world: World, dt: number): void {
  if (world.purpleWaves.length === 0) return;
  const speed = world.config.rules.powerups.purple.waveSpeed;
  const perEnemy = world.config.rules.scoring.purplePerEnemy;
  for (const wave of world.purpleWaves) {
    wave.radius = Math.min(wave.maxRadius, wave.radius + speed * dt);
    for (const enemy of world.enemies) {
      if (enemy.dead || enemy.spawning > 0) continue;
      if (distance(enemy.pos, wave.origin) <= wave.radius + enemy.def.size / 2) {
        killEnemy(world, enemy, 'purpleStar');
        addScore(world, paid(world, perEnemy));
      }
    }
    for (const proj of world.projectiles) {
      if (!proj.dead && distance(proj.pos, wave.origin) <= wave.radius + proj.radius) proj.dead = true;
    }
  }
  world.purpleWaves = world.purpleWaves.filter((w) => w.radius < w.maxRadius);
}
