/** The words for the mini bosses: names, skills and rewards. */
import type { HeadStart } from '../config/mini-boss-schema.ts';
import type { BossAttackId } from '../config/schemas.ts';
import { headStartAfter } from '../progression/head-start.ts';
import type { World } from '../world/types.ts';
import { t } from './i18n.ts';

/** Equal words once, with their number in front. */
function counted(words: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...counts].map(([word, count]) => (count > 1 ? `${String(count)} x ${word}` : word)).join(' + ');
}

/** The bosses of the level by name; mini bosses are counted. */
export function bossNames(world: World): string {
  const { plan } = world.run;
  const names = plan.bosses.map((id) => t(`boss.${id}`));
  if (plan.kind !== 'miniBoss') return names.join(' + ');
  return new Set(names).size > 1 ? t('boss.minis', { bosses: counted(names) }) : counted(names.map((boss) => t('boss.mini', { boss })));
}

export const skillNames = (skills: readonly BossAttackId[]): string => skills.map((id) => t(`skill.${id}`)).join(' + ');

function rewardWords(reward: HeadStart[number]): string {
  switch (reward.kind) {
    case 'starPower':
      return t('miniBoss.starPower', { seconds: reward.seconds });
    case 'item':
      return t(`item.${reward.item}`);
    case 'trial':
      return t('miniBoss.trial', { power: t(`reward.${reward.power}`) });
    case 'fullMagazine':
      return t('miniBoss.fullMagazine');
  }
}

/** What the next level starts with; the same reward twice is counted. */
export const rewardList = (rewards: HeadStart): string => counted(rewards.map(rewardWords));

/** The reward of the mini bosses on the current level; empty on any other. */
export function miniBossReward(world: World): string {
  const rewards = headStartAfter(world, world.run.level);
  return rewards === null ? '' : t('miniBoss.next', { rewards: rewardList(rewards) });
}
