/**
 * Whether the levels of this run follow the player (docs/implementation-plan.md,
 * section 5.2): Survival only, and only while `active` in data/difficulty.json
 * is on. Santa Adventure sets its difficulty by the day, LemNet by its budget.
 */
import type { World } from '../world/types.ts';

export const followsPlayer = (world: World): boolean =>
  world.config.difficulty.active && world.run.mode === 'endless' && world.run.santa === null && world.run.lemnet === null;
