/** Names and descriptions of achievements (data/achievements.json) in the current language. */
import { t } from './i18n.ts';
import type { StringKey } from './strings-en.ts';

export const achievementNameKey = (id: string): StringKey => `achievement.${id}` as StringKey;
export const achievementDescKey = (id: string): StringKey => `achievement.${id}.desc` as StringKey;

export const achievementName = (id: string): string => t(achievementNameKey(id));
export const achievementDesc = (id: string): string => t(achievementDescKey(id));
