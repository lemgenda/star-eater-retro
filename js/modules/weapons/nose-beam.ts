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
import { nearestBandEntry, nearestCircleEntry, nearestRectEntry } from '../../../shared/beam-geometry.ts';
import { add, distPointSegment, fromAngle, scale } from '../core/vec2.ts';
import { damageBossBy, damageEnemy } from '../combat/damage.ts';
import { hitProjectile } from '../combat/projectile-hit.ts';
import { isHazardLive } from '../combat/spawn.ts';
import { hasMilestone, recordUse } from '../mastery/mastery-tracker.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { HazardShape, NoseBeamSegmentState, NoseBeamState, NoseBeamStatus, System, World } from '../world/types.ts';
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
  beam.previousSegments = [];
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
  // The emitter is bolted to the ship: only the beam turns away from the nose in the rear sweep.
  const from = shipMountToArena(p.pos, p.facing, world.config.rules.player.size, mount);
  return {
    from,
    to: add(from, scale(dir, reach)),
    width: stats.width,
    damagePerSecond: stats.damagePerSecond,
    energyUse: stats.energyUse,
  };
}

function hazardEntry(s: BeamSegment, shape: HazardShape): number | null {
  const pad = s.width / 2;
  switch (shape.type) {
    case 'circle':
      return nearestCircleEntry(s.from, s.to, { x: shape.x, y: shape.y, radius: shape.r + pad });
    case 'rect':
      return nearestRectEntry(s.from, s.to, {
        x: shape.x - pad,
        y: shape.y - pad,
        width: shape.w + pad * 2,
        height: shape.h + pad * 2,
      });
    case 'band':
      return nearestBandEntry(s.from, s.to, {
        y: shape.y,
        height: shape.h,
        gapX: shape.gapX,
        gapWidth: shape.gapW,
      }, pad);
  }
}

