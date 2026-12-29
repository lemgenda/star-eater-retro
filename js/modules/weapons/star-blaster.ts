/**
 * StarBlaster firing and shots (design Section 4.1). While fire is held the
 * gun shoots along the ship's nose at its fire interval, one bullet per
 * shot. A shot hits one enemy, destroys any enemy projectile it touches
 * (beams excepted). In the campaign it stops on a boss without hurting it
 * (decision 4); in Endless Mode it damages the boss (design Section 5.3).
 */
import type { Target } from '../wingmen/targets.ts';
import { wingmanDamage } from '../wingmen/wingman-weapons.ts';
import { distance, fromAngle, add, scale } from '../core/vec2.ts';
import { damageBossBy, damageEnemy } from '../combat/damage.ts';
import { hitProjectile } from '../combat/projectile-hit.ts';
import { allocateId } from '../world/world.ts';
import type { GameEvents } from '../world/events.ts';
import type { PlayerShot, System, World } from '../world/types.ts';
import { hasMilestone, recordUse } from '../mastery/mastery-tracker.ts';
import { shipAppearanceConfig } from '../../../shared/ship-appearance.ts';
import { shipMountToArena } from '../../../shared/ship-mount-geometry.ts';
import { blasterStats } from './weapon-stats.ts';
import { inPlay } from '../world/in-play.ts';

const shotRules = (world: World) => world.config.arsenal.starBlaster.shot;

function firingMounts(world: World) {
  const modules = shipAppearanceConfig.mounts.retro.modules;
  const endless = world.run.mode === 'endless';
  const mounts = endless && hasMilestone(world, 'blasterShots', 'innerWingBlasters')
    ? [...modules.innerWingBlasters]
    : [...modules.noseBlasters];
  if (endless && hasMilestone(world, 'blasterShots', 'thirdNoseBlaster')) mounts.push(...modules.thirdNoseBlaster);
  return mounts;
}

function fire(world: World): void {
  const a = world.run.arsenal;
  const p = world.player;
  const stats = blasterStats(world);
  const dir = fromAngle(p.facing);
  const mounts = firingMounts(world);
  const origins = mounts.map((mount) => shipMountToArena(
    p.pos, p.facing, world.config.rules.player.size, mount,
  ));
  for (const origin of origins) {
    world.playerShots.push({
      id: allocateId(world),
      pos: origin,
      vel: add(scale(dir, stats.bulletSpeed), p.vel),
      life: stats.range / stats.bulletSpeed,
      damage: stats.damage,
      dead: false,
    });
  }
  // One trigger pull consumes one round and advances mastery once, regardless
  // of how many physical projectiles the unlocked mount layout creates.
  // The Santa ship never runs out.
  if (world.run.santa === null) a.bullets -= 1;
  a.cooldown = stats.fireInterval;
  a.shotsFired += 1;
  world.run.pilot.log.shots += origins.length;
  recordUse(world, 'blasterShots', 1);
  const eventOrigin = origins[0] ?? p.pos;
  world.events.enqueue('weapon:fired', { weapon: 'starBlaster', pos: { ...eventOrigin }, angle: p.facing });
  world.events.enqueue('ammo:changed', { bullets: a.bullets, capacity: a.capacity });
}

/** Whether a shot may leave this tick. */
function canFire(world: World): boolean {
  const a = world.run.arsenal;
  const live = world.playerShots.reduce((n, s) => n + (s.dead || s.wingman !== undefined ? 0 : 1), 0);
  const volleySize = firingMounts(world).length;
  return (
    a.blaster &&
    world.input.fireHeld &&
    inPlay(world) &&
    a.cooldown <= 0 &&
    a.bullets > 0 &&
    live + volleySize <= shotRules(world).maxShots
  );
}

function outside(world: World, shot: PlayerShot): boolean {
  const { width, height } = world.config.rules.arena;
  return shot.pos.x < 0 || shot.pos.y < 0 || shot.pos.x > width || shot.pos.y > height;
}

function reportHit(world: World, shot: PlayerShot, target: GameEvents['shot:hit']['target']): void {
  if (shot.wingman === undefined) world.run.pilot.log.hits += 1;
  world.events.enqueue('shot:hit', { target, pos: { ...shot.pos }, heading: Math.atan2(shot.vel.y, shot.vel.x), wingman: shot.wingman !== undefined });
}

function strike(world: World, shot: PlayerShot, target: Target): void {
  if (shot.wingman !== undefined) wingmanDamage(world, world.wingmen.find((w) => w.id === shot.wingman), target, shot.damage);
  else if ('spawning' in target) damageEnemy(world, target, shot.damage, 'starBlaster');
  else damageBossBy(world, target, shot.damage);
}

/** Resolve one shot against enemies, enemy projectiles and bosses. */
function hit(world: World, shot: PlayerShot): void {
  const r = shotRules(world).radius;
  for (const enemy of world.enemies) {
    if (enemy.dead || enemy.spawning > 0) continue;
    if (distance(enemy.pos, shot.pos) > r + enemy.def.size * 0.4) continue;
    strike(world, shot, enemy);
    shot.dead = true;
    reportHit(world, shot, 'enemy');
    return;
  }
  for (const proj of world.projectiles) {
    if (proj.dead || distance(proj.pos, shot.pos) > r + proj.radius) continue;
    hitProjectile(world, proj);
    shot.dead = true;
    reportHit(world, shot, 'projectile');
    return;
  }
  for (const boss of world.bosses) {
    if (boss.dead || boss.move.fade > 0) continue;
    if (distance(boss.pos, shot.pos) > r + boss.def.size * 0.4) continue;
    shot.dead = true;
    reportHit(world, shot, 'boss');
    // Campaign bosses are immune (decision 4); Endless bosses take weapon damage (design 5.3).
    if (world.run.mode === 'endless') strike(world, shot, boss);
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
