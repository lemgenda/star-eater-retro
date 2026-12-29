/** Where a wingman can fly without being hit. */
import { distPointSegment, distance, type Vec2 } from '../core/vec2.ts';
import { shapeHits } from '../combat/shape-hits.ts';
import { beamEnd } from '../combat/spawn.ts';
import { clampToArena } from '../world/arena.ts';
import type { World } from '../world/types.ts';

const DIRECTIONS = 12;
/** Pixels a pilot looks ahead, and seconds a shot is followed. */
const STEP = 46;
const LOOKAHEAD = 0.3;

/** How dangerous a place is; 0 is safe. */
export function dangerAt(world: World, at: Vec2, radius: number): number {
  let risk = 0;
  for (const enemy of world.enemies) {
    if (enemy.dead) continue;
    risk += Math.max(0, 80 - (distance(at, enemy.pos) - enemy.def.size / 2));
  }
  for (const boss of world.bosses) {
    if (!boss.dead) risk += 3 * Math.max(0, 80 - (distance(at, boss.pos) - boss.def.size / 2));
  }
  for (const shot of world.projectiles) {
    if (shot.dead) continue;
    const later = { x: shot.pos.x + shot.vel.x * LOOKAHEAD, y: shot.pos.y + shot.vel.y * LOOKAHEAD };
    risk += 4 * Math.max(0, 40 - (distPointSegment(at, shot.pos, later) - shot.radius));
  }
  for (const beam of world.beams) {
    if (!beam.dead) risk += 6 * Math.max(0, 40 - (distPointSegment(at, beam.origin, beamEnd(beam)) - beam.hitWidth / 2));
  }
  for (const hazard of world.hazards) {
    if (!hazard.dead && hazard.kind !== 'blackHole' && shapeHits(hazard.shape, at.x, at.y, radius + 12)) risk += 400;
  }
  return risk;
}

/**
 * The next place on the way to `goal`. A careful pilot takes the safest of the
 * steps around it that still leads there; one without caution flies straight.
 */
export function safeStep(world: World, from: Vec2, goal: Vec2, caution: number, radius: number): Vec2 {
  if (caution === 0) return goal;
  let best = from;
  let least = dangerAt(world, from, radius) * caution + distance(from, goal);
  for (let i = 0; i < DIRECTIONS; i++) {
    const angle = i / DIRECTIONS * 2 * Math.PI;
    const at = clampToArena(world.config.rules, { x: from.x + Math.cos(angle) * STEP, y: from.y + Math.sin(angle) * STEP }, radius).pos;
    const cost = dangerAt(world, at, radius) * caution + distance(at, goal);
    if (cost < least) {
      least = cost;
      best = at;
    }
  }
  return distance(from, goal) < STEP && best === from ? goal : best;
}
