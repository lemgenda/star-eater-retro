/**
 * Accounts contract shared by the game client and the Worker
 * (docs/accounts-design.md). One source for input rules, roles, tiers and
 * rights, so the client never offers what the server will refuse.
 * Free of DOM and Worker APIs.
 */
import * as z from 'zod';
import { accountTokensSchema } from './account-tokens.ts';
import { LOCALES } from './locales.ts';
import { AGE_GROUPS, GENDERS } from './player-about.ts';
import { customColourSchema, shipBaseSchema, shipDecalSchema } from './ship-colours.ts';
import { weaponColoursSchema, weaponEffectsSchema } from './weapon-loadout.ts';
import { myStatsSchema, publicStatsSchema } from './stats-contract.ts';
import { COUNTRY_CODES } from './countries.ts';
import { NAME_PATTERN } from './leaderboard-contract.ts';
import { campaignRewards, GIVEN_RANKS, type GivenRank } from './pilot-rank.ts';
import { isStaffRole, ROLES, type Role } from './roles.ts';
import { passwordProofSchema, passwordSaltSchema } from './password-proof.ts';
import { DEFAULT_VISUAL_STYLE, VISUAL_STYLE_IDS, type VisualStyleId } from './visual-styles.ts';
import { CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS, FUTURISTIC_SHIP_DESIGN_IDS, MODERN_SHIP_DESIGN_IDS } from './ship-designs.ts';
import { uploadsUrlSchema } from './uploads-url.ts';

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Login, setup and reset links (design Section 3). */
export const EMAIL_LINK_TTL_MS = 15 * MINUTE_MS;
/** The setup session after the first link: long enough to fill the form. */
export const SETUP_SESSION_TTL_MS = 15 * MINUTE_MS;
/** Full sessions slide: each use extends them to this from now. */
export const SESSION_TTL_MS = 30 * DAY_MS;
/** Nickname changes (decision 10) and reservations (Section 13). */
export const NICKNAME_CHANGE_INTERVAL_MS = 30 * DAY_MS;
export const NICKNAME_RESERVATION_MS = 30 * DAY_MS;

const EMAIL_MAX = 254;
const NICKNAME_MIN = 3;
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;

/** Trimmed, lower-cased; the server hashes this form for lookups. */
export const emailSchema = z
  .string()
  .transform((s) => s.trim().toLowerCase())
  .pipe(z.email().max(EMAIL_MAX));

/** The leaderboard name rules, at least 3 characters for accounts. */
export const nicknameSchema = z
  .string()
  .transform((s) => s.trim().replace(/\s+/g, ' '))
  .pipe(z.string().min(NICKNAME_MIN).regex(NAME_PATTERN));

/**
 * Length only, no composition rules (NIST SP 800-63B). Checked in the
 * browser with the breach check, since the Worker only sees the proof.
 */
export const passwordSchema = z.string().min(PASSWORD_MIN).max(PASSWORD_MAX);

const roleSchema = z.enum(ROLES);

export const ACCOUNT_STATUSES = ['pending', 'active', 'banned', 'deleted'] as const;

export type ConsentKind = 'signup-link' | 'terms' | 'privacy' | 'age-16';

export type EmailTokenPurpose = 'setup' | 'login' | 'reset' | 'email-change';

/**
 * What a player is to the rights table. Tourists have no account; Pilot
 * and Ace share the `player` role and differ by progress, or by the rank
 * staff gave by hand (design Section 5).
 */
export const TIERS = ['tourist', 'pilot', 'ace', 'moderator', 'admin'] as const;
export type Tier = (typeof TIERS)[number];

export interface AccountFacts {
  readonly role: Role;
  readonly endlessUnlocked: boolean;
  readonly givenRank: GivenRank | null;
}

export function tierOf(account: AccountFacts | null): Tier {
  if (account === null) return 'tourist';
  if (isStaffRole(account.role)) return account.role;
  if (account.role === 'tester') return 'ace';
  return campaignRewards(account.givenRank, account.endlessUnlocked) ? 'ace' : 'pilot';
}

