/** What the Admiral of LemNet says and shows, in words. */
import type { LemnetState } from '../../lemnet/lemnet-state.ts';
import { roundBudget } from '../../lemnet/prices.ts';
import type { TacticId } from '../../lemnet/tactics.ts';
import type { World } from '../../world/types.ts';
import { t } from '../i18n.ts';
import { clock } from '../mission-panel.ts';
import { formatNumber } from '../numbers.ts';

/** From here a habit of the player is plain enough to name. */
const PLAIN = 0.35;

/** The tactic that takes most off this player; null while none took anything. */
function worstTactic({ lessons }: LemnetState): TacticId | null {
  let worst: TacticId | null = null;
  for (const id of ['free', 'surround', 'pincer', 'guard'] as const) {
    const taken = lessons[id] ?? 0;
    if (taken > 0 && taken > (worst === null ? 0 : lessons[worst] ?? 0)) worst = id;
  }
  return worst;
}

/** The plainest thing the Admiral knows about the player by now. */
export function learned(state: LemnetState): string {
  const { side, retreat } = state.watch;
  if (Math.abs(side) >= PLAIN) return t(side > 0 ? 'lemnet.learned.right' : 'lemnet.learned.left');
  if (Math.abs(retreat) >= PLAIN) return t(retreat > 0 ? 'lemnet.learned.flees' : 'lemnet.learned.charges');
  const worst = worstTactic(state);
  return worst === null ? t('lemnet.learned.nothing') : t(`lemnet.learned.${worst}`);
}

export const budgetText = (world: World, round: number): string =>
  t('lemnet.budget', { budget: formatNumber(roundBudget(world.config, round), 1), most: formatNumber(world.config.lemnet.budget.most) });

export interface ResultLine {
  readonly label: string;
  readonly value: string;
}

export function resultLines(world: World, state: LemnetState): ResultLine[] {
  const [now, next] = [state.round, state.round + 1].map((round) => formatNumber(roundBudget(world.config, round), 1));
  return [
    { label: t('pause.time'), value: clock(state.time) },
    { label: t('lemnet.damage'), value: `${formatNumber(Math.round(state.damage * 100))} %` },
    { label: t('lemnet.learned'), value: learned(state) },
    { label: t('lemnet.nextBudget'), value: now === next ? String(now) : t('lemnet.budgetGrows', { from: String(now), to: String(next) }) },
  ];
}
