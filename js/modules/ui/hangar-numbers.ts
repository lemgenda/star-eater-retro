/** How the hangar writes mastery values: the unit and precision of each stat, in the language on screen. */
import { isStringKey, t } from './i18n.ts';
import { formatNumber } from './numbers.ts';

interface StatFormat {
  readonly unit: string;
  readonly digits: number;
  readonly scale?: number;
}

/** A stat not listed shows a plain number. */
const STAT_FORMAT: Readonly<Record<string, StatFormat>> = {
  range: { unit: 'px', digits: 0 },
  fireInterval: { unit: 's', digits: 2 },
  bulletSpeed: { unit: 'px/s', digits: 0 },
  damage: { unit: 'HP', digits: 0 },
  width: { unit: 'px', digits: 0 },
  energyUse: { unit: '/s', digits: 1 },
  overheatChance: { unit: '%', digits: 0, scale: 100 },
  duration: { unit: 's', digits: 1 },
  cooldown: { unit: 's', digits: 1 },
  damagePerSecond: { unit: 'HP/s', digits: 0 },
  radius: { unit: 'px', digits: 0 },
  auraRadius: { unit: 'px', digits: 0 },
  reachSpeed: { unit: 'px/s', digits: 0 },
  expandTime: { unit: 's', digits: 2 },
  push: { unit: 'px', digits: 0 },
  capacity: { unit: 'HP', digits: 0 },
  regen: { unit: 'HP/s', digits: 1 },
  speed: { unit: 'x', digits: 2 },
};

/** How far `uses` have come toward `goal`, 0 to 100: whole, but in tenths below 1, where the first uses would not show. */
export function percentOf(uses: number, goal: number): number {
  const percent = Math.min(1, uses / goal) * 100;
  return percent > 0 && percent < 1 ? Math.max(0.1, Math.floor(percent * 10 + 1e-12) / 10) : Math.floor(percent + 1e-12);
}

/** Uses toward a goal with their share, for example `20 / 10,000 (0.2%)`. */
export function progressText(uses: number, goal: number): string {
  const percent = percentOf(uses, goal);
  return `${formatNumber(Math.min(uses, goal))} / ${formatNumber(goal)} (${formatNumber(percent, Number.isInteger(percent) ? 0 : 1)}%)`;
}

/** A mastery value with its unit. */
export function statText(stat: string, value: number): string {
  const format = STAT_FORMAT[stat];
  if (format === undefined) return formatNumber(value);
  return `${formatNumber(value * (format.scale ?? 1), format.digits)} ${format.unit}`;
}

/** The text of a key built from game data; an unknown one shows itself. */
export const dataLabel = (key: string, params: Readonly<Record<string, string>> = {}): string => (isStringKey(key) ? t(key, params) : key);
