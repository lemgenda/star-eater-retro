/** Scripted test bot (fairness invariant F11): collects stars, dodges threats. */
import { distPointSegment, distance, type Vec2 } from '../js/modules/core/vec2.ts';
import { beamEnd, isBeamLive, isHazardLive } from '../js/modules/combat/spawn.ts';
import { shapeHits } from '../js/modules/combat/shape-hits.ts';
import { beamStats } from '../js/modules/weapons/weapon-stats.ts';
import { clamp, wrapAngle } from '../js/modules/core/math.ts';
import type { BeamState, BossState, HazardShape, InputSnapshot, World } from '../js/modules/world/types.ts';

const DIRECTIONS = 16;
const LOOKAHEAD = 0.25;

/** How far a circle of radius `r` at `at` reaches into a hazard shape. */
function depth(shape: HazardShape, at: Vec2, r: number): number {
  switch (shape.type) {
    case 'circle':
      return Math.max(0, shape.r + r - Math.hypot(at.x - shape.x, at.y - shape.y));
    case 'rect':
      return Math.max(0, Math.min(at.x - shape.x, shape.x + shape.w - at.x, at.y - shape.y, shape.y + shape.h - at.y) + r);
    case 'band':
      return Math.max(0, shape.h / 2 + r - Math.abs(at.y - shape.y));
  }
}

function danger(world: World, at: Vec2): number {
  let risk = 0;
  const r = world.config.rules.player.hurtRadius + 14;
  for (const e of world.enemies) {
    if (e.dead) continue;
    const d = distance(at, e.pos) - e.def.size / 2;
    if (d < 90) risk += (90 - d) * (e.attack.phase === 'active' ? 3 : 1);
  }
  for (const p of world.projectiles) {
    const future = { x: p.pos.x + p.vel.x * LOOKAHEAD, y: p.pos.y + p.vel.y * LOOKAHEAD };
    const d = Math.min(distance(at, p.pos), distance(at, future)) - p.radius;
    if (d < 50) risk += (50 - d) * 4;
  }
  for (const b of world.beams) {
    if (b.dead) continue;
    const d = distPointSegment(at, b.origin, beamEnd(b)) - b.hitWidth;
    if (d < 40) risk += (40 - d) * (isBeamLive(b) ? 8 : 3);
  }
  for (const h of world.hazards) {
    if (h.dead || h.kind === 'blackHole') continue;
    if (shapeHits(h.shape, at.x, at.y, r)) risk += (isHazardLive(h) ? 800 : 400) + depth(h.shape, at, r) * 6;
  }
  for (const boss of world.bosses) {
    if (boss.dead) continue;
    const d = distance(at, boss.pos) - boss.def.size / 2;
    if (d < 80) risk += (80 - d) * 4;
    // A teleporting boss lands on one of its anchors: keep off them.
    const move = boss.def.movement;
    if (boss.move.fade > 0 && move.kind === 'teleport') {
      const { width, height } = world.config.rules.arena;
      for (const [ax, ay] of move.anchors) {
        const da = distance(at, { x: ax * width, y: ay * height }) - boss.def.size / 2;
        if (da < 60) risk += (60 - da) * 6;
      }
    }
  }
  const { width, height } = world.config.rules.arena;
  const wall = Math.min(at.x, at.y, width - at.x, height - at.y);
  if (wall < 40) risk += (40 - wall) * 2;
  return risk;
}

/** A live boss that can cast the Cosmic Ray: the bot keeps close to it. */
export function rayCaster(world: World): BossState | undefined {
  return world.bosses.find((b) => !b.dead && b.def.phases.some((ph) => ph.attacks.some((a) => a.attack === 'cosmicRay')));
}

/** Seconds before the boss can start its next attack. */
export function idleTime(boss: BossState): number {
  const running = boss.running === null ? 0 : Math.max(0, boss.running.duration - boss.running.timer);
  return running + Math.max(0, boss.cooldown);
}

/** A pickup the bot can reach and still be back in the ray ring in time. */
function withinRing(world: World, caster: BossState, at: Vec2): boolean {
  const speed = world.config.rules.player.maxSpeed * 0.8;
  const out = distance(world.player.pos, at) + Math.max(0, distance(at, caster.pos) - RAY_RING);
  return distance(at, caster.pos) <= RAY_RING || out / speed < idleTime(caster);
}

function goal(world: World): Vec2 | null {
  let best: Vec2 | null = null;
  let bestD = Infinity;
  const caster = rayCaster(world);
  for (const c of world.collectables) {
    if (c.dead || c.fadeIn > 0) continue;
    if (caster !== undefined && !withinRing(world, caster, c.pos)) continue;
    const d = distance(c.pos, world.player.pos);
    if (d < bestD) {
      bestD = d;
      best = c.pos;
    }
  }
  if (best === null && caster !== undefined) {
    const p = world.player.pos;
    const d = Math.max(1, distance(p, caster.pos));
    return { x: caster.pos.x + ((p.x - caster.pos.x) / d) * RAY_HOME, y: caster.pos.y + ((p.y - caster.pos.y) / d) * RAY_HOME };
  }
  return best;
}

/** An enemy within StarBlaster range and close to the ship's nose. */
function enemyAhead(world: World): boolean {
  const p = world.player;
  if (!world.run.arsenal.blaster) return false;
  const range = world.config.arsenal.starBlaster.stats.range.start;
  return world.enemies.some((e) => {
    if (e.dead || e.spawning > 0 || distance(e.pos, p.pos) > range) return false;
    const off = Math.atan2(e.pos.y - p.pos.y, e.pos.x - p.pos.x) - p.facing;
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.35;
  });
}

