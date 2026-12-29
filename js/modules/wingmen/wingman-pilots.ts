/**
 * What each kind of wingman does without a model (docs/game-design-spec.md,
 * section 13.5). A pilot only holds the controls; `wingman-system.ts` flies
 * the ship. A trained model holds the same controls.
 */
import { PICKUP_EFFECTS } from '../collectables/pickup-effects.ts';
import type { WingmanRole } from '../config/wingmen-schema.ts';
import { add, distance, normalize, scale, sub, type Vec2 } from '../core/vec2.ts';
import { clampToArena } from '../world/arena.ts';
import type { WingmanControls, WingmanState, World } from '../world/types.ts';
import { safeStep } from './danger.ts';
import { chosenTarget, nearest, targets, type Target } from './targets.ts';
import { blasterReaches, laserReaches, pulseReaches } from './wingman-weapons.ts';

/** Two wingmen keep this far apart: their rings just touch. */
const SPACING = 54;

interface Orders {
  /** Where to fly. */
  readonly goal: Vec2;
  /** Whom to fire at; null holds fire. */
  readonly target: Target | null;
}

type Pilot = (world: World, wingman: WingmanState, place: number) => Orders;

/** Speed a second for every pixel left, so a ship does not overshoot its place. */
const APPROACH = 6;
/** Slower than this a ship keeps looking where it looks. */
const DRIFT = 40;

/** A place `away` from `from`, on the side `toward` lies. */
const beside = (from: Vec2, toward: Vec2, away: number): Vec2 => {
  const way = normalize(sub(toward, from));
  return add(from, scale(way.x === 0 && way.y === 0 ? { x: 0, y: -1 } : way, away));
};

/** The places beside the player when there is nothing to do. */
export function escort(world: World, place: number): Vec2 {
  const side = place % 2 === 0 ? 1 : -1;
  return add(world.player.pos, { x: side * world.config.wingmen.escort.distance, y: 30 });
}

const berserker: Pilot = (world, w, place) => {
  const target = chosenTarget(world, 'berserker', w.pos);
  if (target === null) return { goal: escort(world, place), target: null };
  if (w.retreating) {
    const foe = nearest(targets(world), w.pos) ?? target;
    return { goal: beside(foe.pos, w.pos, world.config.wingmen.retreat.distance), target: null };
  }
  // The two circle their target in opposite ways, so they do not cover each other.
  const angle = Math.atan2(w.pos.y - target.pos.y, w.pos.x - target.pos.x) + (place % 2 === 0 ? 0.06 : -0.06);
  const reach = target.def.size / 2 + 110;
  return { goal: add(target.pos, { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach }), target };
};

/** What threatens the player most: shots on their way before ships, near before far. */
function threats(world: World): Vec2[] {
  const { pos } = world.player;
  const { watch } = world.config.wingmen.guard;
  const list: { at: Vec2; urgency: number }[] = [];
  for (const shot of world.projectiles) {
    const away = distance(shot.pos, pos);
    const closing = (shot.vel.x * (pos.x - shot.pos.x) + shot.vel.y * (pos.y - shot.pos.y)) / Math.max(1, away);
    if (!shot.dead && away < watch && closing > 0) list.push({ at: shot.pos, urgency: away / closing });
  }
  for (const one of targets(world)) {
    const away = distance(one.pos, pos);
    if (away < watch) list.push({ at: one.pos, urgency: 1 + away / 100 });
  }
  return list.sort((a, b) => a.urgency - b.urgency).map(({ at }) => at);
}

const sentinel: Pilot = (world, w, place) => {
  const { pos } = world.player;
  const { distance: away } = world.config.wingmen.guard;
  const list = threats(world);
  const first = list[0];
  const target = chosenTarget(world, 'sentinel', w.pos);
  if (first === undefined) return { goal: escort(world, place), target };
  if (place === 0) return { goal: beside(pos, first, away), target };
  // The second one takes the next threat from another side, or widens the wall.
  const angle = (at: Vec2): number => Math.atan2(at.y - pos.y, at.x - pos.x);
  const other = list.find((at) => Math.cos(angle(at) - angle(first)) < 0.58);
  if (other !== undefined) return { goal: beside(pos, other, away), target };
  const wide = angle(first) + 0.95;
  return { goal: add(pos, { x: Math.cos(wide) * away, y: Math.sin(wide) * away }), target };
};

/** The nearest collectable the player has a use for. */
export const nearestUseful = (world: World, from: Vec2): Vec2 | null =>
  nearest(world.collectables.filter((c) => !c.dead && c.fadeIn <= 0 && PICKUP_EFFECTS[c.kind].useful?.(world) !== false), from)?.pos ?? null;

const pirate: Pilot = (world, w, place) => {
  const foe = chosenTarget(world, 'pirate', w.pos);
  const near = foe !== null && distance(foe.pos, w.pos) - foe.def.size / 2 < world.config.wingmen.defend.range;
  return { goal: nearestUseful(world, w.pos) ?? escort(world, place), target: near ? foe : null };
};

const PILOTS: Readonly<Record<WingmanRole, Pilot>> = { berserker, sentinel, pirate };

/** `goal`, moved away from the other wingman where the two would touch. */
function apart(world: World, w: WingmanState, goal: Vec2, place: number): Vec2 {
  const other = world.wingmen.find((one) => one !== w && !one.dead && one.leaving === 0);
  if (other === undefined) return goal;
  const gap = distance(w.pos, other.pos);
  if (gap >= SPACING) return goal;
  const way = gap > 0 ? normalize(sub(w.pos, other.pos)) : { x: place % 2 === 0 ? 1 : -1, y: 0 };
  // The further the goal, the stronger the push, or both would fly there side by side in one place.
  const push = (1 - gap / SPACING) * Math.max(SPACING, 3 * distance(w.pos, goal));
  return add(goal, scale(way, push));
}

/** Full speed toward `to`, slower for the last pixels; 1 is the top speed. */
export function headFor(world: World, w: WingmanState, to: Vec2): Vec2 {
  const { speed } = world.config.wingmen.ship;
  return scale(normalize(sub(to, w.pos)), Math.min(1, distance(w.pos, to) * APPROACH / speed));
}

export function rulePilot(world: World, w: WingmanState, place: number): WingmanControls {
  const { rules, wingmen } = world.config;
  const radius = rules.player.hurtRadius;
  const { goal, target } = PILOTS[w.role](world, w, place);
  // On the run even a Berserker looks where it flies.
  const caution = w.retreating ? 1 : wingmen.roles[w.role].caution;
  const next = safeStep(world, w.pos, clampToArena(rules, apart(world, w, goal, place), radius).pos, caution, radius);
  return {
    move: headFor(world, w, next),
    look: target !== null ? sub(target.pos, w.pos) : Math.hypot(w.vel.x, w.vel.y) > DRIFT ? w.vel : null,
    fire: target !== null && blasterReaches(world, w, target),
    ion: target !== null && pulseReaches(world, w),
    beam: target !== null && laserReaches(world, w, target),
  };
}
