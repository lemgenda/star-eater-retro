/**
 * Statistics, daily streak and achievements wire formats
 * (docs/accounts-design.md, Section 8, phase G). Shared by the game and
 * the Worker: the stat families and their plausibility rates, the
 * achievement definitions from data/achievements.json, and the requests.
 */
import * as z from 'zod';
import achievementsJson from '../data/achievements.json' with { type: 'json' };
import { gameModeSchema } from './leaderboard-contract.ts';
import { TEST_SHIP_COUNTS, TEST_SHIPS, testShipKey } from './test-ships.ts';

/** What can destroy an enemy; the single list for the game's kill events and the stat keys. */
export const KILL_CAUSES = ['starPower', 'purpleStar', 'ionPulse', 'shield', 'starBlaster', 'noseBeam'] as const;
export type KillCause = (typeof KILL_CAUSES)[number];

const NAME = /^[a-zA-Z][a-zA-Z0-9]{0,31}$/u;

interface StatFamily {
  /** Most this stat can grow per second of active play. */
  readonly rate: number;
  /** Fixed key, or a prefix followed by a name (a collectable kind or boss id). */
  readonly key: string;
  readonly named: boolean;
}

/**
 * Every stat the Worker accepts. Sums only; the plausibility bound for a
 * delta is `rate * (activeS + STAT_BURST_S)`.
 */
const STAT_FAMILIES: readonly StatFamily[] = [
  { key: 'kills.total', rate: 30, named: false },
  ...KILL_CAUSES.map((c) => ({ key: `kills.${c}`, rate: 30, named: false })),
  { key: 'shots.starBlaster', rate: 15, named: false },
  { key: 'hits.starBlaster', rate: 15, named: false },
  { key: 'energy.noseBeam', rate: 20, named: false },
  { key: 'skills.ionPulse', rate: 1, named: false },
  { key: 'skills.starPowerSeconds', rate: 1, named: false },
  { key: 'damage.taken', rate: 2000, named: false },
  { key: 'deaths', rate: 1, named: false },
  { key: 'levels.cleared', rate: 1, named: false },
  { key: 'sectors.cleared', rate: 1, named: false },
  { key: 'sectors.flawless', rate: 1, named: false },
  { key: 'wins.campaign', rate: 1, named: false },
  { key: 'pickups', rate: 5, named: true },
  { key: 'bosses', rate: 1, named: true },
  // Per mode (audit finding S-06): `<mode>.<family>.<kind>`, so Campaign and
  // Endless can be told apart. The unprefixed families above stay, for the
  // achievements and for game versions that send only them.
  ...gameModeSchema.options.flatMap((mode) => [
    { key: `${mode}.pickups`, rate: 5, named: true },
    { key: `${mode}.spawns`, rate: 5, named: true },
    { key: `${mode}.expired`, rate: 5, named: true },
    { key: `${mode}.removed`, rate: 10, named: true },
  ]),
  { key: 'endless.perks', rate: 1, named: true },
  // Survival of beta testers by the level of their ship.
  ...TEST_SHIPS.flatMap((level) => TEST_SHIP_COUNTS.map((count) => ({ key: testShipKey(level, count), rate: 1, named: false }))),
];

/** The per-mode stat key of a collectable event (`spawns`, `pickups`, `expired` or `removed`). */
export const modeStatKey = (mode: z.infer<typeof gameModeSchema>, family: 'spawns' | 'pickups' | 'expired' | 'removed', kind: string): string =>
  `${mode}.${family}.${kind}`;

/** Active time is added by the Worker from `activeS`, never sent as a delta. */
export const ACTIVE_TIME_KEY = 'time.active';
/** Slack for events that land just before a flush. */
export const STAT_BURST_S = 5;
/** Keys in one report: the per-mode families can add four keys per collectable kind. */
const STAT_DELTA_KEYS_MAX = 160;
const STAT_VALUE_MAX = 1_000_000_000;

/** The rate for a stat key, or null when the Worker does not accept it. */
export function statRate(key: string): number | null {
  for (const family of STAT_FAMILIES) {
    if (!family.named && key === family.key) return family.rate;
    if (family.named && key.startsWith(`${family.key}.`) && NAME.test(key.slice(family.key.length + 1))) return family.rate;
  }
  return null;
}

