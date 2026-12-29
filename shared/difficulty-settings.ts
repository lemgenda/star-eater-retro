/**
 * The numbers of data/difficulty.json that an admin may publish for every
 * player, and how far each may go (docs/implementation-plan.md, section 5.2).
 * A key is the place of the number in that file. The finer numbers, such as
 * the shares of each boss, change only with a new version of the game.
 */
import * as z from 'zod';

interface Limits {
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

const WEIGHT: Limits = { min: 0, max: 2, step: 0.1 };
const SHARE: Limits = { min: 0, max: 1, step: 0.05 };
const GROUP: Limits = { min: 0, max: 0.6, step: 0.05 };

export const DIFFICULTY_LIMITS = {
  'budget.start': { min: 0, max: 20, step: 1 },
  'budget.levels': { min: 0, max: 60, step: 1 },
  'budget.levelsForHalf': { min: 2, max: 60, step: 1 },
  'budget.perScore': { min: 0, max: 60, step: 1 },
  'budget.limits.0': { min: 5, max: 30, step: 1 },
  'budget.limits.1': { min: 30, max: 90, step: 1 },
  'pilot.weights.ship': WEIGHT,
  'pilot.weights.levels': WEIGHT,
  'pilot.weights.kills': WEIGHT,
  'pilot.weights.accuracy': WEIGHT,
  'pilot.weights.hull': WEIGHT,
  'pilot.weights.pickups': WEIGHT,
  'pilot.smoothing': { min: 0.1, max: 1, step: 0.05 },
  'bosses.choices': { min: 1, max: 6, step: 1 },
  'bosses.escorts.fromLevel': { min: 90, max: 300, step: 15 },
  'bosses.escorts.start': { min: 0, max: 6, step: 1 },
  'bosses.escorts.every': { min: 15, max: 90, step: 15 },
  'bosses.escorts.most': { min: 0, max: 8, step: 1 },
  'reinforcements.threatDown.0': { min: 0.5, max: 1, step: 0.05 },
  'reinforcements.threatDown.1': { min: 0.5, max: 1, step: 0.05 },
  'reinforcements.timeShare': SHARE,
  'reinforcements.hullAbove': SHARE,
  'reinforcements.extra.0': GROUP,
  'reinforcements.extra.1': GROUP,
  'threat.weights.hull': WEIGHT,
  'threat.weights.damage': WEIGHT,
  'threat.weights.pace': WEIGHT,
  'threat.weights.cunning': WEIGHT,
  'threat.weights.powers': WEIGHT,
  'points.perThreat': { min: 5, max: 25, step: 0.1 },
} as const satisfies Record<string, Limits>;

export type DifficultyKey = keyof typeof DIFFICULTY_LIMITS;
export const DIFFICULTY_KEYS = Object.keys(DIFFICULTY_LIMITS) as readonly DifficultyKey[];
export type DifficultyNumbers = Record<DifficultyKey, number>;

/** Numbers whose first may not pass the second. */
export const DIFFICULTY_PAIRS = [
  ['reinforcements.threatDown.0', 'reinforcements.threatDown.1'],
  ['reinforcements.extra.0', 'reinforcements.extra.1'],
] as const satisfies readonly (readonly [DifficultyKey, DifficultyKey])[];

const within = ({ min, max, step }: Limits): z.ZodNumber => (step >= 1 ? z.int().min(min).max(max) : z.number().min(min).max(max));

const sumOf = (numbers: DifficultyNumbers, group: string): number =>
  DIFFICULTY_KEYS.filter((key) => key.startsWith(group)).reduce((sum, key) => sum + numbers[key], 0);

const numbersSchema = z
  .strictObject({
    ...(Object.fromEntries(DIFFICULTY_KEYS.map((key) => [key, within(DIFFICULTY_LIMITS[key])])) as Record<DifficultyKey, z.ZodNumber>),
    // Settings published before v0.125.0 did not count pickups, and stay as they were.
    'pilot.weights.pickups': within(WEIGHT).default(0),
  })
  .refine((n) => DIFFICULTY_PAIRS.every(([low, high]) => n[low] <= n[high]), 'a pair of numbers runs backwards')
  .refine((n) => sumOf(n, 'pilot.weights.') > 0 && sumOf(n, 'threat.weights.') > 0, 'every weight of a group is 0');

export const difficultySettingsSchema = z.object({ version: z.literal(1), numbers: numbersSchema });
export type DifficultySettings = z.infer<typeof difficultySettingsSchema>;

/** GET /difficulty, what every player gets, and POST /admin/difficulty, to publish it; null is the game's own file. */
export const currentDifficultySchema = z.object({ settings: difficultySettingsSchema.nullable() });
