/** LemNet in the fight: the Admiral sees what its fleet did, gives orders and sends the ships it held back. */
import { queueReinforcements } from '../enemies/director.ts';
import { inPlay } from '../world/in-play.ts';
import type { System, World } from '../world/types.ts';
import { commandByRules } from './rule-commander.ts';
import type { LemnetState } from './round.ts';

/** What the player lost since the last tick counts; what grows back does not count against it. */
function countDamage(world: World, state: LemnetState): void {
  const pool = world.player.health;
  if (pool === null) return;
  const health = (pool.shield + pool.hull) / (pool.shieldMax + pool.hullMax);
  if (state.health > health) state.damage += state.health - health;
  state.health = health;
}

/** The ships held back enter the field. */
export function sendReserve(world: World, state: LemnetState): void {
  if (state.reserve.length === 0) return;
  queueReinforcements(world, state.reserve);
  world.events.enqueue('reinforcements:called', { count: state.reserve.length });
  state.reserve = [];
}

export const lemnetSystem: System = {
  id: 'lemnet',
  update(world, dt) {
    const state = world.run.lemnet;
    if (state === null || !inPlay(world)) return;
    countDamage(world, state);
    state.clock += dt;
    state.nextOrders -= dt;
    if (!state.rulesCommand || state.nextOrders > 0) return;
    state.nextOrders = world.config.lemnet.orderEvery;
    const { orders, callReserve } = commandByRules(world, state);
    for (const enemy of world.enemies) enemy.order = orders.get(enemy.id) ?? null;
    if (callReserve) sendReserve(world, state);
  },
};
