/**
 * What beta testers send while they play: problem reports from the pause
 * window and short surveys after some hours of play. One source for the
 * questions, so the game never asks what the server refuses.
 */
import * as z from 'zod';
import bossesJson from '../data/bosses.json' with { type: 'json' };
import progressionJson from '../data/progression.json' with { type: 'json' };
import { BETA_SKILL_MAX } from './beta-contract.ts';
import { gameModeSchema } from './leaderboard-contract.ts';
import { uploadsUrlSchema } from './uploads-url.ts';
import { OWN_SHIP, TEST_SHIP_COUNTS, TEST_SHIP_MAX, type TestShipCount } from './test-ships.ts';
import { VISUAL_STYLE_IDS } from './visual-styles.ts';

/** The answer to anything sent here. */
export const okSchema = z.object({ ok: z.literal(true) });

export const REPORT_KINDS = ['broken', 'unfair', 'text', 'idea'] as const;
/** The modes of the leaderboard, and the seasonal event. */
const REPORT_MODES = [...gameModeSchema.options, 'santa'] as const;
export const REPORT_TEXT_MIN = 10;
export const REPORT_TEXT_MAX = 1000;
/** The most reports one tester sends within a day. */
export const REPORTS_PER_DAY = 20;
export const REPORT_STATUSES = ['open', 'done'] as const;
export const REPORT_LIST_MAX = 100;

/** Where the tester was; the game fills it in and shows it before sending. */
const reportPlaceSchema = z.object({
  mode: z.enum(REPORT_MODES),
  level: z.int().min(1).max(100_000),
  score: z.int().min(0),
  playTimeS: z.int().min(0),
  practice: z.boolean(),
  /** The level of a test ship; absent with the own ship. */
  testShip: z.int().min(1).max(TEST_SHIP_MAX).optional(),
  style: z.enum(VISUAL_STYLE_IDS),
  version: z.string().min(1).max(20),
  screen: z.string().regex(/^\d{1,5}x\d{1,5}$/),
  browser: z.string().max(200),
});
export type ReportPlace = z.infer<typeof reportPlaceSchema>;

/** POST /me/reports */
export const reportSchema = z.object({
  kind: z.enum(REPORT_KINDS),
  text: z.string().trim().min(REPORT_TEXT_MIN).max(REPORT_TEXT_MAX),
  place: reportPlaceSchema,
});
export type TesterReport = z.infer<typeof reportSchema>;

/** GET /admin/reports?status= */
export const reportListSchema = z.object({
  reports: z.array(
    reportSchema.extend({ id: z.string(), nickname: z.string().nullable(), status: z.enum(REPORT_STATUSES), createdAt: z.int() }),
  ),
  open: z.int(),
});
export type ReportListing = z.infer<typeof reportListSchema>;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/** POST /admin/reports/:id */
export const reportStatusSchema = z.object({
  status: z.enum(REPORT_STATUSES),
  /** Game version that resolved the report (used for the reporter's inbox message). */
  version: z.string().trim().min(1).max(20).optional(),
  /** Deployment time in UTC epoch ms (defaults to now on the Worker). */
  deployedAt: z.int().nonnegative().optional(),
});

export interface SurveyQuestion {
  readonly id: string;
  /** None for a question that is answered in the tester's own words. */
  readonly choices: readonly string[];
  /** The choices after which the tester may also write a line. */
  readonly textAfter: readonly string[];
}

export interface Survey {
  readonly id: string;
  /** Hours of play as a tester after which it is asked. */
  readonly hours: number;
  readonly questions: readonly SurveyQuestion[];
}

const ask = (id: string, choices: readonly string[], textAfter: readonly string[] = []): SurveyQuestion => ({ id, choices, textAfter });

const inWords = (id: string): SurveyQuestion => ask(id, []);

