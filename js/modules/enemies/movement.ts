/**
 * Movement behaviours (spec 9.2). Each strategy returns a desired velocity;
 * the registry is checked for completeness by `satisfies`.
 */
import type { MovementId } from '../config/schemas.ts';
import { fromAngle, normalize, scale, sub, type Vec2 } from '../core/vec2.ts';
import type { EnemyState, World } from '../world/types.ts';

export type MovementStrategy = (world: World, enemy: EnemyState, dt: number) => Vec2;

const RAMMER_DISTANCE = 190;
const FIGURE_EIGHT_PERIOD = 4;

const speedOf = (enemy: EnemyState): number => enemy.def.speed * enemy.speedScale;

const band = (enemy: EnemyState): readonly [number, number] => enemy.def.rangeBand ?? [160, 220];

/** Steer toward a point, slowing inside 40 px. */
function seek(enemy: EnemyState, target: Vec2, speed: number): Vec2 {
  const d = sub(target, enemy.pos);
  const dist = Math.hypot(d.x, d.y);
  if (dist < 1) return { x: 0, y: 0 };
  return scale(normalize(d), speed * Math.min(1, dist / 40));
}

/** Fly to a place the Admiral of LemNet chose, at the ship's own speed. */
export const flyTo = (enemy: EnemyState, goal: Vec2): Vec2 => seek(enemy, goal, speedOf(enemy));

function rangeKeeping(world: World, enemy: EnemyState, tangential: number): Vec2 {
  const [near, far] = band(enemy);
  const toPlayer = sub(world.player.pos, enemy.pos);
  const dist = Math.hypot(toPlayer.x, toPlayer.y);
  const dir = dist > 0 ? scale(toPlayer, 1 / dist) : { x: 1, y: 0 };
  const radial = dist > far ? 1 : dist < near ? -1 : 0;
  const perp = { x: -dir.y * enemy.brain.side, y: dir.x * enemy.brain.side };
  const v = {
    x: dir.x * radial + perp.x * tangential,
    y: dir.y * radial + perp.y * tangential,
  };
  return scale(normalize(v), speedOf(enemy));
}

export function slotAngle(world: World, slot: number): number {
  return (slot / world.director.slots.length) * Math.PI * 2;
}

const preferredDistance = (enemy: EnemyState): number => {
  const b = enemy.def.rangeBand;
  return b === null ? RAMMER_DISTANCE : (b[0] + b[1]) / 2;
};

export const movementStrategies = {
  wander(world, enemy, dt) {
    enemy.brain.timer -= dt;
    if (enemy.brain.timer <= 0) {
      enemy.brain.timer = world.rng.range(1.5, 3);
      enemy.brain.heading = world.rng.range(0, Math.PI * 2);
    }
    return fromAngle(enemy.brain.heading, speedOf(enemy));
  },
  alternatingPursuit(world, enemy, dt) {
    enemy.brain.timer -= dt;
    if (enemy.brain.timer <= 0) {
      enemy.brain.timer = world.rng.range(1.5, 3);
      enemy.brain.toggle = !enemy.brain.toggle;
    }
    return seek(enemy, world.player.pos, speedOf(enemy) * (enemy.brain.toggle ? 1.5 : 0.7));
  },
  pressurePursuit(world, enemy) {
    const [near, far] = band(enemy);
    const dist = Math.hypot(world.player.pos.x - enemy.pos.x, world.player.pos.y - enemy.pos.y);
    if (dist > far) return seek(enemy, world.player.pos, speedOf(enemy));
    // Inside the band: circle slowly, never retreat.
    const tangential = dist < near ? 0.4 : 0.6;
    const v = rangeKeeping(world, enemy, tangential);
    return dist < near ? scale(v, 0.4) : v;
  },
  flank(world, enemy) {
    const slot = enemy.brain.slot;
    if (slot === null) return seek(enemy, world.player.pos, speedOf(enemy));
    const target = {
      x: world.player.pos.x + Math.cos(slotAngle(world, slot)) * preferredDistance(enemy),
      y: world.player.pos.y + Math.sin(slotAngle(world, slot)) * preferredDistance(enemy),
    };
    return seek(enemy, target, speedOf(enemy));
  },
  strafe(world, enemy) {
    return rangeKeeping(world, enemy, 1);
  },
  orbit(world, enemy) {
    return rangeKeeping(world, enemy, 1.5);
  },
  figureEight(world, enemy, dt) {
    enemy.brain.phase += (dt * Math.PI * 2) / FIGURE_EIGHT_PERIOD;
    const r = preferredDistance(enemy);
    const target = {
      x: world.player.pos.x + Math.sin(enemy.brain.phase) * r,
      y: world.player.pos.y + Math.sin(enemy.brain.phase * 2) * r * 0.5,
    };
    return seek(enemy, target, speedOf(enemy));
  },
  blindSpot(world, enemy) {
    const p = world.player;
    const moving = Math.hypot(p.vel.x, p.vel.y) > 20;
    const back = moving ? Math.atan2(-p.vel.y, -p.vel.x) : p.facing + Math.PI;
    const target = {
      x: p.pos.x + Math.cos(back) * preferredDistance(enemy),
      y: p.pos.y + Math.sin(back) * preferredDistance(enemy),
    };
    return seek(enemy, target, speedOf(enemy));
  },
  interceptPosition(world, enemy) {
    const p = world.player;
    const slot = enemy.brain.slot ?? 0;
    const moving = Math.hypot(p.vel.x, p.vel.y) > 20;
    const ahead = moving ? Math.atan2(p.vel.y, p.vel.x) : slotAngle(world, slot);
    const offset = ((slot % 3) - 1) * 0.5;
    const predicted = { x: p.pos.x + p.vel.x * 0.5, y: p.pos.y + p.vel.y * 0.5 };
    const target = {
      x: predicted.x + Math.cos(ahead + offset) * preferredDistance(enemy),
      y: predicted.y + Math.sin(ahead + offset) * preferredDistance(enemy),
    };
    return seek(enemy, target, speedOf(enemy));
  },
} satisfies Record<MovementId, MovementStrategy>;

export const usesSlot = (movement: MovementId): boolean =>
  movement === 'flank' || movement === 'interceptPosition';
