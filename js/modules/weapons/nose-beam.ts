/**
 * The Nose Beam laser (design Section 4.2), Endless Mode only. Held to fire:
 * a sweep lasts while the beam is held, up to its duration and while energy
 * lasts, then the beam cools down. When a sweep ends an overheat roll may
 * lock it for `overheatLock` cooldowns. Every energy unit drawn counts
 * toward the beam's mastery; the reactor recharges the cell between
 * sweeps. A sweep grows from the nose at its reach speed up to its range
 * (spec 20.6). The Alien Laser unlocks the beam once per run. With the
 * Dual Laser badge (damage rank 8) two wing beams at the best stats fire
 * alongside, each drawing its own energy.
 */
import { add, distPointSegment, fromAngle, scale } from '../core/vec2.ts';
import { damageBossBy, damageEnemy } from '../combat/damage.ts';
import { recordUse } from '../mastery/mastery-tracker.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { NoseBeamState, NoseBeamStatus, System, World } from '../world/types.ts';
import { drawEnergy, runReactor } from './energy-cell.ts';
import { beamStats, wingBeamStats, type BeamStats } from './weapon-stats.ts';

/** One beam this tick: where it starts and ends, how wide and how hard it burns. */
export interface BeamSegment {
  readonly from: Vec2;
  readonly to: Vec2;
  readonly width: number;
  readonly damagePerSecond: number;
  readonly energyUse: number;
}

const playing = (world: World): boolean => world.flow.phase === 'active' || world.flow.phase === 'bossFight';

/** Whether this run can fire the beam at all: Endless Mode, the Alien Laser collected and an energy cell. */
export const hasNoseBeam = (world: World): boolean =>
  world.run.mode === 'endless' && world.run.components.alienLaser > 0 && world.run.arsenal.energyCapacity > 0;

export function resetBeam(beam: NoseBeamState): void {
  beam.status = 'ready';
  beam.timer = 0;
  beam.dual = false;
}

/** The beam's length this sweep: grown at its reach speed for the seconds fired, up to its range. */
const reachOf = (world: World, stats: BeamStats): number => Math.min(stats.range, stats.reachSpeed * world.run.arsenal.beam.timer);

function segment(world: World, stats: BeamStats, offset: number): BeamSegment {
  const p = world.player;
  const dir = fromAngle(p.facing);
  const side = fromAngle(p.facing + Math.PI / 2, offset);
  const from = add(add(p.pos, scale(dir, world.config.rules.player.size / 2)), side);
  return {
    from,
    to: add(from, scale(dir, reachOf(world, stats))),
    width: stats.width,
    damagePerSecond: stats.damagePerSecond,
    energyUse: stats.energyUse,
  };
}

/** The beams a firing ship projects this tick: the Nose Beam, plus wing beams with the Dual Laser. */
export function beamSegments(world: World): BeamSegment[] {
  const beam = world.run.arsenal.beam;
  if (beam.status !== 'firing') return [];
  const nose = segment(world, beamStats(world), 0);
  if (!beam.dual) return [nose];
  const wing = wingBeamStats(world);
  const span = world.config.rules.player.size / 2;
  return [nose, segment(world, wing, -span), segment(world, wing, span)];
}

function setStatus(world: World, status: NoseBeamStatus, timer: number, overheated = false): void {
  const beam = world.run.arsenal.beam;
  beam.status = status;
  beam.timer = timer;
  world.events.enqueue('beam:changed', { status, overheated });
}

function startSweep(world: World): void {
  const dual = world.run.mastery.badges.has(world.config.arsenal.noseBeam.dualLaser.badge);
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
  world.run.arsenal.beam.dual = false;
  setStatus(world, overheated ? 'locked' : 'cooldown', stats.cooldown * lock, overheated);
}

/** Burn everything a beam touches for `dt` seconds, scaled by the energy it got. */
function burn(world: World, s: BeamSegment, dt: number, share: number): void {
  const amount = s.damagePerSecond * dt * share;
  for (const enemy of world.enemies) {
    if (enemy.dead || enemy.spawning > 0) continue;
    if (distPointSegment(enemy.pos, s.from, s.to) <= s.width / 2 + enemy.def.size * 0.4) {
      damageEnemy(world, enemy, amount, 'noseBeam');
    }
  }
  for (const boss of world.bosses) {
    if (boss.dead || boss.move.fade > 0) continue;
    if (distPointSegment(boss.pos, s.from, s.to) <= s.width / 2 + boss.def.size * 0.4) damageBossBy(world, boss, amount);
  }
}

function fireTick(world: World, dt: number): void {
  const beam = world.run.arsenal.beam;
  const segments = beamSegments(world);
  const wanted = segments.reduce((sum, s) => sum + s.energyUse * dt, 0);
  const drawn = drawEnergy(world, wanted);
  if (drawn > 0) recordUse(world, 'beamEnergy', drawn);
  const share = wanted > 0 ? drawn / wanted : 0;
  for (const s of segments) burn(world, s, dt, share);
  beam.timer += dt;
}

export const noseBeamSystem: System = {
  id: 'noseBeam',
  update(world, dt) {
    if (!hasNoseBeam(world)) return;
    const a = world.run.arsenal;
    const beam = a.beam;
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
