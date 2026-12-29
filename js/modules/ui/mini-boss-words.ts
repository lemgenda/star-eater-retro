/** The words for the mini bosses: names, skills and rewards. */
import type { HeadStart } from '../config/mini-boss-schema.ts';
import { headStartAfter } from '../progression/head-start.ts';
import type { World } from '../world/types.ts';
import { t } from './i18n.ts';

/** Equal words once, with their number in front. */
function counted(words: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...counts].map(([word, count]) => (count > 1 ? `${String(count)} x ${word}` : word)).join(' + ');
}

/** Mini bosses of different kinds: their names together are too long for the bar and the card. */
const isMixed = (world: World): boolean => new Set(world.run.plan.bosses).size > 1;

/** The bosses of the level by name; mini bosses are counted. */
export function bossNames(world: World): string {
  const { plan } = world.run;
  const names = plan.bosses.map((id) => t(`boss.${id}`));
  if (plan.kind !== 'miniBoss') return names.join(' + ');
  return isMixed(world) ? t('boss.minis', { count: names.length }) : counted(names.map((boss) => t('boss.mini', { boss })));
}

/** The skills of the mini bosses on the field; in a mixed group each with the name of its boss. */
export function skillNames(world: World): string {
  const mixed = isMixed(world);
  return world.bosses
    .flatMap(({ def, skill }) => (skill === null ? [] : [mixed ? `${t(`boss.${def.id}`)}: ${t(`skill.${skill}`)}` : t(`skill.${skill}`)]))
    .join(mixed ? ', ' : ' + ');
}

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