/** POST /me/stats: what one page session added since its last report. */
export const statsReportSchema = z.object({
  /** One id per page load; play sessions are measured by it. */
  sessionId: z.uuid(),
  /** Seconds of active play since the last report. */
  activeS: z.int().min(0).max(3600),
  deltas: z
    .record(z.string().max(48), z.int().min(0).max(STAT_VALUE_MAX))
    .refine((d) => Object.keys(d).length <= STAT_DELTA_KEYS_MAX, { error: 'too many stats' })
    .refine((d) => Object.keys(d).every((k) => statRate(k) !== null), { error: 'unknown stat' }),
});
export type StatsReport = z.infer<typeof statsReportSchema>;

const conditionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('stat'), key: z.string(), atLeast: z.int().min(1) }),
  z.object({ type: z.literal('ratio'), hits: z.string(), shots: z.string(), atLeast: z.number().gt(0).max(1), minShots: z.int().min(1) }),
  z.object({ type: z.literal('streak'), atLeast: z.int().min(1) }),
  z.object({ type: z.literal('session'), atLeastS: z.int().min(1) }),
  z.object({ type: z.literal('tokens'), save: z.int().min(0), load: z.int().min(0) }),
  z.object({ type: z.literal('tester') }),
]);
export type AchievementCondition = z.infer<typeof conditionSchema>;

const achievementDefSchema = z.object({
  id: z.string().regex(NAME),
  icon: z.string().regex(/^achievement-[a-z-]+$/u),
  hidden: z.boolean(),
  condition: conditionSchema,
});
export type AchievementDef = z.infer<typeof achievementDefSchema>;

const achievementsFileSchema = z.object({
  achievements: z
    .array(achievementDefSchema)
    .refine((l) => new Set(l.map((a) => a.id)).size === l.length, { error: 'duplicate achievement' })
    .refine((l) => new Set(l.map((a) => a.icon)).size === l.length, { error: 'duplicate achievement icon' })
    .refine((l) => l.every((a) => a.condition.type !== 'stat' || statRate(a.condition.key) !== null), {
      error: 'achievement on an unknown stat',
    }),
});

/** The validated achievement list; a bad data file fails at load, in tests and in the Worker. */
export const ACHIEVEMENTS: readonly AchievementDef[] = achievementsFileSchema.parse(achievementsJson).achievements;
export const SHOWCASE_MAX = 3;

const streakSchema = z.object({ current: z.int().min(0), best: z.int().min(0) });
export type Streak = z.infer<typeof streakSchema>;

const earnedSchema = z.object({ id: z.string(), earnedAt: z.int(), showcased: z.boolean() });
export type Earned = z.infer<typeof earnedSchema>;

/** POST /me/stats answers the achievements this report earned, and whether the test ships of a tester are open. */
export const statsReportResultSchema = z.object({ earned: z.array(z.string()), testShips: z.boolean().default(false) });
export type StatsReportResult = z.infer<typeof statsReportResultSchema>;

/** GET /me/stats: the account's own statistics page. */
export const myStatsSchema = z.object({
  stats: z.record(z.string(), z.int()),
  streak: streakSchema,
  longestSessionS: z.int().min(0),
  achievements: z.array(earnedSchema),
});
export type MyStats = z.infer<typeof myStatsSchema>;

/** PUT /me/achievements/showcase: up to 3 earned badges for the profile. */
export const showcaseSchema = z.object({
  ids: z
    .array(z.string())
    .max(SHOWCASE_MAX)
    .refine((ids) => new Set(ids).size === ids.length, { error: 'duplicate badge' }),
});

/** The public part of the statistics, shown on a public profile. */
export const publicStatsSchema = z.object({
  kills: z.int(),
  activeS: z.int(),
  bosses: z.int(),
  streak: streakSchema,
  badges: z.array(z.string()),
});
export type PublicStats = z.infer<typeof publicStatsSchema>;

/** Streak days use one time zone for everyone (decision 8). */
export const STREAK_TIME_ZONE = 'Europe/Zagreb';
