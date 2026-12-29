/**
 * What each kind of wingman does (docs/game-design-spec.md, section 13.5). A
 * pilot only decides; `wingman-system.ts` flies the ship and fires.
 */
import { PICKUP_EFFECTS } from '../collectables/pickup-effects.ts';
import type { WingmanRole } from '../config/wingmen-schema.ts';
import { add, distance, normalize, scale, sub, type Vec2 } from '../core/vec2.ts';
import type { BossState, EnemyState, WingmanState, World } from '../world/types.ts';

export type Target = EnemyState | BossState;

export interface Orders {
  /** Where to fly. */
  readonly goal: Vec2;
  /** Whom to fire at; null holds fire. */
  readonly target: Target | null;
}

type Pilot = (world: World, wingman: WingmanState, place: number) => Orders;

const bosses = (world: World): BossState[] => world.bosses.filter((b) => !b.dead && b.move.fade <= 0 && b.transition <= 0);
const targets = (world: World): Target[] => [...bosses(world), ...world.enemies.filter((e) => !e.dead && e.spawning <= 0)];

function nearest<T extends { readonly pos: Vec2 }>(list: readonly T[], to: Vec2): T | null {
  let found: T | null = null;
  for (const one of list) if (found === null || distance(one.pos, to) < distance(found.pos, to)) found = one;
  return found;
}

/** A boss before any ship, then the ship with the most hull left; of equals the nearer one. */
function strongest(world: World, from: Vec2): Target | null {
  const boss = nearest(bosses(world), from);
  if (boss !== null) return boss;
  let found: Target | null = null;
  for (const one of targets(world)) {
    if (found === null || one.hp > found.hp || (one.hp === found.hp && distance(one.pos, from) < distance(found.pos, from))) found = one;
  }
  return found;
}

/** A place `away` from `from`, on the side `toward` lies. */
const beside = (from: Vec2, toward: Vec2, away: number): Vec2 => {
  const way = normalize(sub(toward, from));
  return add(from, scale(way.x === 0 && way.y === 0 ? { x: 0, y: -1 } : way, away));
};

/** The places beside the player when there is nothing to do. */
function escort(world: World, place: number): Vec2 {
  const side = place % 2 === 0 ? 1 : -1;
  return add(world.player.pos, { x: side * world.config.wingmen.escort.distance, y: 30 });
}

const berserker: Pilot = (world, w, place) => {
  const target = strongest(world, w.pos);
  if (target === null) return { goal: escort(world, place), target: null };
  if (w.retreating) {
    const foe = nearest(targets(world), w.pos) ?? target;
    return { goal: beside(foe.pos, w.pos, world.config.wingmen.retreat.distance), target: null };
  }
  // The two attack from different sides, so they do not cover each other.
  const spread = (place % 2 === 0 ? 1 : -1) * 0.6;
  const angle = Math.atan2(w.pos.y - target.pos.y, w.pos.x - target.pos.x) + spread * 0.1;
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

const sentinel: Pilot = (world, _w, place) => {
  const { pos } = world.player;
  const { distance: away } = world.config.wingmen.guard;
  const list = threats(world);
  const first = list[0];
  const target = nearest(targets(world), pos);
  if (first === undefined) return { goal: escort(world, place), target };
  if (place === 0) return { goal: beside(pos, first, away), target };
  // The second one takes the next threat from another side, or widens the wall.
  const angle = (at: Vec2): number => Math.atan2(at.y - pos.y, at.x - pos.x);
  const other = list.find((at) => Math.cos(angle(at) - angle(first)) < 0.7);
  if (other !== undefined) return { goal: beside(pos, other, away), target };
  const wide = angle(first) + 0.6;
  return { goal: add(pos, { x: Math.cos(wide) * away, y: Math.sin(wide) * away }), target };
};

const pirate: Pilot = (world, w, place) => {
  const useful = world.collectables.filter((c) => !c.dead && c.fadeIn <= 0 && PICKUP_EFFECTS[c.kind].useful?.(world) !== false);
  const foe = nearest(targets(world), w.pos);
  const near = foe !== null && distance(foe.pos, w.pos) - foe.def.size / 2 < world.config.wingmen.defend.range;
  return { goal: nearest(useful, w.pos)?.pos ?? escort(world, place), target: near ? foe : null };
};

export const PILOTS: Readonly<Record<WingmanRole, Pilot>> = { berserker, sentinel, pirate };
