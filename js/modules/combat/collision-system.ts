/** Narrow-phase collision and contact resolution (spec 8.7). */
import { wrapAngle } from '../core/math.ts';
import { distPointSegment, distance } from '../core/vec2.ts';
import { checkComboReward } from '../collectables/collectable-system.ts';
import { collect } from '../collectables/collectable-effects.ts';
import { isEnemyHarmful } from '../enemies/enemy-system.ts';
import type { BeamState, HazardShape, System, World } from '../world/types.ts';
import { isTarget } from '../bosses/boss-target.ts';
import { damageBoss, isShielded, killEnemy, knockPlayer, ramBoss, resolvePlayerHit, shieldBlocks } from './damage.ts';
import { hitProjectile } from './projectile-hit.ts';
import { hitDamage, projectileDamageKind } from '../endless/endless-damage.ts';
import { perkBonus } from '../endless/perks.ts';

export function shapeHits(shape: HazardShape, x: number, y: number, r: number): boolean {
  switch (shape.type) {
    case 'circle':
      return Math.hypot(x - shape.x, y - shape.y) <= shape.r + r;
    case 'rect': {
      const cx = Math.max(shape.x, Math.min(x, shape.x + shape.w));
      const cy = Math.max(shape.y, Math.min(y, shape.y + shape.h));
      return Math.hypot(x - cx, y - cy) <= r;
    }
    case 'band': {
      const inBand = Math.abs(y - shape.y) <= shape.h / 2 + r;
      const inGap = x - r >= shape.gapX && x + r <= shape.gapX + shape.gapW;
      return inBand && !inGap;
    }
  }
}

const playing = (world: World): boolean => world.flow.phase === 'active' || world.flow.phase === 'bossFight';

function contactRadius(world: World): number {
  const rules = world.config.rules;
  return isShielded(world) ? rules.powerups.shield.radius : rules.player.hurtRadius;
}

function enemyContacts(world: World): void {
  const p = world.player;
  const r = contactRadius(world);
  for (const enemy of world.enemies) {
    if (!isEnemyHarmful(world, enemy)) continue;
    if (distance(enemy.pos, p.pos) > r + enemy.def.size * 0.4) continue;
    // Admin Killer Ram: the body blow destroys the enemy and spares the ship.
    if (world.options.killerRam === true) killEnemy(world, enemy, 'shield');
    else resolvePlayerHit(world, 'contact', enemy, hitDamage(world, 'contact', 0));
  }
}

function projectileContacts(world: World): void {
  const p = world.player;
  const shielded = shieldBlocks(world);
  const r = contactRadius(world);
  for (const proj of world.projectiles) {
    // Resolve the projectile's whole tick of travel, not just its endpoint.
    // Relative motion keeps fast shots from tunnelling through a moving ship.
    const relativeStart = { x: proj.prev.x - p.prev.x, y: proj.prev.y - p.prev.y };
    const relativeEnd = { x: proj.pos.x - p.pos.x, y: proj.pos.y - p.pos.y };
    if (proj.dead || distPointSegment({ x: 0, y: 0 }, relativeStart, relativeEnd) > r + proj.radius) continue;
    if (shielded) {
      hitProjectile(world, proj);
      world.events.enqueue('player:absorbed', { source: 'projectile' });
      continue;
    }
    const outcome = resolvePlayerHit(world, 'projectile', null, hitDamage(world, projectileDamageKind(proj), 0));
    if (outcome === 'lifeLost' || outcome === 'absorbed' || outcome === 'damaged') hitProjectile(world, proj);
  }
}

