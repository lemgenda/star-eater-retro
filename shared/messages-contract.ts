/**
 * Role-targeted announcements and direct staff-to-player messages shown in
 * the player profile inbox (and pinned unread announcements on startup).
 */
import * as z from 'zod';
import type { Locale } from './locales.ts';
import { GIVEN_RANKS, type GivenRank } from './pilot-rank.ts';
import { ROLES, type Role } from './roles.ts';

export const MESSAGE_TITLE_MAX = 80;
export const MESSAGE_BODY_MAX = 1000;
export const MESSAGE_LIST_MAX = 50;
export const MESSAGE_RETENTION_DAYS = 7;
const MESSAGE_EXPIRES_MAX_DAYS = 365;

const MESSAGE_KINDS = ['announcement', 'direct'] as const;

export const TARGET_MATCHES = ['all', 'any'] as const;
export type TargetMatch = (typeof TARGET_MATCHES)[number];

const roleSchema = z.enum(ROLES);
const rankSchema = z.enum(GIVEN_RANKS);
const trimmed = (max: number) => z.string().trim().min(1).max(max);
const optionalTrimmed = (max: number) => z.string().trim().max(max).optional();

const inboxMessageSchema = z.object({
  id: z.uuid(),
  kind: z.enum(MESSAGE_KINDS),
  titleEn: z.string(),
  bodyEn: z.string(),
  titleHr: z.string(),
  bodyHr: z.string(),
  pinned: z.boolean(),
  read: z.boolean(),
  createdAt: z.int().nonnegative(),
  expiresAt: z.int().nonnegative().nullable(),
});
export type InboxMessage = z.infer<typeof inboxMessageSchema>;

export const inboxResponseSchema = z.object({
  messages: z.array(inboxMessageSchema),
  unread: z.int().nonnegative(),
});
export type InboxResponse = z.infer<typeof inboxResponseSchema>;

const createAnnouncementSchema = z.object({
  kind: z.literal('announcement'),
  /** Empty or null targets every signed-in role. */
  targetRoles: z.array(roleSchema).max(ROLES.length).nullable().default(null),
  /** Empty or null targets every signed-in rank. */
  targetRanks: z.array(rankSchema).max(GIVEN_RANKS.length).nullable().default(null),
  /** When both roles and ranks are set: 'all' = AND, 'any' = OR. */
  targetMatch: z.enum(TARGET_MATCHES).default('all'),
  titleEn: trimmed(MESSAGE_TITLE_MAX),
  bodyEn: trimmed(MESSAGE_BODY_MAX),
  titleHr: optionalTrimmed(MESSAGE_TITLE_MAX),
  bodyHr: optionalTrimmed(MESSAGE_BODY_MAX),
  pinned: z.boolean().default(false),
  /** Optional UTC epoch ms to publish later; null publishes immediately. */
  publishAt: z.int().nonnegative().nullable().default(null),
  expiresInDays: z.int().min(1).max(MESSAGE_EXPIRES_MAX_DAYS).nullable().default(null),
});

const createDirectMessageSchema = z.object({
  kind: z.literal('direct'),
  recipientId: z.uuid(),
  titleEn: trimmed(MESSAGE_TITLE_MAX),
  bodyEn: trimmed(MESSAGE_BODY_MAX),
  titleHr: optionalTrimmed(MESSAGE_TITLE_MAX),
  bodyHr: optionalTrimmed(MESSAGE_BODY_MAX),
  pinned: z.boolean().default(false),
});

export const createMessageSchema = z.discriminatedUnion('kind', [createAnnouncementSchema, createDirectMessageSchema]);
export type CreateMessage = z.infer<typeof createMessageSchema>;

const staffMessageSchema = z.object({
  id: z.uuid(),
  kind: z.enum(MESSAGE_KINDS),
  targetRoles: z.array(roleSchema).nullable(),
  targetRanks: z.array(rankSchema).nullable(),
  targetMatch: z.enum(TARGET_MATCHES),
  recipientId: z.string().nullable(),
  recipientName: z.string().nullable(),
  titleEn: z.string(),
  bodyEn: z.string(),
  titleHr: z.string(),
  bodyHr: z.string(),
  pinned: z.boolean(),
  active: z.boolean(),
  readCount: z.int().nonnegative(),
  publishAt: z.int().nonnegative().nullable(),
  createdAt: z.int().nonnegative(),
  expiresAt: z.int().nonnegative().nullable(),
});
export type StaffMessage = z.infer<typeof staffMessageSchema>;

export const staffMessageListSchema = z.object({
  messages: z.array(staffMessageSchema),
});
export type StaffMessageList = z.infer<typeof staffMessageListSchema>;

export const createdMessageSchema = z.object({
  id: z.uuid(),
});

/** Choose the text in the player's locale, falling back to English if blank. */
export function messageText(message: Pick<InboxMessage, 'titleEn' | 'bodyEn' | 'titleHr' | 'bodyHr'>, locale: Locale): { readonly title: string; readonly body: string } {
  if (locale === 'hr') {
    return {
      title: message.titleHr.length > 0 ? message.titleHr : message.titleEn,
      body: message.bodyHr.length > 0 ? message.bodyHr : message.bodyEn,
    };
  }
  return { title: message.titleEn, body: message.bodyEn };
}

/** True when an announcement matches the signed-in user's role and/or rank. */
export function announcementMatches(
  targetRoles: readonly Role[] | null,
  targetRanks: readonly GivenRank[] | null,
  targetMatch: TargetMatch,
  role: Role,
  rank: GivenRank,
): boolean {
  const hasRoles = targetRoles !== null && targetRoles.length > 0;
  const hasRanks = targetRanks !== null && targetRanks.length > 0;
  if (!hasRoles && !hasRanks) return true;
  const roleOk = hasRoles && targetRoles.includes(role);
  const rankOk = hasRanks && targetRanks.includes(rank);
  if (hasRoles && hasRanks) return targetMatch === 'any' ? roleOk || rankOk : roleOk && rankOk;
  return hasRoles ? roleOk : rankOk;
}