function nearestTargetEntry(world: World, s: BeamSegment): { distance: number; enemy?: World['enemies'][number]; boss?: World['bosses'][number] } | null {
  let nearest: { distance: number; enemy?: World['enemies'][number]; boss?: World['bosses'][number] } | null = null;
  for (const enemy of world.enemies) {
    if (enemy.dead || enemy.spawning > 0) continue;
    const distance = nearestCircleEntry(s.from, s.to, { ...enemy.pos, radius: enemy.def.size * 0.4 + s.width / 2 });
    if (distance !== null && (nearest === null || distance < nearest.distance)) nearest = { distance, enemy };
  }
  for (const boss of world.bosses) {
    if (boss.dead || boss.move.fade > 0) continue;
    const distance = nearestCircleEntry(s.from, s.to, { ...boss.pos, radius: boss.def.size * 0.4 + s.width / 2 });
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

function lerpPoint(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** Test a projectile's whole tick against the beam as it extends and moves. */
function sweptProjectileHitsBeam(
  projectile: World['projectiles'][number],
  previous: NoseBeamSegmentState | undefined,
  current: BeamSegment,
  activeFraction = 1,
): boolean {
  const radius = current.width / 2 + projectile.radius;
  if (previous === undefined) {
    // A newly activated beam begins after projectile motion in this tick.
    return distPointSegment(projectile.pos, current.from, current.to) <= radius;
  }
  const fraction = Math.max(0, Math.min(1, activeFraction));
  const movement = Math.max(
    Math.hypot(projectile.pos.x - projectile.prev.x, projectile.pos.y - projectile.prev.y) * fraction,
    Math.hypot(current.from.x - previous.from.x, current.from.y - previous.from.y),
    Math.hypot(current.to.x - previous.to.x, current.to.y - previous.to.y),
  );
  const steps = Math.max(1, Math.min(512, Math.ceil(movement / Math.max(1, radius * 0.5))));
  for (let step = 0; step <= steps; step++) {
    // Projectile motion spans the full tick, while the beam may be active only
    // for the funded fraction of it. Map that interval onto the beam snapshots.
    const tickFraction = fraction * step / steps;
    const beamFraction = fraction > 0 ? tickFraction / fraction : 0;
    const point = lerpPoint(projectile.prev, projectile.pos, tickFraction);
    const from = lerpPoint(previous.from, current.from, beamFraction);
    const to = lerpPoint(previous.to, current.to, beamFraction);
    if (distPointSegment(point, from, to) <= radius) return true;
  }
  return false;
}

/**
 * Burn only the first target; projectiles are destroyed but never occlude the
 * beam. Answers whether a target took damage.
 */
function burn(
  world: World,
  s: BeamSegment,
  previous: NoseBeamSegmentState | undefined,
  activeDt: number,
  reachStart: number,
  reachSpeed: number,
  activeFraction: number,
): boolean {
  for (const projectile of world.projectiles) {
    if (!projectile.dead && sweptProjectileHitsBeam(projectile, previous, s, activeFraction)) hitProjectile(world, projectile);
  }
  const target = nearestTargetEntry(world, s);
  if (target === null || activeDt <= 0) return false;
  // The target only takes DPS after the expanding beam front reaches its entry
  // point. If energy runs out mid-tick, activeDt ends the exposure at depletion.
  const timeToReach = target.distance <= reachStart || reachSpeed <= 0
    ? 0
    : (target.distance - reachStart) / reachSpeed;
  const exposure = Math.max(0, activeDt - timeToReach);
  const amount = s.damagePerSecond * exposure;
  if (amount <= 0) return false;
  if (target.enemy !== undefined) damageEnemy(world, target.enemy, amount, 'noseBeam');
  else if (target.boss !== undefined) damageBossBy(world, target.boss, amount);
  return true;
}

function fireTick(world: World, dt: number): void {
  const beam = world.run.arsenal.beam;
  const previousTimer = beam.timer;
  const stats = beam.dual ? wingBeamStats(world) : beamStats(world);
  // A tick may cross the configured sweep duration. Only its remaining active
  // interval can draw energy, extend the beam, clear projectiles, or deal DPS.
  const activeWindowDt = Math.min(dt, Math.max(0, stats.duration - previousTimer));
  beam.timer = previousTimer + activeWindowDt;
  const provisionalSegments = beamSegments(world);
  const wanted = provisionalSegments.reduce((sum, s) => sum + s.energyUse * activeWindowDt, 0);
  const drawn = drawEnergy(world, wanted);
  const share = wanted > 0 ? drawn / wanted : 0;
  const activeDt = activeWindowDt * share;
  if (activeDt < activeWindowDt) beam.timer = previousTimer + activeDt;
  // Rebuild after clamping the timer so an underfunded or duration-limited
  // tick cannot extend the beam beyond the interval it actually supports.
  const segments = activeDt < dt ? beamSegments(world) : provisionalSegments;
  if (drawn > 0) recordUse(world, 'beamEnergy', drawn);
  const reachStart = Math.min(stats.range, stats.reachSpeed * previousTimer);
  // Projectiles move for the full simulation tick, so retain the active
  // interval as a fraction of that full tick when sweeping their paths.
  const activeFraction = dt > 0 ? activeDt / dt : 0;
  let onTarget = false;
  for (const [index, s] of segments.entries()) {
    if (burn(world, s, beam.previousSegments[index], activeDt, reachStart, stats.reachSpeed, activeFraction)) onTarget = true;
  }
  const log = world.run.pilot.log;
  log.beamTime += activeDt;
  if (onTarget) log.beamOnTarget += activeDt;
  beam.previousSegments = segments.map((s) => ({ from: { ...s.from }, to: { ...s.to }, width: s.width }));
}

export const noseBeamSystem: System = {
  id: 'noseBeam',
  update(world, dt) {
    const a = world.run.arsenal;
    const beam = a.beam;
    if (beam.status !== 'firing') beam.previousSegments = [];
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
    const duration = beam.dual ? wingBeamStats(world).duration : beamStats(world).duration;
    if (!world.input.beamHeld || !playing(world) || a.energy <= 0 || beam.timer >= duration) {
      endSweep(world);
      return;
    }
    fireTick(world, dt);
    if (beam.timer >= duration) endSweep(world);
  },
};