function segmentsIntersect(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }): boolean {
  const cross = (p: typeof a, q: typeof a, r: typeof a): number =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const onSegment = (p: typeof a, q: typeof a, r: typeof a): boolean =>
    q.x >= Math.min(p.x, r.x) - 1e-9 && q.x <= Math.max(p.x, r.x) + 1e-9 &&
    q.y >= Math.min(p.y, r.y) - 1e-9 && q.y <= Math.max(p.y, r.y) + 1e-9;
  const abC = cross(a, b, c);
  const abD = cross(a, b, d);
  const cdA = cross(c, d, a);
  const cdB = cross(c, d, b);
  if (((abC > 0 && abD < 0) || (abC < 0 && abD > 0)) &&
      ((cdA > 0 && cdB < 0) || (cdA < 0 && cdB > 0))) return true;
  return (Math.abs(abC) <= 1e-9 && onSegment(a, c, b)) ||
    (Math.abs(abD) <= 1e-9 && onSegment(a, d, b)) ||
    (Math.abs(cdA) <= 1e-9 && onSegment(c, a, d)) ||
    (Math.abs(cdB) <= 1e-9 && onSegment(c, b, d));
}

/** Minimum distance between the ship's swept path and a beam segment. */
function sweptPathToBeamDistance(
  pathStart: { x: number; y: number },
  pathEnd: { x: number; y: number },
  beamStart: { x: number; y: number },
  beamEndPoint: { x: number; y: number },
): number {
  if (segmentsIntersect(pathStart, pathEnd, beamStart, beamEndPoint)) return 0;
  return Math.min(
    distPointSegment(pathStart, beamStart, beamEndPoint),
    distPointSegment(pathEnd, beamStart, beamEndPoint),
    distPointSegment(beamStart, pathStart, pathEnd),
    distPointSegment(beamEndPoint, pathStart, pathEnd),
  );
}

/**
 * Test the ship's swept path against the beam's swept geometry for this tick.
 * Subdivide beam motion so each midpoint segment is bounded by a conservative
 * movement margin; this covers translating origins and rotating/sweeping rays.
 */
function sweptPathToMovingBeamContact(
  pathStart: { x: number; y: number },
  pathEnd: { x: number; y: number },
  beam: BeamState,
  radius: number,
  intervalStart = 0,
  intervalEnd = 1,
): boolean {
  const angleDelta = wrapAngle(beam.angle - beam.prevAngle);
  const originTravel = distance(beam.prevOrigin, beam.origin) * (intervalEnd - intervalStart);
  const angularTravel = Math.abs(angleDelta) * beam.length * (intervalEnd - intervalStart);
  const totalTravel = originTravel + angularTravel;
  const steps = Math.max(1, Math.min(512, Math.ceil(totalTravel / 4)));
  const movementMargin = totalTravel / (2 * steps);
  const interpolate = (from: number, to: number, t: number): number => from + (to - from) * t;
  const pointAt = (from: { x: number; y: number }, to: { x: number; y: number }, t: number) => ({
    x: interpolate(from.x, to.x, t),
    y: interpolate(from.y, to.y, t),
  });

  for (let i = 0; i < steps; i++) {
    const t0 = intervalStart + (intervalEnd - intervalStart) * i / steps;
    const t1 = intervalStart + (intervalEnd - intervalStart) * (i + 1) / steps;
    const mid = (t0 + t1) / 2;
    const shipStart = pointAt(pathStart, pathEnd, t0);
    const shipEnd = pointAt(pathStart, pathEnd, t1);
    const beamOrigin = pointAt(beam.prevOrigin, beam.origin, mid);
    const angle = beam.prevAngle + angleDelta * mid;
    const beamTip = {
      x: beamOrigin.x + Math.cos(angle) * beam.length,
      y: beamOrigin.y + Math.sin(angle) * beam.length,
    };
    if (sweptPathToBeamDistance(shipStart, shipEnd, beamOrigin, beamTip) <= radius + movementMargin) return true;
  }
  return false;
}

