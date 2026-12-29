/** The weapons of a wingman: shares of what the player's own ship can do. */
import { damageBossBy, damageEnemy } from '../combat/damage.ts';
import { hitProjectile } from '../combat/projectile-hit.ts';
import { wrapAngle } from '../core/math.ts';
import { add, distPointSegment, distance, fromAngle, scale, type Vec2 } from '../core/vec2.ts';
import { ionPulseStats } from '../powerups/power-stats.ts';
import { beamStats, blasterStats } from '../weapons/weapon-stats.ts';
import type { WingmanControls, WingmanState, World } from '../world/types.ts';
import { allocateId } from '../world/world.ts';
import { chosenTarget, targets, type Target } from './targets.ts';

/** Wingmen shots do not count toward the player's own limit, but have one. */
const MAX_SHOTS = 24;
/** Share of its size in which a ship is hit, as for the player's shots. */
const BODY = 0.4;

const nose = (world: World, w: WingmanState): Vec2 => add(w.pos, scale(fromAngle(w.facing), world.config.rules.player.size * 0.4));
const pulseRadius = (world: World): number => ionPulseStats(world).radius * world.config.wingmen.ionPulse.radiusShare;

function onTarget(world: World, w: WingmanState, target: Target): boolean {
  const angle = Math.atan2(target.pos.y - w.pos.y, target.pos.x - w.pos.x);
  return Math.abs(wrapAngle(angle - w.facing)) < world.config.wingmen.blaster.arc;
}

export const blasterReaches = (world: World, w: WingmanState, target: Target): boolean =>
  onTarget(world, w, target) && distance(w.pos, target.pos) - target.def.size / 2 <= blasterStats(world).range;

export const laserReaches = (world: World, w: WingmanState, target: Target): boolean =>
  onTarget(world, w, target) && distance(nose(world, w), target.pos) - target.def.size * BODY <= beamStats(world).range;

const caught = (world: World, w: WingmanState): Target[] =>
  targets(world).filter((one) => distance(one.pos, w.pos) <= pulseRadius(world) + one.def.size / 2);

export const pulseReaches = (world: World, w: WingmanState): boolean => caught(world, w).length > 0;

/** Damage to `target`, written down for the wingman that did it. */
export function wingmanDamage(world: World, w: WingmanState | undefined, target: Target, amount: number): void {
  const chosen = w !== undefined && chosenTarget(world, w.role, w.pos) === target;
  const before = target.hp;
  if ('spawning' in target) damageEnemy(world, target, amount, 'wingman');
  else damageBossBy(world, target, amount);
  if (w === undefined) return;
  const done = before - Math.max(0, target.hp);
  w.tally.damage += done;
  if (chosen) w.tally.chosenDamage += done;
  if ('spawning' in target && target.dead) w.tally.kills += 1;
}

function fireBlaster(world: World, w: WingmanState): void {
  const rules = world.config.wingmen.blaster;
  const stats = blasterStats(world);
  if (w.shotCooldown > 0 || world.playerShots.filter((s) => s.wingman !== undefined && !s.dead).length >= MAX_SHOTS) return;
  w.shotCooldown = stats.fireInterval * rules.intervalFactor;
  world.playerShots.push({
    id: allocateId(world),
    pos: nose(world, w),
    vel: scale(fromAngle(w.facing), stats.bulletSpeed),
    life: stats.range / stats.bulletSpeed,
    damage: stats.damage * rules.damageShare,
    wingman: w.id,
    dead: false,
  });
  world.events.enqueue('wingman:fired', { role: w.role, pos: { ...w.pos }, angle: w.facing });
}

/** How far along the line from `from` a ship stops the laser; null when it passes. */
function stopsAt(target: Target, from: Vec2, way: Vec2, width: number): number | null {
  const dx = target.pos.x - from.x;
  const dy = target.pos.y - from.y;
  const along = dx * way.x + dy * way.y;
  const reach = target.def.size * BODY;
  return along > 0 && Math.abs(dx * way.y - dy * way.x) <= reach + width / 2 ? Math.max(0, along - reach) : null;
}

function burn(world: World, w: WingmanState, dt: number): void {
  const rules = world.config.wingmen.laser;
  const stats = beamStats(world);
  const from = nose(world, w);
  const way = fromAngle(w.facing);
  let length = stats.range;
  let hit: Target | null = null;
  for (const target of targets(world)) {
    const at = stopsAt(target, from, way, stats.width);
    if (at === null || at > length) continue;
    length = at;
    hit = target;
  }
  const to = add(from, scale(way, length));
  w.laser = { from, to, width: stats.width };
  w.energy = Math.max(0, w.energy - dt / rules.seconds);
  if (hit !== null) wingmanDamage(world, w, hit, stats.damagePerSecond * rules.damageShare * dt);
  for (const shot of world.projectiles) {
    if (!shot.dead && distPointSegment(shot.pos, from, to) <= stats.width / 2 + shot.radius) hitProjectile(world, shot);
  }
  if (w.energy === 0 && world.rng.chance(rules.overheatChance)) w.overheated = rules.overheatSeconds;
}

function pulse(world: World, w: WingmanState): void {
  const rules = world.config.wingmen.ionPulse;
  const radius = pulseRadius(world);
  w.ionCooldown = rules.cooldown;
  for (const target of caught(world, w)) wingmanDamage(world, w, target, ionPulseStats(world).damage * rules.damageShare);
  for (const shot of world.projectiles) {
    if (!shot.dead && distance(shot.pos, w.pos) <= radius + shot.radius) hitProjectile(world, shot);
  }
  world.events.enqueue('wingman:pulse', { role: w.role, pos: { ...w.pos }, radius });
}

/** Fires what this wingman carries as its controls say. A Berserker on the run holds fire. */
export function useWeapons(world: World, w: WingmanState, controls: WingmanControls, dt: number): void {
  const { roles, laser } = world.config.wingmen;
  const all = roles[w.role].allWeapons && !w.retreating;
  w.shotCooldown = Math.max(0, w.shotCooldown - dt);
  w.ionCooldown = Math.max(0, w.ionCooldown - dt);
  w.overheated = Math.max(0, w.overheated - dt);
  w.laser = null;
  if (controls.fire && !w.retreating) fireBlaster(world, w);
  if (all && controls.ion && w.ionCooldown === 0) pulse(world, w);
  if (all && controls.beam && w.overheated === 0 && w.energy > 0) burn(world, w, dt);
  else if (w.overheated === 0) w.energy = Math.min(1, w.energy + dt / laser.rechargeSeconds);
}
