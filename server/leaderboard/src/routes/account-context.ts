/**
 * What every account route shares: the request context, body parsing,
 * the signed-in user, and sending a link email. Kept apart from the
 * routes so auth, profile and later admin routes depend on one module.
 */
import { can, RIGHTS, tierOf, type EmailTokenPurpose, type Me, type NextStep, type Right } from '../../../../shared/accounts-contract.ts';
import { checkLogin, recordAttempt } from '../accounts/auth-limits.ts';
import type { Locale } from '../../../../shared/locales.ts';
import { EmailSendError } from '../accounts/email.ts';
import { linkEmail, linkUrl, noticeEmail, type NoticeKind } from '../accounts/email-templates.ts';
import { issueEmailToken } from '../accounts/email-tokens.ts';
import { verifyPassword } from '../accounts/passwords.ts';
import { readSession, sessionSecretOf, type Session } from '../accounts/sessions.ts';
import { getUser, type UserRow } from '../accounts/users.ts';
import type { AccountDeps, Deps } from '../env.ts';
import { HttpError, json, readJson } from '../services/http.ts';
import { log } from '../services/log.ts';

export interface AuthContext {
  readonly deps: Deps;
  readonly accounts: AccountDeps;
  readonly clientHash: string | null;
  readonly request: Request;
  /** Captured path parameters, in order. */
  readonly params: readonly string[];
}

export interface SignedIn {
  readonly session: Session;
  readonly user: UserRow;
}

interface SafeParser<T> {
  safeParse(value: unknown): { success: true; data: T } | { success: false };
}

export async function parse<T>(request: Request, schema: SafeParser<T>): Promise<T> {
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) throw new HttpError(400, 'badRequest', 'Invalid request body');
  return parsed.data;
}

export const step = (next: NextStep, status = 200, headers: Record<string, string> = {}): Response =>
  json({ next }, status, headers);

export const userAgent = (request: Request): string | null => request.headers.get('user-agent');

export const tierOfUser = (user: UserRow): Me['tier'] =>
  tierOf({ role: user.role, endlessUnlocked: user.endless_unlocked === 1, givenRank: user.given_rank });

/** Open from the hours of play on; they close with the role. */
export const hasTestShips = (user: UserRow): boolean => user.role === 'tester' && user.test_ships > 0;

export function meOf(user: UserRow): Me {
  const tier = tierOfUser(user);
  return {
    id: user.id,
    nickname: user.nickname ?? '',
    role: user.role,
    tier,
    rights: RIGHTS.filter((r) => can(tier, r)),
    locale: user.locale ?? 'en',
    givenRank: user.given_rank,
    testerNotice: user.tester_notice === 1,
    testShips: hasTestShips(user),
    uploads: user.role === 'tester' ? user.uploads_url : null,
  };
}

/** What finding the signed-in player needs. */
type SessionContext = Pick<AuthContext, 'deps' | 'request'>;

export async function currentSession(ctx: SessionContext): Promise<Session | null> {
  const secret = sessionSecretOf(ctx.request.headers.get('cookie'));
  return secret === null ? null : readSession(ctx.deps.db, secret, ctx.deps.now());
}

/** The signed-in, active account behind a full session, or 401. */
export async function requireUser(ctx: SessionContext): Promise<SignedIn> {
  const session = await currentSession(ctx);
  const user = session?.kind === 'full' ? await getUser(ctx.deps.db, session.userId) : null;
  if (session === null || user?.status !== 'active') throw new HttpError(401, 'unauthorized', 'Not signed in');
  return { session, user };
}

/** A signed-in user whose tier has `right`; 403 otherwise. */
export async function requireRight(ctx: SessionContext, right: Right): Promise<SignedIn> {
  const signedIn = await requireUser(ctx);
  if (!can(tierOfUser(signedIn.user), right)) throw new HttpError(403, 'forbidden', 'Not allowed for this tier');
  return signedIn;
}

export interface LinkMail {
  readonly userId: string;
  readonly to: string;
  readonly emailHash: string;
  readonly purpose: EmailTokenPurpose;
  readonly locale: Locale;
  readonly newEmail?: string;
}

/** Issue a link, email it and count the send against the limits. */
export async function sendLink(ctx: AuthContext, mail: LinkMail): Promise<void> {
  const now = ctx.deps.now();
  const secret = await issueEmailToken(ctx.deps.db, mail.userId, mail.purpose, now, mail.newEmail ?? null);
  await ctx.accounts.email.send(linkEmail(mail.to, mail.purpose, linkUrl(ctx.accounts.appUrl, mail.purpose, secret), mail.locale));
  await recordAttempt(ctx.deps.db, mail.emailHash, 'email-sent', now);
  if (ctx.clientHash !== null) await recordAttempt(ctx.deps.db, ctx.clientHash, 'email-sent', now);
}

/** Tell the player what was changed. The change stands, so a mail server that is down makes no error of it. */
export async function sendNotice(ctx: AuthContext, to: string, kind: NoticeKind, locale: Locale | null): Promise<void> {
  try {
    await ctx.accounts.email.send(noticeEmail(to, kind, locale ?? 'en'));
  } catch (error) {
    if (!(error instanceof EmailSendError)) throw error;
    log('error', 'accounts.noticeFailed', { kind, error: error.message });
  }
}

/**
 * Re-check the signed-in player's password before a sensitive change.
 * Failures count towards the same delay as sign-in failures.
 */
export async function confirmPassword(ctx: AuthContext, user: UserRow, password: string): Promise<void> {
  const now = ctx.deps.now();
  const keys = ctx.clientHash === null ? [user.id] : [user.id, ctx.clientHash];
  await checkLogin(ctx.deps.db, keys, now);
  if (user.password_hash === null || !(await verifyPassword(password, user.password_hash))) {
    for (const key of keys) await recordAttempt(ctx.deps.db, key, 'login-failed', now);
    throw new HttpError(401, 'unauthorized', 'Wrong password');
  }
}
