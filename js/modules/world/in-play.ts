import type { World } from './types.ts';

/** Whether the fight is on: a level or a boss fight, not a countdown, a card or an end. */
export const inPlay = (world: Pick<World, 'flow'>): boolean => world.flow.phase === 'active' || world.flow.phase === 'bossFight';
