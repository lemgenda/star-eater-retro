/**
 * The Nose Beam laser (design Section 4.2, spec 20.5), Endless Mode only,
 * once the Alien Laser has been picked up. Held to fire: a sweep lasts
 * while the beam is held, up to its duration and while energy lasts, then
 * the beam cools down; its reach grows at `reachSpeed` from the nose. When
 * a sweep ends an overheat roll may lock it for `overheatLock` cooldowns.
 * Every energy unit drawn counts toward the beam's mastery; the reactor
 * recharges the cell between sweeps. From beam damage rank 8, the nose
 * emitter is replaced by two wing-tip beams, each drawing its own energy.
 */
import { shipAppearanceConfig } from '../../../shared/ship-appearance.ts';
import { shipMountToArena, type ShipMount } from '../../../shared/ship-mount-geometry.ts';
import { add, distPointSegment, fromAngle, scale } from '../core/vec2.ts';
import { damageBossBy, damageEnemy } from '../combat/damage.ts';
import { isHazardLive } from '../combat/spawn.ts';
import { hasMilestone, recordUse } from '../mastery/mastery-tracker.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { HazardShape, NoseBeamState, NoseBeamStatus, System, World } from '../world/types.ts';
import { drawEnergy, runReactor } from './energy-cell.ts';
import { beamStats, wingBeamStats, type BeamStats } from './weapon-stats.ts';

/** One beam this tick: where it starts and ends, how wide and how hard it burns. */
export interface BeamSegment {
  readonly from: Vec2;
  readonly to: Vec2;
  readonly width: number;
  readonly damagePerSecond: number;
  readonly energyUse: number;
  /** Render-only opacity for the post-fire power-down sweep. */
  readonly opacity?: number;
}

const playing = (world: World): boolean => world.flow.phase === 'active' || world.flow.phase === 'bossFight';

/** Whether this run can fire the beam at all: Endless Mode, the Alien Laser and an energy cell. */
export const hasNoseBeam = (world: World): boolean =>
  world.run.mode === 'endless' && world.run.arsenal.alienLaser && world.run.arsenal.energyCapacity > 0;

export function resetBeam(beam: NoseBeamState): void {
  beam.status = 'ready';
  beam.timer = 0;
  beam.dual = false;
  beam.powerDown = 0;
}

function segment(
  world: World,
  stats: BeamStats,
  mount: ShipMount,
  angle = world.player.facing,
  reach = Math.min(stats.range, stats.reachSpeed * world.run.arsenal.beam.timer),
): BeamSegment {
  const p = world.player;
  const dir = fromAngle(angle);
  const from = shipMountToArena(p.pos, angle, world.config.rules.player.size, mount);
  return {
    from,
    to: add(from, scale(dir, reach)),
    width: stats.width,
    damagePerSecond: stats.damagePerSecond,
    energyUse: stats.energyUse,
  };
}

function rayCircleEntry(s: BeamSegment, center: Vec2, radius: number): number | null {
  const dx = s.to.x - s.from.x;
  const dy = s.to.y - s.from.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return null;
  const ux = dx / length;
  const uy = dy / length;
  const ox = center.x - s.from.x;
  const oy = center.y - s.from.y;
  const along = ox * ux + oy * uy;
  const perpendicularSquared = ox * ox + oy * oy - along * along;
  const radiusSquared = radius * radius;
  if (perpendicularSquared > radiusSquared) return null;
  const entry = Math.max(0, along - Math.sqrt(Math.max(0, radiusSquared - perpendicularSquared)));
  // A segment may already be clipped to this target's entry point for rendering.
  // Allow a tiny floating-point tolerance so burn() can still resolve that same hit.
  return entry <= length + 1e-6 ? Math.min(entry, length) : null;
}

