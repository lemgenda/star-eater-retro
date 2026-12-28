/**
 * The beta test, shared by the application page, the Staff tools and the
 * Worker (docs/implementation-plan.md, section 6). One source for the
 * choices of the form, so the page never offers what the server refuses.
 */
import * as z from 'zod';
import { emailSchema, nicknameSchema } from './accounts-contract.ts';
import { COUNTRY_CODES } from './countries.ts';
import { LOCALES } from './locales.ts';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** How long an applicant has to open the link in the first email. */
export const BETA_CONFIRM_MS = 24 * HOUR_MS;
/** How long a new tester has to choose a password. */
export const BETA_SETUP_MS = 7 * DAY_MS;
export const BETA_REJECTED_KEEP_MS = 30 * DAY_MS;
export const BETA_WAITING_KEEP_MS = 182 * DAY_MS;

/** Version of the privacy notice an applicant agreed to. */
export const BETA_CONSENT_VERSION = '2026-12-28';

export const AGE_GROUPS = ['18-24', '25-34', '35-44', '45-54', '55+'] as const;
export const GENDERS = ['woman', 'man', 'non-binary', 'unsaid'] as const;
export const BETA_DEVICES = ['windows', 'mac', 'linux', 'android', 'iphone', 'tablet'] as const;
export const BETA_BROWSERS = ['chrome', 'edge', 'firefox', 'safari', 'other'] as const;
export const BETA_CONTROLS = ['keyboard', 'touch', 'gamepad'] as const;
export const BETA_PLAYS = ['daily', 'weekly', 'monthly', 'rarely'] as const;
export const BETA_HOURS = ['1', '1-3', '3-6', '6+'] as const;
export const BETA_TESTED = ['no', 'some', 'often'] as const;
export const BETA_SKILL_MAX = 5;
export const BETA_GAMES_MAX = 200;
export const BETA_REASON_MAX = 500;

const some = <const T extends readonly [string, ...string[]]>(values: T) =>
  z
    .array(z.enum(values))
    .min(1)
    .max(values.length)
    .refine((picked) => new Set(picked).size === picked.length, 'Each choice once');

/** What the staff read about an applicant. */
const answersSchema = z.object({
  country: z.enum(COUNTRY_CODES),
  locale: z.enum(LOCALES),
  devices: some(BETA_DEVICES),
  browsers: some(BETA_BROWSERS),
  controls: some(BETA_CONTROLS),
  plays: z.enum(BETA_PLAYS),
  hours: z.enum(BETA_HOURS),
  skill: z.int().min(1).max(BETA_SKILL_MAX),
  tested: z.enum(BETA_TESTED),
  games: z.string().trim().max(BETA_GAMES_MAX),
  reason: z.string().trim().max(BETA_REASON_MAX),
});

/** POST /beta/applications */
export const betaApplySchema = answersSchema.extend({
  email: emailSchema,
  nickname: nicknameSchema,
  ageGroup: z.enum(AGE_GROUPS),
  gender: z.enum(GENDERS).nullable(),
  age18: z.literal(true),
  consent: z.literal(true),
  privacy: z.literal(true),
});
export type BetaApplication = z.infer<typeof betaApplySchema>;

const betaToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

/** POST /beta/applications/confirm: a nickname only when the first one was taken. */
export const betaConfirmSchema = z.object({ token: betaToken, nickname: nicknameSchema.optional() });
/** POST /beta/applications/withdraw */
export const betaWithdrawSchema = z.object({ token: betaToken });

/** What the page shows next. */
export const betaStepSchema = z.object({ next: z.enum(['checkEmail', 'received', 'nicknameTaken', 'withdrawn']) });
export type BetaStep = z.infer<typeof betaStepSchema>['next'];

export const BETA_STATUSES = ['unconfirmed', 'new', 'waiting', 'accepted', 'rejected'] as const;
export type BetaStatus = (typeof BETA_STATUSES)[number];
/** The lists in the Staff tools; an unconfirmed application is in none. */
export const BETA_LISTS = ['new', 'waiting', 'accepted', 'rejected'] as const;
export type BetaList = (typeof BETA_LISTS)[number];
/** The most applications one list shows; the oldest come first. */
export const BETA_LIST_MAX = 100;

const betaRowSchema = z.object({
  id: z.string(),
  nickname: z.string(),
  status: z.enum(BETA_LISTS),
  devices: z.array(z.enum(BETA_DEVICES)),
  skill: z.int(),
  hours: z.enum(BETA_HOURS),
  confirmedAt: z.int(),
});

/** GET /admin/beta?list= */
export const betaListSchema = z.object({ applications: z.array(betaRowSchema), counts: z.record(z.enum(BETA_LISTS), z.int()) });

/** GET /admin/beta/:id: age group and gender stay out until the decision. */
export const betaDetailSchema = betaRowSchema.extend(answersSchema.shape).extend({
  ageGroup: z.enum(AGE_GROUPS).nullable(),
  gender: z.enum(GENDERS).nullable(),
  /** The applicant has an account, so the answer brings no password link. */
  hasAccount: z.boolean(),
  /** The email with the decision went out; null before a decision. */
  mailed: z.boolean().nullable(),
});

/** POST /admin/beta/:id/decision */
export const BETA_DECISIONS = ['accept', 'wait', 'reject'] as const;
export const betaDecisionSchema = z.object({ decision: z.enum(BETA_DECISIONS) });

export type BetaDecision = (typeof BETA_DECISIONS)[number];
export type BetaRow = z.infer<typeof betaRowSchema>;
export type BetaDetail = z.infer<typeof betaDetailSchema>;
export type BetaListing = z.infer<typeof betaListSchema>;
