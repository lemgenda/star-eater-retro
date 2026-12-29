/** The words for the mini bosses of the campaign: names, skills and rewards. */
import type { MiniBossLevel } from '../config/mini-boss-schema.ts';
import type { BossAttackId } from '../config/schemas.ts';
import { campaignMiniBoss } from '../progression/level-planner.ts';
import type { World } from '../world/types.ts';
import { t } from './i18n.ts';

/** The bosses of the level by name; a pair of mini bosses is counted. */
export function bossNames(world: World): string {
  const { plan } = world.run;
  const [first] = plan.bosses;
  if (plan.kind !== 'miniBoss' || first === undefined) return plan.bosses.map((id) => t(`boss.${id}`)).join(' + ');
  const name = t('boss.mini', { boss: t(`boss.${first}`) });
  return plan.bosses.length > 1 ? `${String(plan.bosses.length)} x ${name}` : name;
}

export const skillNames = (skills: readonly BossAttackId[]): string => skills.map((id) => t(`skill.${id}`)).join(' + ');

function rewardWords(reward: MiniBossLevel['rewards'][number]): string {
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
export function rewardList(rewards: MiniBossLevel['rewards']): string {
  const counts = new Map<string, number>();
  for (const word of rewards.map(rewardWords)) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...counts].map(([word, count]) => (count > 1 ? `${String(count)} x ${word}` : word)).join(' + ');
}

/** The reward of the mini bosses on the current level; empty on any other. */
export function miniBossReward(world: World): string {
  const level = campaignMiniBoss(world.config, world.run.level);
  return level === null ? '' : t('miniBoss.next', { rewards: rewardList(level.rewards) });
}
