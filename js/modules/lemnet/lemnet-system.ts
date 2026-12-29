/** LemNet in the fight: the Admiral sees what its fleet did, gives orders and sends the ships it held back. */
import { queueReinforcements } from '../enemies/director.ts';
import { inPlay } from '../world/in-play.ts';
import type { System, World } from '../world/types.ts';
import { trackPlayer, watchPlayer } from './player-watch.ts';
import type { LemnetState } from './lemnet-state.ts';

/** What the player lost since the last tick counts; what grows back does not count against it. */
function countDamage(world: World, state: LemnetState): void {
  const pool = world.player.health;
  if (pool === null) return;
  const health = (pool.shield + pool.hull) / (pool.shieldMax + pool.hullMax);
  if (state.health > health) state.damage += state.health - health;
  state.health = health;
}

/** When a boss starts its next attack, the last one is judged by what the player lost since. */
function judgeBossAttacks(world: World, state: LemnetState): void {
  for (const boss of world.bosses) {
    const attack = boss.history.at(-1);
    const before = state.bossAttacks.get(boss.id);
    if (attack === undefined || before?.at === boss.lastAttack) continue;
    if (before !== undefined) {
      const taken = state.damage - before.damage;
      const known = state.bossLessons[before.attack];
      state.bossLessons[before.attack] = known === undefined ? taken : (known + taken) / 2;
    }
    state.bossAttacks.set(boss.id, { attack, at: boss.lastAttack, damage: state.damage });
  }
}

/** The ships held back enter the field. */
function sendReserve(world: World, state: LemnetState): void {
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
    state.time += dt;
    countDamage(world, state);
    judgeBossAttacks(world, state);
    watchPlayer(world, state.watch, dt);
    state.clock += dt;
    state.nextOrders -= dt;
    if (state.nextOrders > 0) return;
    state.nextOrders = world.config.lemnet.orderEvery;
    trackPlayer(world, state.watch);
    const { ships, bosses, callReserve } = state.admiral.command(world, state);
    for (const enemy of world.enemies) enemy.order = ships.get(enemy.id) ?? null;
    for (const boss of world.bosses) boss.order = bosses.get(boss.id) ?? null;
    if (callReserve) sendReserve(world, state);
  },
};