function rayRectEntry(s: BeamSegment, x: number, y: number, w: number, h: number): number | null {
  const dx = s.to.x - s.from.x;
  const dy = s.to.y - s.from.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return null;
  let low = 0;
  let high = 1;
  const axis = (origin: number, delta: number, min: number, max: number): boolean => {
    if (Math.abs(delta) < 1e-9) return origin >= min && origin <= max;
    const a = (min - origin) / delta;
    const b = (max - origin) / delta;
    low = Math.max(low, Math.min(a, b));
    high = Math.min(high, Math.max(a, b));
    return low <= high;
  };
  return axis(s.from.x, dx, x, x + w) && axis(s.from.y, dy, y, y + h) && high >= 0 && low <= 1
    ? Math.max(0, low) * length
    : null;
}

function hazardEntry(s: BeamSegment, shape: HazardShape): number | null {
  const pad = s.width / 2;
  switch (shape.type) {
    case 'circle':
      return rayCircleEntry(s, { x: shape.x, y: shape.y }, shape.r + pad);
    case 'rect':
      return rayRectEntry(s, shape.x - pad, shape.y - pad, shape.w + pad * 2, shape.h + pad * 2);
    case 'band': {
      const arenaWidth = Infinity;
      const left = shape.gapX > 0
        ? rayRectEntry(s, -pad, shape.y - shape.h / 2 - pad, shape.gapX + pad, shape.h + pad * 2)
        : null;
      const right = rayRectEntry(s, shape.gapX + shape.gapW - pad, shape.y - shape.h / 2 - pad, arenaWidth, shape.h + pad * 2);
      if (left === null) return right;
      if (right === null) return left;
      return Math.min(left, right);
    }
  }
}

function nearestTargetEntry(world: World, s: BeamSegment): { distance: number; enemy?: World['enemies'][number]; boss?: World['bosses'][number] } | null {
  let nearest: { distance: number; enemy?: World['enemies'][number]; boss?: World['bosses'][number] } | null = null;
  for (const enemy of world.enemies) {
    if (enemy.dead || enemy.spawning > 0) continue;
    const distance = rayCircleEntry(s, enemy.pos, enemy.def.size * 0.4 + s.width / 2);
    if (distance !== null && (nearest === null || distance < nearest.distance)) nearest = { distance, enemy };
  }
  for (const boss of world.bosses) {
    if (boss.dead || boss.move.fade > 0) continue;
    const distance = rayCircleEntry(s, boss.pos, boss.def.size * 0.4 + s.width / 2);
    if (distance !== null && (nearest === null || distance < nearest.distance)) nearest = { distance, boss };
  }
  return nearest;
}

function clippedSegment(world: World, s: BeamSegment): BeamSegment {
  let nearest = Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y);
  for (const hazard of world.hazards) {
    if (hazard.dead || !isHazardLive(hazard)) continue;
    const distance = hazardEntry(s, hazard.shape);
    if (distance !== null) nearest = Math.min(nearest, distance);
  }
  const target = nearestTargetEntry(world, s);
  if (target !== null) nearest = Math.min(nearest, target.distance);
  const length = Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y);
  if (length === 0 || nearest >= length) return s;
  const ratio = nearest / length;
  return { ...s, to: {
    x: s.from.x + (s.to.x - s.from.x) * ratio,
    y: s.from.y + (s.to.y - s.from.y) * ratio,
  } };
}

/**
 * Live beams and the rank-10 visual power-down. The latter is cosmetic only:
 * two wing beams sweep in opposite directions, symmetrically toward the rear.
 */
export function beamSegments(world: World, reducedMotion = false): BeamSegment[] {
  const beam = world.run.arsenal.beam;
  const mounts = shipAppearanceConfig.mounts.retro.modules;
  if (beam.powerDown > 0 && beam.dual) {
    const sweep = world.config.arsenal.noseBeam.rearSweep;
    const progress = Math.max(0, Math.min(1, 1 - beam.powerDown / sweep.seconds));
    const angle = reducedMotion ? 0 : progress * sweep.degrees * Math.PI / 180;
    const opacity = 1 - progress;
    const stats = wingBeamStats(world);
    return mounts.wingTipLasers.map((mount, index) => {
      const direction = index === 0 ? -1 : 1;
      const facing = world.player.facing + direction * angle;
      return clippedSegment(world, { ...segment(world, stats, mount, facing, stats.range), opacity });
    });
  }
  if (beam.status !== 'firing') return [];
  // Gameplay uses the shared physical mount anchors. The style tables currently
  // share these positions; style-specific artwork may still render them differently.
  const raw = beam.dual
    ? mounts.wingTipLasers.map((mount) => segment(world, wingBeamStats(world), mount))
    : [segment(world, beamStats(world), mounts.noseEmitter[0] ?? { x: 0.4, y: 0 })];
  return raw.map((s) => clippedSegment(world, s));
}