function interpolateHazardShape(from: HazardShape, to: HazardShape, t: number): HazardShape {
  const mix = (a: number, b: number): number => a + (b - a) * t;
  switch (from.type) {
    case 'circle':
      if (to.type !== 'circle') return to;
      return { type: 'circle', x: mix(from.x, to.x), y: mix(from.y, to.y), r: mix(from.r, to.r) };
    case 'rect':
      if (to.type !== 'rect') return to;
      return { type: 'rect', x: mix(from.x, to.x), y: mix(from.y, to.y), w: mix(from.w, to.w), h: mix(from.h, to.h) };
    case 'band':
      if (to.type !== 'band') return to;
      return { type: 'band', y: mix(from.y, to.y), h: mix(from.h, to.h), gapX: mix(from.gapX, to.gapX), gapW: mix(from.gapW, to.gapW) };
  }
}

function hazardShapeTravel(from: HazardShape, to: HazardShape): number {
  switch (from.type) {
    case 'circle':
      if (to.type !== 'circle') return 0;
      return Math.hypot(to.x - from.x, to.y - from.y) + Math.abs(to.r - from.r);
    case 'rect':
      if (to.type !== 'rect') return 0;
      return Math.hypot(to.x - from.x, to.y - from.y) + Math.abs(to.w - from.w) + Math.abs(to.h - from.h);
    case 'band':
      if (to.type !== 'band') return 0;
      return Math.abs(to.y - from.y) + Math.abs(to.gapX - from.gapX) + Math.abs(to.h - from.h) + Math.abs(to.gapW - from.gapW);
  }
}

/** Sweep the ship's path against interpolated hazard geometry for this tick. */
function sweptPathToMovingHazardContact(
  pathStart: { x: number; y: number },
  pathEnd: { x: number; y: number },
  hazard: World['hazards'][number],
  radius: number,
  intervalStart: number,
  intervalEnd: number,
): boolean {
  const playerTravel = distance(pathStart, pathEnd) * (intervalEnd - intervalStart);
  const hazardTravel = hazardShapeTravel(hazard.prevShape, hazard.shape) * (intervalEnd - intervalStart);
  const totalTravel = playerTravel + hazardTravel;
  const steps = Math.max(1, Math.min(512, Math.ceil(totalTravel / 4)));
  const movementMargin = totalTravel / (2 * steps);
  for (let i = 0; i < steps; i++) {
    const t0 = intervalStart + (intervalEnd - intervalStart) * i / steps;
    const t1 = intervalStart + (intervalEnd - intervalStart) * (i + 1) / steps;
    const mid = (t0 + t1) / 2;
    const ship = {
      x: pathStart.x + (pathEnd.x - pathStart.x) * mid,
      y: pathStart.y + (pathEnd.y - pathStart.y) * mid,
    };
    const shape = interpolateHazardShape(hazard.prevShape, hazard.shape, mid);
    if (shapeHits(shape, ship.x, ship.y, radius + movementMargin)) return true;
  }
  return false;
}

function beamAndHazardContacts(world: World, dt: number): void {
  const p = world.player;
  const r = world.config.rules.player.hurtRadius;
  for (const beam of world.beams) {
    if (beam.dead) continue;
    const ageDelta = beam.age - beam.prevAge;
    if (ageDelta <= 0) continue;
    const activeStart = Math.max(beam.prevAge, beam.telegraph);
    const activeEnd = Math.min(beam.age, beam.telegraph + beam.active);
    if (activeEnd <= activeStart) continue;
    const intervalStart = (activeStart - beam.prevAge) / ageDelta;
    const intervalEnd = (activeEnd - beam.prevAge) / ageDelta;
    if (!sweptPathToMovingBeamContact(p.prev, p.pos, beam, beam.hitWidth / 2 + r, intervalStart, intervalEnd)) continue;
    const activeDt = dt * (intervalEnd - intervalStart);
    // A beam that costs a life discharges (spec 5.3), so one beam can never
    // outlast the invulnerability and take a second life. Rotating laser arms
    // are arena structure and keep turning.
    // In Endless Mode beams burn per second instead (design 5.2).
    if (resolvePlayerHit(world, 'beam', null, hitDamage(world, 'beam', activeDt), activeDt) === 'lifeLost' && beam.kind !== 'rotLaser') {
      beam.dead = true;
    }
  }
  for (const hazard of world.hazards) {
    if (hazard.dead || hazard.kind === 'blackHole') continue;
    const ageDelta = hazard.age - hazard.prevAge;
    if (ageDelta <= 0) continue;
    const activeStart = Math.max(hazard.prevAge, hazard.telegraph);
    const activeEnd = Math.min(hazard.age, hazard.telegraph + hazard.active);
    if (activeEnd <= activeStart) continue;
    const intervalStart = (activeStart - hazard.prevAge) / ageDelta;
    const intervalEnd = (activeEnd - hazard.prevAge) / ageDelta;
    if (!sweptPathToMovingHazardContact(p.prev, p.pos, hazard, r, intervalStart, intervalEnd)) continue;
    const activeDt = dt * (intervalEnd - intervalStart);
    resolvePlayerHit(world, 'hazard', null, hitDamage(world, 'beam', activeDt), activeDt);
  }
}

