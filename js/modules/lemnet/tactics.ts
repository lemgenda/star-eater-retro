/**
 * How the ships of LemNet fight together. Each tactic gives every ship a place,
 * measured from where the player will be, or lets it fly as it always does.
 * How a ship flies, warns and fires stays its own.
 */
import { stillHelps } from '../collectables/spawn-rules.ts';
import { add, angleOf, distance, fromAngle, length, sub, type Vec2 } from '../core/vec2.ts';
import { clampToArena } from '../world/arena.ts';
import type { EnemyState, UnitOrder, World } from '../world/types.ts';
import { whereSoon, type PlayerWatch } from './player-watch.ts';


export type TacticId = 'free' | 'surround' | 'pincer' | 'guard';

interface Situation {
  readonly world: World;
  readonly ships: readonly EnemyState[];
  readonly watch: PlayerWatch;
}

type Tactic = (now: Situation) => UnitOrder[];

const TURN = Math.PI * 2;
export const FREE: UnitOrder = { goal: null, hold: false };
/** Rammers have no range of their own. */
const RAM_DISTANCE = 150;
/** This far from a player with Star Power a ship is safe. */
const SAFE_DISTANCE = 300;
const reach = (ship: EnemyState): number => (ship.def.rangeBand === null ? RAM_DISTANCE : (ship.def.rangeBand[0] + ship.def.rangeBand[1]) / 2);
const inside = (world: World, ship: EnemyState, pos: Vec2): Vec2 => clampToArena(world.config.rules, pos, ship.def.size / 2).pos;
const orderTo = (world: World, ship: EnemyState, pos: Vec2, hold = false): UnitOrder => ({ goal: inside(world, ship, pos), hold });

/** Places spread evenly around the player; each ship takes one near its own side, so their ways do not cross. */
const surround: Tactic = ({ world, ships, watch }) => {
  const soon = whereSoon(world, watch, 1);
  const order = ships.map((ship, i) => ({ i, angle: angleOf(sub(ship.pos, soon)) })).sort((a, b) => a.angle - b.angle);
  const first = order[0]?.angle ?? 0;
  const orders: UnitOrder[] = [];
  order.forEach(({ i }, rank) => {
    const ship = ships[i];
    if (ship === undefined) return;
    const place = add(soon, fromAngle(first + (rank / order.length) * TURN, reach(ship)));
    // In its place a ship fights as it always does, so it is no sitting duck.
    orders[i] = distance(ship.pos, place) < reach(ship) / 2 ? FREE : orderTo(world, ship, place);
  });
  return orders;
};

/** One half cuts off the way ahead, the other half stays behind. */
const pincer: Tactic = ({ world, ships, watch }) => {
  const soon = whereSoon(world, watch, 1.5);
  const ahead = length(watch.velocity) > 0 ? angleOf(watch.velocity) : world.player.facing;
  const byAhead = ships.map((ship, i) => ({ i, off: Math.cos(angleOf(sub(ship.pos, world.player.pos)) - ahead) })).sort((a, b) => b.off - a.off);
  const front = new Set(byAhead.slice(0, Math.ceil(ships.length / 2)).map(({ i }) => i));
  return ships.map((ship, i) => (front.has(i) && distance(ship.pos, soon) > reach(ship) ? orderTo(world, ship, soon) : FREE));
};

/** Half of the ships stay at what the player needs, or at their boss. */
const guard: Tactic = ({ world, ships }) => {
  const bosses = world.bosses.filter((boss) => !boss.dead).map(({ pos }) => pos);
  const items = world.collectables.filter((item) => !item.dead && stillHelps(world, item.kind)).map(({ pos }) => pos);
  const posts = [...bosses, ...items].slice(0, Math.floor(ships.length / 2));
  const orders = ships.map(() => FREE);
  for (const post of posts) {
    const [nearest] = ships.map((ship, i) => ({ ship, i })).filter(({ i }) => orders[i] === FREE).sort((a, b) => distance(a.ship.pos, post) - distance(b.ship.pos, post));
    if (nearest === undefined) break;
    const side = angleOf(sub(world.player.pos, post));
    orders[nearest.i] = orderTo(world, nearest.ship, add(post, fromAngle(side, 100)));
  }
  return orders;
};

/** Away from a player that nothing can hurt, without firing; from afar a ship goes on fighting, so no round stands still. */
export const withdraw: Tactic = ({ world, ships }) =>
  ships.map((ship) => distance(ship.pos, world.player.pos) > SAFE_DISTANCE ? FREE : orderTo(world, ship, add(ship.pos, fromAngle(angleOf(sub(ship.pos, world.player.pos)), 200)), true));

export const TACTICS: Readonly<Record<TacticId, Tactic>> = { free: ({ ships }) => ships.map(() => FREE), surround, pincer, guard };
