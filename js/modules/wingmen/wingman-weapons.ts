/** The weapons of a wingman: shares of what the player's own ship can do. */
import { damageBossBy, damageEnemy } from '../combat/damage.ts';
import { hitProjectile } from '../combat/projectile-hit.ts';
import { wrapAngle } from '../core/math.ts';
import { add, distPointSegment, distance, fromAngle, scale } from '../core/vec2.ts';
import { ionPulseStats } from '../powerups/power-stats.ts';
import { beamStats, blasterStats } from '../weapons/weapon-stats.ts';
import type { WingmanState, World } from '../world/types.ts';
import { allocateId } from '../world/world.ts';
import type { Target } from './wingman-pilots.ts';

/** Wingmen shots do not count toward the player's own limit, but have one. */
const MAX_SHOTS = 24;

const nose = (world: World, w: WingmanState) => add(w.pos, scale(fromAngle(w.facing), world.config.rules.player.size * 0.4));

function onTarget(world: World, w: WingmanState, target: Target): boolean {
  const angle = Math.atan2(target.pos.y - w.pos.y, target.pos.x - w.pos.x);
  return Math.abs(wrapAngle(angle - w.facing)) < world.config.wingmen.blaster.arc;
}

function fireBlaster(world: World, w: WingmanState, target: Target): void {
  const rules = world.config.wingmen.blaster;
  const stats = blasterStats(world);
  if (w.shotCooldown > 0 || distance(w.pos, target.pos) - target.def.size / 2 > stats.range) return;
  if (world.playerShots.filter((s) => s.wingman === true && !s.dead).length >= MAX_SHOTS) return;
  w.shotCooldown = stats.fireInterval * rules.intervalFactor;
  world.playerShots.push({
    id: allocateId(world),
    pos: nose(world, w),
    vel: scale(fromAngle(w.facing), stats.bulletSpeed),
    life: stats.range / stats.bulletSpeed,
    damage: stats.damage * rules.damageShare,
    wingman: true,
    dead: false,
  });
  world.events.enqueue('wingman:fired', { pos: { ...w.pos }, angle: w.facing });
}

function burn(world: World, w: WingmanState, target: Target, dt: number): void {
  const rules = world.config.wingmen.laser;
  const stats = beamStats(world);
  const from = nose(world, w);
  const away = distance(from, target.pos) - target.def.size * 0.4;
  w.laser = null;
  if (w.overheated > 0 || w.energy <= 0 || away > stats.range) return;
  const to = add(from, scale(fromAngle(w.facing), Math.max(0, away)));
  w.laser = { from, to, width: stats.width };
  w.energy = Math.max(0, w.energy - dt / rules.seconds);
  const amount = stats.damagePerSecond * rules.damageShare * dt;
  if ('spawning' in target) damageEnemy(world, target, amount, 'wingman');
  else damageBossBy(world, target, amount);
  for (const shot of world.projectiles) {
    if (!shot.dead && distPointSegment(shot.pos, from, to) <= stats.width / 2 + shot.radius) hitProjectile(world, shot);
  }
  if (w.energy === 0 && world.rng.chance(rules.overheatChance)) w.overheated = rules.overheatSeconds;
}

function pulse(world: World, w: WingmanState): void {
  const rules = world.config.wingmen.ionPulse;
  const stats = ionPulseStats(world);
  const radius = stats.radius * rules.radiusShare;
  const caught = (target: Target): boolean => !target.dead && distance(target.pos, w.pos) <= radius + target.def.size / 2;
  const enemies = world.enemies.filter((e) => e.spawning <= 0 && caught(e));
  const bosses = world.bosses.filter((b) => b.move.fade <= 0 && caught(b));
  if (w.ionCooldown > 0 || enemies.length + bosses.length === 0) return;
  w.ionCooldown = rules.cooldown;
  for (const enemy of enemies) damageEnemy(world, enemy, stats.damage * rules.damageShare, 'wingman');
  for (const boss of bosses) damageBossBy(world, boss, stats.damage * rules.damageShare);
  for (const shot of world.projectiles) {
    if (!shot.dead && distance(shot.pos, w.pos) <= radius + shot.radius) hitProjectile(world, shot);
  }
  world.events.enqueue('wingman:pulse', { pos: { ...w.pos }, radius });
}

/** Fires at `target` what this wingman carries; null rests the weapons. */
export function useWeapons(world: World, w: WingmanState, target: Target | null, dt: number): void {
  w.shotCooldown = Math.max(0, w.shotCooldown - dt);
  w.ionCooldown = Math.max(0, w.ionCooldown - dt);
  w.overheated = Math.max(0, w.overheated - dt);
  if (target === null || !onTarget(world, w, target)) {
    w.laser = null;
    if (w.overheated === 0) w.energy = Math.min(1, w.energy + dt / world.config.wingmen.laser.rechargeSeconds);
    return;
  }
  fireBlaster(world, w, target);
  if (!world.config.wingmen.roles[w.role].allWeapons) return;
  pulse(world, w);
  if (!target.dead) burn(world, w, target, dt);
}