const DIFFICULTY = ['far-too-easy', 'easy', 'right', 'hard', 'far-too-hard'];
// Choices that name a thing of the game are the keys of its name.
const COLLECTED = ['greenStar', 'blueStar', 'purpleStar', 'redRocket', 'azureBomb'].map((item) => `item.${item}`);
const MISSIONS = ['killAll', 'hunt', 'survive', 'waves', 'bosses'].map((mission) => `mission.${mission}`);
const STYLES = VISUAL_STYLE_IDS.map((style) => `settings.style.${style}`);
const BOSSES = bossesJson.bosses.map(({ id }) => `boss.${id}`);

export const SURVEYS: readonly Survey[] = [
  {
    id: 'first-flight',
    hours: 1,
    questions: [
      ask('start', ['yes', 'later', 'no']),
      ask('steering', ['far-too-slippery', 'slippery', 'right', 'stiff', 'far-too-stiff']),
      ask('controls', ['1', '2', '3', '4', '5']),
      ask('readable', ['yes', 'mostly', 'no']),
      ask('broken', ['no', 'yes'], ['yes']),
      ask('goOn', ['yes', 'maybe', 'no'], ['maybe', 'no']),
    ],
  },
  {
    id: 'weapons',
    hours: 6,
    questions: [
      ask('campaign', DIFFICULTY),
      ask('stuck', ['1-15', '16-30', '31-45', '46-60', '61-75', 'nowhere']),
      ask('helps', COLLECTED),
      ask('ignored', ['none', ...COLLECTED], COLLECTED),
      ask('blaster', ['too-weak', 'right', 'too-strong']),
      ask('hits', ['always', 'mostly', 'rarely']),
    ],
  },
  {
    id: 'bosses',
    hours: 12,
    questions: [
      ask('hardest', BOSSES),
      ask('unfair', ['none', ...BOSSES], BOSSES),
      ask('warnings', ['always', 'mostly', 'rarely']),
      ask('annoying', ['rammer', 'shooter', 'beamShooter', 'destroyer'].map((family) => `enemy.family.${family}`)),
      ask('smooth', ['always', 'sometimes', 'often']),
      ask('sounds', ['1', '2', '3', '4', '5']),
    ],
  },
  {
    id: 'survival',
    hours: 24,
    questions: [
      ask('hard', [...DIFFICULTY, 'not-played']),
      ask('fits', ['yes', 'same', 'no', 'unsure']),
      ask('reinforcements', ['exciting', 'same', 'unfair', 'not-seen']),
      ask('favourite', [...MISSIONS, 'none']),
      ask('least', [...MISSIONS, 'none']),
      ask('ended', ['mistake', 'luck', 'unfair', 'not-played'], ['unfair']),
    ],
  },
  {
    id: 'staying',
    hours: 48,
    questions: [
      ask('keeps', ['scores', 'upgrades', 'badges', 'levels', 'other'], ['other']),
      inWords('boring'),
      ask('style', STYLES, STYLES),
      ask('unused', ['hangar', 'profile', 'boards', 'saves', 'santa', 'none']),
      ask('mode', ['homeTeam', 'team', 'lemnet', 'lemnetHomeTeam', 'lemnetTeam', 'none']),
      ask('recommend', Array.from({ length: 11 }, (_, points) => String(points))),
    ],
  },
  {
    id: 'last-word',
    hours: 100,
    questions: [inWords('change'), inWords('keep'), ask('whole', DIFFICULTY), ask('pace', ['too-slow', 'right', 'too-fast'])],
  },
];

export const SURVEY_TEXT_MAX = 500;
const answerSchema = z.object({ choice: z.string().max(40), text: z.string().trim().max(SURVEY_TEXT_MAX).optional() });

/** POST /me/surveys/:id */
export const surveyAnswersSchema = z.object({ answers: z.record(z.string().max(40), answerSchema) });
export type SurveyAnswers = z.infer<typeof surveyAnswersSchema>['answers'];

/** GET /me/surveys: the survey to ask now, or none, and the latest one reached, whose pictures are wished for. */
export const surveyDueSchema = z.object({ due: z.string().nullable(), stage: z.string().nullable().default(null) });

