/**
 * The Nose Beam laser (design Section 4.2), Endless Mode only. Held to fire:
 * a sweep lasts while the beam is held, up to its duration and while energy
 * lasts, then the beam cools down. When a sweep ends an overheat roll may
 * lock it for `overheatLock` cooldowns. Every energy unit drawn counts
 * toward the beam's mastery; the reactor recharges the cell between
 * sweeps. A sweep grows from the nose at its reach speed up to its range
 * (spec 20.6). The Alien Laser unlocks the beam once per run. With the
 * Dual Laser badge (damage rank 8) two wing-tip beams at the best stats
 * fire alongside, each drawing its own energy. From the rear-sweep rank
 * (damage rank 10) the wing beams swing outward and back as a sweep
 * powers down, burning at a falling share and drawing no energy, while
 * the cooldown runs (owner decision, Stage 7).
 */
import { add, distPointSegment, fromAngle } from '../core/vec2.ts';
import { masteryRank } from '../mastery/mastery-curve.ts';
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
  beam.fade = 0;
  beam.fired = 0;
}

/** The beam's length: grown at its reach speed for the seconds fired, up to its range. */
const reachOf = (stats: BeamStats, seconds: number): number => Math.min(stats.range, stats.reachSpeed * seconds);

/** Where a beam leaves the ship, in ship sizes forward and to the right, and how it is turned from the nose. */
interface Emitter {
  readonly forward: number;
  readonly side: number;
  readonly turn: number;
}

function segment(world: World, stats: BeamStats, at: Emitter, seconds: number, power: number): BeamSegment {
  const p = world.player;
  const size = world.config.rules.player.size;
  const from = add(add(p.pos, fromAngle(p.facing, at.forward * size)), fromAngle(p.facing + Math.PI / 2, at.side * size));
  return {
    from,
    to: add(from, fromAngle(p.facing + at.turn, reachOf(stats, seconds))),
    width: stats.width,
    damagePerSecond: stats.damagePerSecond * power,
    energyUse: stats.energyUse,
  };
}

/** The rear sweep's progress, 0 as a sweep powers down to 1 when it is over. */
const sweepProgress = (world: World): number => 1 - world.run.arsenal.beam.fade / world.config.arsenal.noseBeam.rearSweep.time;

/** The beams the ship projects this tick: the Nose Beam and Dual Laser beams while firing, the wing beams during a rear sweep. */
export function beamSegments(world: World): BeamSegment[] {
  const beam = world.run.arsenal.beam;
  const tip = world.config.arsenal.noseBeam.dualLaser.tip;
  const nose: Emitter = { forward: 0.5, side: 0, turn: 0 };
  if (beam.status === 'firing') {
    const noseBeam = segment(world, beamStats(world), nose, beam.timer, 1);
    if (!beam.dual) return [noseBeam];
    const wing = wingBeamStats(world);
    return [
      noseBeam,
      segment(world, wing, { forward: tip.forward, side: -tip.side, turn: 0 }, beam.timer, 1),
      segment(world, wing, { forward: tip.forward, side: tip.side, turn: 0 }, beam.timer, 1),
    ];
  }
  if (beam.fade <= 0 || !beam.dual) return [];
  const u = sweepProgress(world);
  const turn = (u * world.config.arsenal.noseBeam.rearSweep.angle * Math.PI) / 180;
  const wing = wingBeamStats(world);
  return [
    segment(world, wing, { forward: tip.forward, side: -tip.side, turn: -turn }, beam.fired, 1 - u),
    segment(world, wing, { forward: tip.forward, side: tip.side, turn }, beam.fired, 1 - u),
  ];
}

/** Whether the beam has reached the rear-sweep rank of its damage track. */
function sweepsRearward(world: World): boolean {
  const n = world.config.arsenal.noseBeam;
  return masteryRank(n.stats[n.rearSweep.track], world.run.mastery.counters.beamEnergy) >= n.rearSweep.rank;
}

function setStatus(world: World, status: NoseBeamStatus, timer: number, overheated = false): void {
  const beam = world.run.arsenal.beam;
  beam.status = status;
  beam.timer = timer;
  world.events.enqueue('beam:changed', { status, overheated });
}

function startSweep(world: World): void {
  const beam = world.run.arsenal.beam;
  beam.dual = world.run.mastery.badges.has(world.config.arsenal.noseBeam.dualLaser.badge);
  beam.fade = 0;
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
  beam.fired = beam.timer;
  beam.fade = beam.dual && sweepsRearward(world) ? world.config.arsenal.noseBeam.rearSweep.time : 0;
  if (beam.fade === 0) beam.dual = false;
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

/** Burn along the rear sweep while the cooldown runs; the wing beams power down as they turn. */
function sweepTick(world: World, dt: number): void {
  const beam = world.run.arsenal.beam;
  if (playing(world)) for (const s of beamSegments(world)) burn(world, s, dt, 1);
  beam.fade = Math.max(0, beam.fade - dt);
  if (beam.fade === 0) beam.dual = false;
}

export const noseBeamSystem: System = {
  id: 'noseBeam',
  update(world, dt) {
    if (!hasNoseBeam(world)) return;
    const a = world.run.arsenal;
    const beam = a.beam;
    // The reactor charges between sweeps, so an empty cell ends a sweep.
    if (playing(world) && beam.status !== 'firing') runReactor(world, dt);
    if (beam.fade > 0) sweepTick(world, dt);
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