/** The rank staff gave by hand; null is the earned one. Added in v0.80.0: a Worker that predates it reads as none. */
const givenRankSchema = z.enum(GIVEN_RANKS).nullable();

export const RIGHTS = [
  'playCampaign',
  'playEndless',
  'cloudProgress',
  'shipBaseColour',
  'shipDecalColour',
  'campaignAutosave',
  'endlessAutosave',
  'saveTokens',
  'profile',
  'styleModern',
  'styleFuturistic',
  'moderate',
  'manageUsers',
  'sendResetToAny',
  'devTools',
] as const;
export type Right = (typeof RIGHTS)[number];

const PLAYER: readonly Right[] = ['playCampaign', 'playEndless', 'cloudProgress', 'shipBaseColour', 'shipDecalColour', 'campaignAutosave', 'profile', 'styleModern'];
const ACE: readonly Right[] = [...PLAYER, 'shipDecalColour', 'endlessAutosave', 'saveTokens', 'styleFuturistic'];
const MODERATOR: readonly Right[] = [...ACE, 'moderate'];

/** The rights table of design Section 5. */
const TIER_RIGHTS: Readonly<Record<Tier, ReadonlySet<Right>>> = {
  tourist: new Set(['playCampaign']),
  pilot: new Set(PLAYER),
  ace: new Set(ACE),
  moderator: new Set(MODERATOR),
  admin: new Set(RIGHTS),
};

export const can = (tier: Tier, right: Right): boolean => TIER_RIGHTS[tier].has(right);

/** The right each presentation style needs; null is open to everyone, signed out included (D-01, D-14). */
const STYLE_RIGHTS = {
  retro: null,
  modern: 'styleModern',
  futuristic: 'styleFuturistic',
} as const satisfies Record<VisualStyleId, Right | null>;

export const canUseStyle = (tier: Tier, style: VisualStyleId): boolean => {
  const right = STYLE_RIGHTS[style];
  return right === null || can(tier, right);
};

/** The styles `tier` may use, in display order. */
export const stylesFor = (tier: Tier): VisualStyleId[] => VISUAL_STYLE_IDS.filter((style) => canUseStyle(tier, style));

/**
 * The style `tier` sees when it asks for `wanted`: `wanted` itself when
 * permitted, else the highest style it may use (D-14).
 */
export function permittedStyle(tier: Tier, wanted: VisualStyleId): VisualStyleId {
  if (canUseStyle(tier, wanted)) return wanted;
  return stylesFor(tier).at(-1) ?? DEFAULT_VISUAL_STYLE;
}

/** Version of the sign-up consent texts recorded with each consent row. */
export const CONSENT_VERSION = '2026-12-11';

const localeSchema = z.enum(LOCALES);

/** POST /auth/register: the email and the two required confirmations. */
export const registerRequestSchema = z.object({
  email: emailSchema,
  consent: z.literal(true),
  age16: z.literal(true),
  locale: localeSchema,
});

/** POST /auth/forgot and the "email me a sign-in link" request. */
export const emailRequestSchema = z.object({ email: emailSchema, locale: localeSchema });

const linkSecret = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

/** POST /auth/link: a setup or login link from an email. */
export const linkRequestSchema = z.object({ purpose: z.enum(['setup', 'login']), token: linkSecret });

/** POST /auth/setup: first-time account details (design Section 4.2). */
export const setupRequestSchema = z.object({
  /** Required only for accounts an admin invited, which have no sign-up consents yet. */
  consent: z.literal(true).optional(),
  age16: z.literal(true).optional(),
  nickname: nicknameSchema,
  password: passwordProofSchema,
  locale: localeSchema,
  public: z.boolean(),
});

export const loginRequestSchema = z.object({ email: emailSchema, password: passwordProofSchema });

export const resetRequestSchema = z.object({ token: linkSecret, password: passwordProofSchema });