export const surveyOf = (id: string): Survey | null => SURVEYS.find((survey) => survey.id === id) ?? null;

/** Every question answered once: with one of its choices, and a line only where one may be written, or in words. */
export function fitsSurvey(survey: Survey, answers: SurveyAnswers): boolean {
  if (Object.keys(answers).length !== survey.questions.length) return false;
  return survey.questions.every((question) => {
    const answer = answers[question.id];
    if (answer === undefined) return false;
    if (question.choices.length === 0) return answer.choice === '' && answer.text !== undefined && answer.text !== '';
    if (!question.choices.includes(answer.choice)) return false;
    return answer.text === undefined || answer.text === '' || question.textAfter.includes(answer.choice);
  });
}

/** The first survey reached by the hours played and not yet answered. */
export const dueSurvey = (playedS: number, answered: ReadonlySet<string>): Survey | null =>
  SURVEYS.find((survey) => playedS >= survey.hours * 3600 && !answered.has(survey.id)) ?? null;

/** The latest survey reached by the hours played. */
export const stageOf = (playedS: number): Survey | null => SURVEYS.findLast((survey) => playedS >= survey.hours * 3600) ?? null;

/** GET /admin/surveys/:id: how often each choice was picked, and the lines, without names. */
export const surveyResultsSchema = z.object({
  answered: z.int(),
  questions: z.array(z.object({ id: z.string(), counts: z.record(z.string(), z.int()), texts: z.array(z.string()) })),
});
export type SurveyResults = z.infer<typeof surveyResultsSchema>;

export function tally(survey: Survey, all: readonly SurveyAnswers[]): SurveyResults {
  return {
    answered: all.length,
    questions: survey.questions.map(({ id, choices }) => ({
      id,
      counts: Object.fromEntries(choices.map((choice) => [choice, all.filter((answers) => answers[id]?.choice === choice).length])),
      texts: all.map((answers) => answers[id]?.text ?? '').filter((text) => text !== ''),
    })),
  };
}

/** Levels of Survival a tester clears before the game knows how well they play. */
const SKILL_LEVELS = 3;

/**
 * The skill from 1 to 5, on the scale of the application: the form of the
 * player (docs/game-design-spec.md, section 13.3) in five equal steps. Null
 * until enough levels of Survival are cleared.
 */
export function skillOf(form: number | null, level: number | null): number | null {
  if (form === null || level === null || level < progressionJson.endless.startLevel + SKILL_LEVELS) return null;
  return Math.max(1, Math.ceil(form * BETA_SKILL_MAX));
}

/** POST /admin/testers/:id/uploads: the tester's shared folder; null takes it away. */
export const testerUploadsSchema = z.object({ url: uploadsUrlSchema.nullable() });

const shipCounts = Object.fromEntries(TEST_SHIP_COUNTS.map((count) => [count, z.int().min(0)])) as Record<TestShipCount, z.ZodInt>;

/** GET /admin/testers: the team, most play time first. */
export const testerTeamSchema = z.object({
  testers: z.array(
    z.object({
      id: z.string(),
      nickname: z.string().nullable(),
      since: z.int(),
      playedS: z.int(),
      shots: z.int(),
      hits: z.int(),
      bestLevel: z.int(),
      surveys: z.int(),
      reports: z.int(),
      skill: z.int().min(1).max(BETA_SKILL_MAX).nullable(),
      /** What the tester said in the application. */
      claimed: z.int().min(1).max(BETA_SKILL_MAX).nullable(),
      /** Survival by the ship flown, `OWN_SHIP` first; only ships that were flown. */
      ships: z.array(z.object({ level: z.int().min(OWN_SHIP).max(TEST_SHIP_MAX), ...shipCounts })).default([]),
      uploads: uploadsUrlSchema.nullable().default(null),
    }),
  ),
});
export type TesterTeam = z.infer<typeof testerTeamSchema>;