function setStatus(world: World, status: NoseBeamStatus, timer: number, overheated = false): void {
  const beam = world.run.arsenal.beam;
  beam.status = status;
  beam.timer = timer;
  world.events.enqueue('beam:changed', { status, overheated });
}

function startSweep(world: World): void {
  const dual = hasMilestone(world, 'beamEnergy', 'dualLaser');
  world.run.arsenal.beam.dual = dual;
  setStatus(world, 'firing', 0);
  const s = beamSegments(world)[0];
  if (s !== undefined) world.events.enqueue('weapon:fired', { weapon: 'noseBeam', pos: { ...s.from }, angle: world.player.facing });
}

/** End a sweep: cool down, or lock after an overheat roll. */
function endSweep(world: World): void {
  const stats = beamStats(world);
  const overheated = world.rng.chance(stats.overheatChance);
  const lock = overheated ? world.config.arsenal.noseBeam.overheatLock : 1;
  const beam = world.run.arsenal.beam;
  const rearSweep = beam.dual && hasMilestone(world, 'beamEnergy', 'rearSweep');
  beam.powerDown = rearSweep ? world.config.arsenal.noseBeam.rearSweep.seconds : 0;
  if (!rearSweep) beam.dual = false;
  setStatus(world, overheated ? 'locked' : 'cooldown', stats.cooldown * lock, overheated);
}

/** Burn only the first target; projectiles are destroyed but never occlude the beam. */
function burn(world: World, s: BeamSegment, dt: number, share: number): void {
  for (const projectile of world.projectiles) {
    if (!projectile.dead && distPointSegment(projectile.pos, s.from, s.to) <= s.width / 2 + projectile.radius) {
      projectile.dead = true;
    }
  }
  const target = nearestTargetEntry(world, s);
  if (target === null) return;
  const amount = s.damagePerSecond * dt * share;
  if (target.enemy !== undefined) damageEnemy(world, target.enemy, amount, 'noseBeam');
  else if (target.boss !== undefined) damageBossBy(world, target.boss, amount);
}

function fireTick(world: World, dt: number): void {
  const beam = world.run.arsenal.beam;
  beam.timer += dt;
  const segments = beamSegments(world);
  const wanted = segments.reduce((sum, s) => sum + s.energyUse * dt, 0);
  const drawn = drawEnergy(world, wanted);
  if (drawn > 0) recordUse(world, 'beamEnergy', drawn);
  const share = wanted > 0 ? drawn / wanted : 0;
  for (const s of segments) burn(world, s, dt, share);
}

export const noseBeamSystem: System = {
  id: 'noseBeam',
  update(world, dt) {
    const a = world.run.arsenal;
    const beam = a.beam;
    if (beam.powerDown > 0) {
      beam.powerDown = Math.max(0, beam.powerDown - dt);
      if (beam.powerDown === 0) beam.dual = false;
    }
    if (!hasNoseBeam(world)) return;
    // The reactor charges between sweeps, so an empty cell ends a sweep.
    if (playing(world) && beam.status !== 'firing') runReactor(world, dt);
    if (beam.status === 'cooldown' || beam.status === 'locked') {
      beam.timer -= dt;
      if (beam.timer <= 0) setStatus(world, 'ready', 0);
      return;
    }
    if (beam.status === 'ready') {
      if (world.input.beamHeld && playing(world) && a.energy > 0) startSweep(world);
      else return;
    }
    if (!world.input.beamHeld || !playing(world) || a.energy <= 0 || beam.timer >= beamStats(world).duration) {
      endSweep(world);
      return;
    }
    fireTick(world, dt);
  },
};
