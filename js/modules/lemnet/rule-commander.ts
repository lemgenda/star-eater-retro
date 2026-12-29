/**
 * The commander of an Admiral that follows fixed rules. It watches the player,
 * reacts to what it does and gives the tactic up that takes nothing off it. A
 * trained model gives the same orders.
 */
import type { StrategyId } from '../config/lemnet-schema.ts';
import type { BossAttackId } from '../config/schemas.ts';
import type { BossOrder, BossState, UnitOrder, World } from '../world/types.ts';
import type { LemnetState } from './round.ts';
import { whereSoon } from './player-watch.ts';
import { FREE, TACTICS, withdraw, type TacticId } from './tactics.ts';

/** The tactics of a strategy; the first one opens the fight with a player the Admiral does not know. */
const PLAYBOOK: Readonly<Record<StrategyId, readonly TacticId[]>> = {
  swarm: ['surround', 'free', 'pincer'],
  crossfire: ['pincer', 'surround', 'free'],
  hammer: ['pincer', 'free'],
  siege: ['guard', 'pincer', 'surround'],
  elite: ['surround', 'free', 'pincer'],
  ambush: ['pincer', 'free'],
  flagship: ['guard', 'free', 'surround'],
};

export interface Orders {
  readonly orders: ReadonlyMap<number, UnitOrder>;
  readonly bosses: ReadonlyMap<number, BossOrder>;
  readonly callReserve: boolean;
}

/** The tactic of the strategy that took most off this player so far; one that was not tried yet comes first. */
function bestTactic(state: LemnetState): TacticId {
  const [first = 'free', ...others] = state.strategy === null ? [] : PLAYBOOK[state.strategy];
  const worth = (id: TacticId): number => state.lessons[id] ?? Infinity;
  return others.reduce((a, b) => (worth(b) > worth(a) ? b : a), first);
}

/** Judges the tactic from time to time by what it took off the player, and goes on with the best one. */
function chooseTactic(world: World, state: LemnetState): TacticId {
  if (state.tactic !== null && state.clock < world.config.lemnet.patience) return state.tactic;
  if (state.tactic !== null) {
    const taken = (state.damage - state.damageBefore) / state.clock;
    const before = state.lessons[state.tactic];
    state.lessons[state.tactic] = before === undefined ? taken : (before + taken) / 2;
  }
  state.tactic = bestTactic(state);
  state.clock = 0;
  state.damageBefore = state.damage;
  return state.tactic;
}

/** Seconds a boss looks ahead for its place. */
const BOSS_FORESIGHT = 1.5;

/** A boss goes where the player will be, with the attack that took most off this player; one not tried yet comes first. */
function orderBoss(world: World, state: LemnetState, boss: BossState): BossOrder {
  const phase = boss.def.phases[boss.phase - 1] ?? boss.def.phases[0];
  const attacks = phase.attacks.filter((a) => a.weight > 0 && a.ownCooldown === undefined).map((a) => a.attack);
  const worth = (id: BossAttackId): number => state.bossLessons[id] ?? Infinity;
  const attack = attacks.length === 0 ? null : attacks.reduce((a, b) => (worth(b) > worth(a) ? b : a));
  return { goal: whereSoon(world, state.watch, BOSS_FORESIGHT), attack };
}

/** Whether the ships held back should come: the Shield was used, nobody else is left, or it takes too long. */
const callsReserve = (world: World): boolean =>
  world.powers.shield.status === 'cooldown' ||
  world.run.sectorTime >= world.config.lemnet.ambush.waitAtMost ||
  (world.director.queue.length === 0 && world.enemies.every((enemy) => enemy.dead));

/** Orders for every ship on the field. */
export function commandByRules(world: World, state: LemnetState): Orders {
  const ships = world.enemies.filter((enemy) => !enemy.dead && enemy.spawning <= 0);
  const now = { world, ships, watch: state.watch };
  // Nothing hurts a player with Star Power, and its touch destroys ships.
  const orders = world.player.starPower > 0 ? withdraw(now) : TACTICS[chooseTactic(world, state)](now);
  return { orders: new Map(ships.map((ship, i) => [ship.id, orders[i] ?? FREE])), bosses: new Map(world.bosses.filter((boss) => !boss.dead).map((boss) => [boss.id, orderBoss(world, state, boss)])), callReserve: callsReserve(world) };
}