/**
 * POST /auth/salt: the account's password salt, found by email (sign-in),
 * by reset link, or by the current session. An unknown email gets a stable
 * made-up salt, so the answer does not reveal which addresses exist.
 */
export const saltRequestSchema = z.object({ email: emailSchema.optional(), token: linkSecret.optional() });
export const saltSchema = z.object({ salt: passwordSaltSchema });

export const logoutRequestSchema = z.object({ everywhere: z.boolean() });

/** What the client should show next after an auth step. */
export const nextStepSchema = z.object({
  next: z.enum(['checkEmail', 'setup', 'login', 'signedIn', 'signedOut']),
  /** With `setup`: the account was invited and must still give the sign-up consents. */
  needsConsent: z.boolean().optional(),
  /** With `setup`: the nickname held for an accepted beta tester. */
  nickname: z.string().optional(),
});

/** GET /me and the body of a successful sign-in. */
export const meSchema = z.object({
  /** Stays the same when the nickname changes. Absent from a Worker before v0.120.0. */
  id: z.string().optional(),
  nickname: z.string(),
  role: roleSchema,
  tier: z.enum(TIERS),
  rights: z.array(z.enum(RIGHTS)),
  locale: localeSchema,
  givenRank: givenRankSchema.default(null),
  /** The player became a beta tester and has not seen it in the game yet. */
  testerNotice: z.boolean().default(false),
  /** A beta tester with enough hours of play may set the level of the ship (shared/test-ships.ts). */
  testShips: z.boolean().default(false),
  /** The folder of a beta tester for screenshots and recordings; null for everybody else. */
  uploads: uploadsUrlSchema.nullable().default(null),
});

export type Me = z.infer<typeof meSchema>;
export type NextStep = z.infer<typeof nextStepSchema>['next'];

/** Largest avatar seed: avatars are generated from a 32-bit seed (decision 7). */
export const AVATAR_SEED_MAX = 0xffff_ffff;
const avatarSeedSchema = z.int().min(0).max(AVATAR_SEED_MAX);

/** On the profile "I would rather not say" is no answer at all. */
const ageGroupSchema = z.enum(AGE_GROUPS).nullable();
const genderSchema = z.enum(GENDERS).exclude(['unsaid']).nullable();

/** GET /me/profile: the owner's own account and profile (design Section 9). */
export const profileSchema = z.object({
  nickname: z.string(),
  email: z.string(),
  tier: z.enum(TIERS),
  avatarSeed: avatarSeedSchema,
  country: z.enum(COUNTRY_CODES).nullable(),
  locale: localeSchema,
  public: z.boolean(),
  joinedAt: z.int(),
  /** When the nickname may change next; null when it may change now. */
  nicknameChangeAt: z.int().nullable(),
  /** Ship colours from the curated palette; null is the gold ship and no decal. */
  shipBase: shipBaseSchema,
  shipDecal: shipDecalSchema,
  /**
   * A custom `#rrggbb` colour from the free picker, which wins over the
   * palette id. Added in v0.38.0: optional, so a Worker that predates it
   * reads as none, and an older game ignores it.
   */
  shipBaseCustom: customColourSchema.nullable().default(null),
  shipDecalCustom: customColourSchema.nullable().default(null),
  /**
   * The chosen presentation style (D-14); null is no choice, so the
   * device setting applies. Added in v0.47.0: optional for the same
   * reason as the custom colours. The Worker drops an unknown id.
   */
  visualStyle: z.enum(VISUAL_STYLE_IDS).nullable().default(null),
  /** Fixed PNG sprite-sheet design used only by the Futuristic ship renderer. */
  futuristicDesign: z.enum(CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS).nullable().default(null),
  /** The ship of Modern; null is the default. Added in v0.70.0, optional like the above. */
  modernDesign: z.enum(MODERN_SHIP_DESIGN_IDS).nullable().default(null),
  /** Weapon colours (Modern) and effects (Futuristic); null is no choice. Added in v0.59.0, optional like the above. */
  weaponColours: weaponColoursSchema.nullable().default(null),
  weaponEffects: weaponEffectsSchema.nullable().default(null),
  /** Every token the account holds, for the Footlocker. Added in v0.94.0, optional like the above. */
  tokens: accountTokensSchema.nullable().default(null),
  /** Both optional, and others see them only with `showAbout` on a public profile. Added in v0.118.0, optional like the above. */
  ageGroup: ageGroupSchema.default(null),
  gender: genderSchema.default(null),
  showAbout: z.boolean().default(false),
  /** Whether a new pilot portrait takes them. */
  portraitAbout: z.boolean().default(false),
});

