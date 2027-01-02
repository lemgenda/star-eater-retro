/** The Admiral that follows fixed rules: the first opponent, and the bar a trained one has to beat. */
import type { Admiral } from './lemnet-state.ts';
import { buyFleet, chooseStrategy } from './rule-buyer.ts';
import { commandByRules } from './rule-commander.ts';

export const RULE_ADMIRAL: Admiral = {
  trained: false,
  buy: (world, state, round) => {
    const strategy = chooseStrategy(world.config, world.rng, round, state.record, state.strategy);
    return { strategy, fleet: buyFleet(world.config, world.rng, round, strategy) };
  },
  command: commandByRules,
};
