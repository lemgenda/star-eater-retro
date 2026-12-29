/**
 * The pauses of a round of LemNet: the card of the strategy before the fight
 * and the card of the result after it need time to be read.
 */
import type { FlowPhase, World } from '../world/types.ts';

type Pause = Extract<FlowPhase, 'intro' | 'bossIntro' | 'clear' | 'bossDefeat'>;

/** How long a pause between fights lasts. */
export function phaseSeconds(world: World, phase: Pause): number {
  if (world.run.lemnet === null) return world.config.rules.levelFlow[phase];
  const { before, after } = world.config.lemnet.cards;
  return phase === 'intro' || phase === 'bossIntro' ? before : after;
}

/** Ships arrive as late as before any other level, not while the card is read. */
export const cardWait = (world: World): number =>
  world.run.lemnet === null ? 0 : Math.max(0, world.config.lemnet.cards.before - world.config.rules.levelFlow.intro);