/** PATCH /me/profile: any subset of the editable fields. */
export const profileUpdateSchema = z
  .object({
    nickname: nicknameSchema,
    avatarSeed: avatarSeedSchema,
    country: z.enum(COUNTRY_CODES).nullable(),
    locale: localeSchema,
    public: z.boolean(),
    shipBase: shipBaseSchema,
    shipDecal: shipDecalSchema,
    /** A custom colour wins over `shipBase` / `shipDecal` sent with it; null clears it. */
    shipBaseCustom: customColourSchema.nullable(),
    shipDecalCustom: customColourSchema.nullable(),
    /** Checked against the tier: a style above it is refused (403). */
    visualStyle: z.enum(VISUAL_STYLE_IDS).nullable(),
    futuristicDesign: z.enum(FUTURISTIC_SHIP_DESIGN_IDS).nullable(),
    modernDesign: z.enum(MODERN_SHIP_DESIGN_IDS).nullable(),
    weaponColours: weaponColoursSchema.nullable(),
    weaponEffects: weaponEffectsSchema.nullable(),
    ageGroup: ageGroupSchema,
    gender: genderSchema,
    showAbout: z.boolean(),
    portraitAbout: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to change');

/** POST /me/password: the current password is required again. */
export const passwordChangeSchema = z.object({
  current: passwordProofSchema,
  next: passwordProofSchema,
});

/** POST /me/email: a confirmation link goes to the new address. */
export const emailChangeRequestSchema = z.object({
  email: emailSchema,
  password: passwordProofSchema,
  locale: localeSchema,
});

/** POST /auth/email-change: the link from the new address. */
export const emailChangeConfirmSchema = z.object({ token: linkSecret });

/** GET /me/sessions: signed-in devices; `id` is opaque and not the cookie. */
export const sessionListSchema = z.object({
  sessions: z.array(
    z.object({
      id: z.string(),
      userAgent: z.string().nullable(),
      createdAt: z.int(),
      lastSeen: z.int(),
      current: z.boolean(),
    }),
  ),
});

/** DELETE /me: the password confirms the deletion. */
export const deleteAccountSchema = z.object({ password: passwordProofSchema });

/** GET /profiles/:nickname: private profiles show only the nickname. */
export const publicProfileSchema = z.object({
  nickname: z.string(),
  public: z.boolean(),
  tier: z.enum(TIERS).nullable(),
  avatarSeed: avatarSeedSchema.nullable(),
  country: z.enum(COUNTRY_CODES).nullable(),
  joinedAt: z.int().nullable(),
  /** Null unless the player shows them. */
  ageGroup: ageGroupSchema.default(null),
  gender: genderSchema.default(null),
  /** Kills, play time, bosses, streak and shown badges; null on a private profile. */
  stats: publicStatsSchema.nullable(),
});

/** GET /admin/users/:id/profile: everything on a profile, whatever its player shows; admins only, and each look is logged. */
export const staffProfileSchema = publicProfileSchema.extend({
  /** What the player chose; the rest is filled in either way. */
  public: z.boolean(),
  locale: localeSchema,
  visualStyle: z.enum(VISUAL_STYLE_IDS).nullable(),
  mine: myStatsSchema,
  /** The player's portraits by style, as ids of pictures. */
  pictures: z.partialRecord(z.enum(VISUAL_STYLE_IDS), z.string()),
});

export type Profile = z.infer<typeof profileSchema>;
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;
export type SessionInfo = z.infer<typeof sessionListSchema>['sessions'][number];
export type PublicProfile = z.infer<typeof publicProfileSchema>;
export type StaffProfile = z.infer<typeof staffProfileSchema>;

/** Ban reasons are shown to the player, so they stay short and plain. */
const BAN_REASON_MAX = 200;
/** Longest timed ban; longer means permanent. */
const BAN_DAYS_MAX = 365;

/** GET /me/mfa: the staff second factor (decision 6). */
export const mfaStatusSchema = z.object({
  state: z.enum(['none', 'pending', 'enrolled']),
  /** This session passed the second factor. */
  verified: z.boolean(),
});

/** POST /me/mfa/enrol: the password again; answers the secret to add to an app. */
export const mfaEnrolRequestSchema = z.object({ password: passwordProofSchema });
export const mfaEnrolSchema = z.object({ secret: z.string(), uri: z.string() });

/** POST /me/mfa/confirm and /me/mfa/verify: a 6-digit code or a recovery code. */
export const mfaCodeSchema = z.union([
  z.object({ code: z.string().regex(/^\d{6}$/) }),
  z.object({ recoveryCode: z.string().min(8).max(32) }),
]);
export const recoveryCodesSchema = z.object({ recoveryCodes: z.array(z.string()) });

const isoTime = z.int();

/** One row of the staff user search. */
const staffUserSchema = z.object({
  id: z.string(),
  nickname: z.string().nullable(),
  role: roleSchema,
  tier: z.enum(TIERS),
  givenRank: givenRankSchema.default(null),
  status: z.enum(ACCOUNT_STATUSES),
  createdAt: isoTime,
});

export const staffUserListSchema = z.object({ users: z.array(staffUserSchema) });

/** GET /admin/users/:id */
export const staffUserDetailSchema = staffUserSchema.extend({
  /** Shown to admins only. */
  email: z.string().nullable(),
  /** The tokens the player holds, for admins only. Added in v0.96.0: a Worker that predates it sends none. */
  tokens: accountTokensSchema.nullable().default(null),
  ban: z.object({ reason: z.string(), createdAt: isoTime, expiresAt: isoTime.nullable() }).nullable(),
  bans: z.array(
    z.object({ reason: z.string(), by: z.string().nullable(), createdAt: isoTime, expiresAt: isoTime.nullable(), liftedAt: isoTime.nullable() }),
  ),
  scores: z.array(
    z.object({
      id: z.int(),
      name: z.string(),
      score: z.int(),
      level: z.int(),
      mode: z.enum(['campaign', 'endless']),
      hidden: z.int(),
      createdAt: isoTime,
    }),
  ),
});

/** POST /admin/users/:id/ban: no `days` means a permanent ban. */
export const banRequestSchema = z.object({
  reason: z.string().trim().min(3).max(BAN_REASON_MAX),
  days: z.int().min(1).max(BAN_DAYS_MAX).nullable(),
});

export const hideScoreRequestSchema = z.object({ hidden: z.boolean() });
export const roleChangeSchema = z.object({ role: roleSchema });
/** PUT /admin/users/:id/rank: null brings the earned rank back. */
export const rankChangeSchema = z.object({ rank: givenRankSchema });
export const inviteRequestSchema = z.object({ email: emailSchema, locale: localeSchema });

/** GET /admin/audit */
export const auditListSchema = z.object({
  entries: z.array(
    z.object({
      action: z.string(),
      actor: z.string().nullable(),
      target: z.string().nullable(),
      detail: z.string().nullable(),
      createdAt: isoTime,
    }),
  ),
});

export type MfaStatus = z.infer<typeof mfaStatusSchema>;
export type StaffUser = z.infer<typeof staffUserSchema>;
export type StaffUserDetail = z.infer<typeof staffUserDetailSchema>;
export type AuditEntry = z.infer<typeof auditListSchema>['entries'][number];
