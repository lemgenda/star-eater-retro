/**
 * StarBlaster firing and shots (design Section 4.1). While fire is held the
 * guns shoot along the ship's nose at the fire interval, one bullet per
 * gun (`blaster-guns.ts`) while bullets and the live-shot cap allow. A shot hits one enemy, destroys any enemy projectile it touches
 * (beams excepted). In the campaign it stops on a boss without hurting it
 * (decision 4); in Endless Mode it damages the boss (design Section 5.3).
 */
import { distance, fromAngle, add, scale } from '../core/vec2.ts';
import { damageBossBy, damageEnemy } from '../combat/damage.ts';
import { allocateId } from '../world/world.ts';
import type { PlayerShot, System, World } from '../world/types.ts';
import { recordUse } from '../mastery/mastery-tracker.ts';
import { blasterGuns } from './blaster-guns.ts';
import { blasterStats } from './weapon-stats.ts';

const firing = (world: World): boolean => world.flow.phase === 'active' || world.flow.phase === 'bossFight';

const shotRules = (world: World) => world.config.arsenal.starBlaster.shot;

const liveShots = (world: World): number => world.playerShots.reduce((n, s) => n + (s.dead ? 0 : 1), 0);

function fire(world: World): void {
  const a = world.run.arsenal;
  const p = world.player;
  const stats = blasterStats(world);
  const size = world.config.rules.player.size;
  const dir = fromAngle(p.facing);
  const right = fromAngle(p.facing + Math.PI / 2);
  const room = shotRules(world).maxShots - liveShots(world);
  const guns = blasterGuns(world).slice(0, Math.min(a.bullets, room));
  for (const gun of guns) {
    world.playerShots.push({
      id: allocateId(world),
      pos: add(add(p.pos, scale(dir, gun.forward * size)), scale(right, gun.side * size)),
      vel: add(scale(dir, stats.bulletSpeed), p.vel),
      life: stats.range / stats.bulletSpeed,
      damage: stats.damage,
      dead: false,
    });
  }
  a.bullets -= guns.length;
  a.cooldown = stats.fireInterval;
  a.shotsFired += guns.length;
  // Mastery counts trigger pulls, so extra guns do not speed up the curve.
  recordUse(world, 'blasterShots', 1);
  const first = world.playerShots[world.playerShots.length - guns.length];
  if (first !== undefined) world.events.enqueue('weapon:fired', { weapon: 'starBlaster', pos: { ...first.pos }, angle: p.facing });
  world.events.enqueue('ammo:changed', { bullets: a.bullets, capacity: a.capacity });
}

/** Whether a shot may leave this tick. */
function canFire(world: World): boolean {
  const a = world.run.arsenal;
  const live = liveShots(world);
  return (
    a.blaster &&
    world.input.fireHeld &&
    firing(world) &&
    a.cooldown <= 0 &&
    a.bullets > 0 &&
    live < shotRules(world).maxShots
  );
}

function outside(world: World, shot: PlayerShot): boolean {
  const { width, height } = world.config.rules.arena;
  return shot.pos.x < 0 || shot.pos.y < 0 || shot.pos.x > width || shot.pos.y > height;
}

/** Resolve one shot against enemies, enemy projectiles and bosses. */
function hit(world: World, shot: PlayerShot): void {
  const r = shotRules(world).radius;
  for (const enemy of world.enemies) {
    if (enemy.dead || enemy.spawning > 0) continue;
    if (distance(enemy.pos, shot.pos) > r + enemy.def.size * 0.4) continue;
    damageEnemy(world, enemy, shot.damage, 'starBlaster');
    shot.dead = true;
    world.events.enqueue('shot:hit', { target: 'enemy' });
    return;
  }
  for (const proj of world.projectiles) {
    if (proj.dead || distance(proj.pos, shot.pos) > r + proj.radius) continue;
    proj.dead = true;
    shot.dead = true;
    world.events.enqueue('shot:hit', { target: 'projectile' });
    return;
  }
  for (const boss of world.bosses) {
    if (boss.dead || boss.move.fade > 0) continue;
    if (distance(boss.pos, shot.pos) > r + boss.def.size * 0.4) continue;
    shot.dead = true;
    world.events.enqueue('shot:hit', { target: 'boss' });
    // Campaign bosses are immune (decision 4); Endless bosses take weapon damage (design 5.3).
    if (world.run.mode === 'endless') damageBossBy(world, boss, shot.damage);
    else world.events.enqueue('shot:deflected', { pos: { ...shot.pos } });
    return;
  }
}

function updateShots(world: World, dt: number): void {
  for (const shot of world.playerShots) {
    if (shot.dead) continue;
    shot.pos = add(shot.pos, scale(shot.vel, dt));
    shot.life -= dt;
    if (shot.life <= 0 || outside(world, shot)) {
      shot.dead = true;
      continue;
    }
    hit(world, shot);
  }
}

export const starBlasterSystem: System = {
  id: 'starBlaster',
  update(world, dt) {
    const a = world.run.arsenal;
    a.cooldown = Math.max(0, a.cooldown - dt);
    if (canFire(world)) fire(world);
    updateShots(world, dt);
  },
};
