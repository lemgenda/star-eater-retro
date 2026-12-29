/**
 * The commander of an Admiral that follows fixed rules: it gives every ship a
 * place and says when it may attack, as the strategy of the round asks. A
 * trained model gives the same orders. How a ship flies, warns and fires stays
 * its own.
 */
import type { StrategyId } from '../config/lemnet-schema.ts';
import { stillHelps } from '../collectables/spawn-rules.ts';
import { add, distance, fromAngle, scale, sub, type Vec2 } from '../core/vec2.ts';
import { clampToArena } from '../world/arena.ts';
import type { EnemyState, UnitOrder, World } from '../world/types.ts';
import type { LemnetState } from './round.ts';

const TURN = Math.PI * 2;
/** Rammers have no range of their own. */
const RAM_DISTANCE = 190;
/** A ship this close to its place has arrived. */
const ARRIVED = 60;
/** Seconds of a strike, and the longest wait for ships that are late. */
const STRIKE = 2.5;
const GATHER = 3;
/** Seconds each side of a crossfire has to itself. */
const VOLLEY = 0.9;
const GATHER_DISTANCE = 260;

type Commander = (world: World, ships: readonly EnemyState[], state: LemnetState) => UnitOrder[];

const FREE: UnitOrder = { goal: null, hold: false };

const angleOf = (world: World, ship: EnemyState): number => {
  const d = sub(ship.pos, world.player.pos);
  return Math.atan2(d.y, d.x);
};

/** Where the player flies; where it looks while it stands. */
const course = ({ player }: World): number => (Math.hypot(player.vel.x, player.vel.y) > 20 ? Math.atan2(player.vel.y, player.vel.x) : player.facing);

const near = (ship: EnemyState): number => (ship.def.rangeBand === null ? RAM_DISTANCE : (ship.def.rangeBand[0] + ship.def.rangeBand[1]) / 2);
const far = (ship: EnemyState): number => ship.def.rangeBand?.[1] ?? GATHER_DISTANCE;

const place = (world: World, ship: EnemyState, angle: number, away: number): Vec2 =>
  clampToArena(world.config.rules, add(world.player.pos, fromAngle(angle, away)), ship.def.size / 2).pos;

/** Places spread evenly around the player; each ship takes one near its own side, so their ways do not cross. */
function ring(world: World, ships: readonly EnemyState[], away: (ship: EnemyState) => number): Vec2[] {
  const order = ships.map((ship, i) => ({ i, angle: angleOf(world, ship) })).sort((a, b) => a.angle - b.angle);
  const first = order[0]?.angle ?? 0;
  const places: Vec2[] = [];
  order.forEach(({ i }, rank) => {
    const ship = ships[i];
    if (ship !== undefined) places[i] = place(world, ship, first + (rank / order.length) * TURN, away(ship));
  });
  return places;
}

/** All take their places and wait, then strike together. */
const together = (away: (ship: EnemyState) => number): Commander => (world, ships, state) => {
  const places = ring(world, ships, away);
  const ready = ships.filter((ship, i) => distance(ship.pos, places[i] ?? ship.pos) < ARRIVED).length;
  if (state.striking ? state.clock >= STRIKE : state.clock >= GATHER || ready >= ships.length * 0.7) {
    state.striking = !state.striking;
    state.clock = 0;
  }
  return ships.map((_, i) => (state.striking ? FREE : { goal: places[i] ?? null, hold: true }));
};

/** Two groups at right angles, seen from the player, that fire in turns. */
const crossfire: Commander = (world, ships, state) => {
  const ahead = course(world);
  const turn = Math.floor(state.clock / VOLLEY) % 2;
  return ships.map((ship, i) => {
    const side = i % 2;
    const spread = (Math.floor(i / 2) - Math.floor((ships.length - 1) / 2) / 2) * 0.35;
    return { goal: place(world, ship, ahead + (side === 0 ? 1 : -1) * (Math.PI / 4) + spread, near(ship)), hold: side !== turn };
  });
};

/** Beams stand where the player is flying to, Rammers come from behind. */
const hammer: Commander = (world, ships) => {
  const ahead = course(world);
  let wall = 0;
  return ships.map((ship) => {
    if (ship.def.attack.kind === 'ram') return angleOff(angleOf(world, ship), ahead + Math.PI) < 1 ? FREE : { goal: place(world, ship, ahead + Math.PI, RAM_DISTANCE), hold: false };
    const step = Math.ceil(wall / 2) * (wall % 2 === 0 ? 1 : -1);
    wall += 1;
    return { goal: place(world, ship, ahead + step * 0.6, near(ship)), hold: false };
  });
};

const angleOff = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Around the player as far off as they can fire; the nearest ship guards what the player needs. */
const siege: Commander = (world, ships) => {
  const orders = ring(world, ships, far).map((goal): UnitOrder => ({ goal, hold: false }));
  const wanted = world.collectables.filter((item) => !item.dead && stillHelps(world, item.kind));
  for (const item of wanted.slice(0, Math.floor(ships.length / 2))) {
    const guards = ships.map((ship, i) => ({ i, way: distance(ship.pos, item.pos) })).sort((a, b) => a.way - b.way);
    const guard = guards.find(({ i }) => orders[i]?.goal !== item.pos);
    if (guard !== undefined) orders[guard.i] = { goal: item.pos, hold: false };
  }
  return orders;
};

/** The ships stand between their boss and the player. */
const flagship: Commander = (world, ships) => {
  const bosses = world.bosses.filter((boss) => !boss.dead);
  return ships.map((ship, i) => {
    const boss = bosses[i % bosses.length];
    if (boss === undefined) return FREE;
    const way = sub(world.player.pos, boss.pos);
    const between = Math.min(boss.def.size / 2 + 90, Math.hypot(way.x, way.y) / 2);
    const toward = Math.atan2(way.y, way.x);
    const row = (Math.floor(i / bosses.length) - (ships.length / bosses.length - 1) / 2) * 60;
    const post = add(add(boss.pos, fromAngle(toward, between)), scale(fromAngle(toward + Math.PI / 2, 1), row));
    return { goal: clampToArena(world.config.rules, post, ship.def.size / 2).pos, hold: false };
  });
};

const COMMANDERS: Readonly<Record<StrategyId, Commander>> = {
  swarm: together(() => GATHER_DISTANCE),
  crossfire,
  hammer,
  siege,
  elite: together(near),
  // Those in front keep the player busy; with the others there, all strike at once.
  ambush: (world, ships, state) => (state.reserve.length > 0 ? crossfire : together(() => GATHER_DISTANCE))(world, ships, state),
  flagship,
};

/** Whether the ships held back should come: the Shield is up, nobody else is left, or it takes too long. */
const callsReserve = (world: World): boolean =>
  world.powers.shield.status === 'active' ||
  world.run.sectorTime >= world.config.lemnet.ambush.waitAtMost ||
  (world.director.queue.length === 0 && world.enemies.every((enemy) => enemy.dead));

/** Orders for every ship on the field, by the strategy of the round. */
export function commandByRules(world: World, state: LemnetState): { readonly orders: ReadonlyMap<number, UnitOrder>; readonly callReserve: boolean } {
  const ships = world.enemies.filter((enemy) => !enemy.dead && enemy.spawning <= 0);
  const orders = state.strategy === null ? [] : COMMANDERS[state.strategy](world, ships, state);
  return { orders: new Map(ships.map((ship, i) => [ship.id, orders[i] ?? FREE])), callReserve: callsReserve(world) };
}