function bossContacts(world: World): void {
  const p = world.player;
  const rules = world.config.rules;
  const r = contactRadius(world);
  for (const boss of world.bosses) {
    if (boss.dead || boss.move.fade > 0) continue;
    if (distance(boss.pos, p.pos) > r + boss.def.size * 0.4) continue;
    if (world.options.killerRam === true) {
      ramBoss(world, boss);
    } else if (p.starPower > 0 && world.run.mode === 'endless') {
      // The Star Power aura burns Endless bosses over time (design 4.3).
      continue;
    } else if (p.starPower > 0 && !isTarget(world, boss)) {
      // The unmarked one of a pair takes nothing, so the power is not spent on it.
      knockPlayer(world, boss.pos, rules.powerups.starPower.bossKnockback);
    } else if (p.starPower > 0) {
      damageBoss(world, boss, 'starPower');
      p.starPower = 0;
      world.events.enqueue('powerup:changed', { id: 'starPower', status: 'ready' });
      knockPlayer(world, boss.pos, rules.powerups.starPower.bossKnockback);
    } else if (shieldBlocks(world)) {
      knockPlayer(world, boss.pos, rules.powerups.shield.bossKnockback);
      world.events.enqueue('player:absorbed', { source: 'boss' });
    } else if (isShielded(world)) {
      // Endless: the shield bubble pushes the ship off, and the blow goes through the shield (O-01).
      knockPlayer(world, boss.pos, rules.powerups.shield.bossKnockback);
      resolvePlayerHit(world, 'boss', null, hitDamage(world, 'bossContact', 0));
    } else {
      const outcome = resolvePlayerHit(world, 'boss', null, hitDamage(world, 'bossContact', 0));
      if (outcome === 'lifeLost' || outcome === 'damaged') knockPlayer(world, boss.pos, rules.bossRules.contactKnockback);
    }
  }
  for (const eye of world.eyes) {
    if (eye.dead || distance(eye.pos, p.pos) > r + 18) continue;
    eye.dead = true;
    const boss = world.bosses.find((b) => b.id === eye.boss && !b.dead);
    if (boss !== undefined) damageBoss(world, boss, 'eye');
  }
}

function pickups(world: World): void {
  const p = world.player;
  const kinds = world.config.rules.collectables.kinds;
  // Magnet widens the pickup reach (design Section 8).
  const reach = world.config.rules.player.pickupRadius * (1 + perkBonus(world, 'magnet'));
  let collected = false;
  for (const item of world.collectables) {
    if (item.dead || item.fadeIn > 0) continue;
    if (distance(item.pos, p.pos) <= reach + kinds[item.kind].radius) {
      collect(world, item);
      collected = true;
    }
  }
  if (collected) checkComboReward(world);
}

export const collisionSystem: System = {
  id: 'collision',
  update(world, dt) {
    // A boss drops its Red Rocket during the defeat phase; it stays collectable.
    if (world.flow.phase === 'bossDefeat') pickups(world);
    if (!playing(world)) return;
    enemyContacts(world);
    projectileContacts(world);
    beamAndHazardContacts(world, dt);
    bossContacts(world);
    pickups(world);
  },
};