/** A live enemy or boss in the Nose Beam's forward firing lane. */
function beamTargetAhead(world: World): boolean {
  const arsenal = world.run.arsenal;
  const beam = arsenal.beam;
  if (!arsenal.alienLaser || arsenal.energyCapacity <= 0 || arsenal.energy <= 0) return false;
  if (beam.status !== 'ready' && beam.status !== 'firing') return false;
  const p = world.player;
  const range = beamStats(world).range;
  const inLane = (at: Vec2, radius: number): boolean => {
    const dx = at.x - p.pos.x;
    const dy = at.y - p.pos.y;
    const d = Math.hypot(dx, dy);
    if (d > range + radius || d < 1) return false;
    const offset = wrapAngle(Math.atan2(dy, dx) - p.facing);
    return Math.abs(offset) <= 0.28 && d * Math.abs(Math.sin(offset)) <= 48 + radius * 0.4;
  };
  return world.enemies.some((e) => !e.dead && e.spawning <= 0 && inLane(e.pos, e.def.size / 2)) ||
    world.bosses.some((b) => !b.dead && b.move.fade <= 0 && inLane(b.pos, b.def.size / 2));
}

/**
 * The Cosmic Ray turns toward the ship at a fixed rate for its whole life, so
 * fleeing in a straight line loses; circling the boss close in wins (F3).
 * Hold a lead of RAY_LEAD radians ahead of the ray, on the side chosen when
 * it appears, spending what speed is left on closing to RAY_ORBIT.
 */
const RAY_ORBIT = 170;
const RAY_WEIGHT = 300;
const RAY_LEAD = 0.4;
/** Within this distance of a ray-casting boss the ray can be outrun (F3). */
export const RAY_RING = 300;
const RAY_HOME = 240;
const raySide = new WeakMap<BeamState, number>();

function rayEscape(world: World): { x: number; y: number } | null {
  const beam = world.beams.find((b) => !b.dead && b.kind === 'cosmicRay');
  if (beam === undefined) return null;
  const p = world.player;
  const dx = p.pos.x - beam.origin.x;
  const dy = p.pos.y - beam.origin.y;
  const r = Math.max(1, Math.hypot(dx, dy));
  const offset = wrapAngle(Math.atan2(dy, dx) - beam.angle);
  let side = raySide.get(beam);
  if (side === undefined) {
    side = offset >= 0 ? 1 : -1;
    raySide.set(beam, side);
  }
  const max = world.config.rules.player.maxSpeed;
  const lead = offset * side;
  // Sideways speed first (it opens the gap), then what is left closes in.
  const tangential = clamp((beam.trackRate + 3 * (RAY_LEAD - lead)) * r, -max, max);
  const room = Math.sqrt(Math.max(0, max * max - tangential * tangential));
  const radial = clamp((RAY_ORBIT - r) * 4, -room, room);
  const want = {
    x: (dx / r) * radial + (-dy / r) * side * tangential,
    y: (dy / r) * radial + (dx / r) * side * tangential,
  };
  const steer = { x: want.x - p.vel.x * 0.6, y: want.y - p.vel.y * 0.6 };
  const len = Math.hypot(steer.x, steer.y);
  return len < 1e-6 ? { x: 0, y: 0 } : { x: steer.x / len, y: steer.y / len };
}

/** What the pilot weighs in one moment; the lowest score is the move it makes. */
interface Choice {
  readonly escape: Vec2 | null;
  /** Score of standing still. */
  readonly stand: number;
  /** Score of a direction of length 1. */
  readonly score: (dir: Vec2) => number;
}

function choice(world: World, collects: boolean): Choice {
  const p = world.player;
  const escape = rayEscape(world);
  const target = escape === null && collects ? goal(world) : null;
  const pull = (at: Vec2, dir: Vec2): number => {
    if (escape !== null) return (1 - (dir.x * escape.x + dir.y * escape.y)) * RAY_WEIGHT;
    return target === null ? 0 : distance(at, target) * 0.5;
  };
  const step = world.config.rules.player.maxSpeed * LOOKAHEAD;
  return {
    escape,
    stand: danger(world, p.pos) * 1.2 + pull(p.pos, { x: 0, y: 0 }),
    score: (dir) => {
      const at = { x: p.pos.x + dir.x * step, y: p.pos.y + dir.y * step };
      return danger(world, at) + pull(at, dir);
    },
  };
}

/** How bad the pilot finds each move: one score for each direction, standing still for a zero vector. */
export function moveScores(world: World, moves: readonly (readonly [number, number])[]): number[] {
  const { stand, score } = choice(world, true);
  return moves.map(([x, y]) => {
    const length = Math.hypot(x, y);
    return length === 0 ? stand : score({ x: x / length, y: y / length });
  });
}

/** With `collects` off it leaves the collectables to others. */
export function botInput(world: World, collects = true): InputSnapshot {
  const { escape, stand, score } = choice(world, collects);
  let best = { x: 0, y: 0 };
  let bestScore = stand;
  for (let i = 0; i < DIRECTIONS; i++) {
    const a = (i / DIRECTIONS) * Math.PI * 2;
    const dir = { x: Math.cos(a), y: Math.sin(a) };
    const found = score(dir);
    if (found < bestScore) {
      bestScore = found;
      best = dir;
    }
  }
  if (escape !== null && bestScore >= RAY_WEIGHT * 0.25) {
    const at = world.player.pos;
    const step = world.config.rules.player.maxSpeed * LOOKAHEAD;
    const exact = { x: at.x + escape.x * step, y: at.y + escape.y * step };
    if (danger(world, exact) <= bestScore) best = escape;
  }
  const threatened = danger(world, world.player.pos) > 200;
  return { moveX: best.x, moveY: best.y, shieldPressed: threatened, ionPressed: threatened, fireHeld: enemyAhead(world), beamHeld: beamTargetAhead(world) };
}
