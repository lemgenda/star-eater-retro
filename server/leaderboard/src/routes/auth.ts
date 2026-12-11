/**
 * Account routes (design Section 4, phase B): register, links, first-time
 * setup, password login, forgot and reset, logout and `GET /me`. Answers
 * that could reveal whether an address has an account are identical for
 * every address.
 */
import {
  can,
  emailRequestSchema,
  linkRequestSchema,
  loginRequestSchema,
  logoutRequestSchema,
  registerRequestSchema,
  resetRequestSchema,
  RIGHTS,
  setupRequestSchema,
  tierOf,
  type EmailTokenPurpose,
  type Me,
  type NextStep,
} from '../../../../shared/accounts-contract.ts';
import { checkEmailSend, checkLogin, recordAttempt } from '../accounts/auth-limits.ts';
import { linkEmail, linkUrl, type MailLocale } from '../accounts/email-templates.ts';
import { consumeEmailToken, issueEmailToken } from '../accounts/email-tokens.ts';
import { hashPassword, needsRehash, verifyPassword } from '../accounts/passwords.ts';
import { sha256Hex } from '../accounts/secrets.ts';
import {
  clearedSessionCookie,
  createSession,
  readSession,
  revokeAllSessions,
  revokeSession,
  sessionCookie,
  sessionSecretOf,
  type Session,
} from '../accounts/sessions.ts';
import {
  completeSetup,
  createPendingUser,
  findUserByEmailHash,
  getUser,
  nicknameAvailable,
  setPasswordHash,
  type UserRow,
} from '../accounts/users.ts';
import type { AccountDeps, Deps } from '../env.ts';
import { HttpError, json, readJson } from '../services/http.ts';
import { isBlocked } from '../services/name-filter.ts';

export interface AuthContext {
  readonly deps: Deps;
  readonly accounts: AccountDeps;
  readonly clientHash: string | null;
  readonly request: Request;
}

/** A dummy hash verified when the address is unknown, so timing does not reveal it. */
const dummyHash = (iterations: number): string =>
  `pbkdf2-sha256$${String(iterations)}$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`;

async function parse<T>(request: Request, schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } }): Promise<T> {
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) throw new HttpError(400, 'badRequest', 'Invalid request body');
  return parsed.data;
}

const step = (next: NextStep, status = 200, headers: Record<string, string> = {}): Response => json({ next }, status, headers);

const userAgent = (request: Request): string | null => request.headers.get('user-agent');

export function meOf(user: UserRow): Me {
  const tier = tierOf({ role: user.role, endlessUnlocked: user.endless_unlocked === 1 });
  return {
    nickname: user.nickname ?? '',
    role: user.role,
    tier,
    rights: RIGHTS.filter((r) => can(tier, r)),
    locale: user.locale ?? 'en',
  };
}

async function currentSession(ctx: AuthContext): Promise<Session | null> {
  const secret = sessionSecretOf(ctx.request.headers.get('cookie'));
  return secret === null ? null : readSession(ctx.deps.db, secret, ctx.deps.now());
}

async function sendLink(ctx: AuthContext, user: UserRow, emailHash: string, purpose: EmailTokenPurpose, locale: MailLocale): Promise<void> {
  const now = ctx.deps.now();
  const secret = await issueEmailToken(ctx.deps.db, user.id, purpose, now);
  await ctx.accounts.email.send(linkEmail(user.email, purpose, linkUrl(ctx.accounts.appUrl, purpose, secret), locale));
  await recordAttempt(ctx.deps.db, emailHash, 'email-sent', now);
  if (ctx.clientHash !== null) await recordAttempt(ctx.deps.db, ctx.clientHash, 'email-sent', now);
}

/** POST /auth/register: a setup link for a new address, a sign-in link for a known one. */
export async function register(ctx: AuthContext): Promise<Response> {
  const body = await parse(ctx.request, registerRequestSchema);
  const now = ctx.deps.now();
  const emailHash = await sha256Hex(body.email);
  await checkEmailSend(ctx.deps.db, emailHash, ctx.clientHash, now);
  let user = await findUserByEmailHash(ctx.deps.db, emailHash);
  if (user === null) {
    const id = ctx.deps.uuid();
    await createPendingUser(ctx.deps.db, id, body.email, emailHash, ['signup-link', 'terms', 'privacy', 'age-16'], now, ctx.clientHash);
    user = await getUser(ctx.deps.db, id);
  }
  if (user?.status === 'pending') await sendLink(ctx, user, emailHash, 'setup', body.locale);
  else if (user?.status === 'active') await sendLink(ctx, user, emailHash, 'login', body.locale);
  return step('checkEmail', 202);
}

/** POST /auth/login-link: "email me a sign-in link". */
export async function loginLink(ctx: AuthContext): Promise<Response> {
  return sendIfActive(ctx, 'login');
}

/** POST /auth/forgot: a password reset link. */
export async function forgot(ctx: AuthContext): Promise<Response> {
  return sendIfActive(ctx, 'reset');
}

async function sendIfActive(ctx: AuthContext, purpose: 'login' | 'reset'): Promise<Response> {
  const body = await parse(ctx.request, emailRequestSchema);
  const emailHash = await sha256Hex(body.email);
  await checkEmailSend(ctx.deps.db, emailHash, ctx.clientHash, ctx.deps.now());
  const user = await findUserByEmailHash(ctx.deps.db, emailHash);
  if (user?.status === 'active') await sendLink(ctx, user, emailHash, purpose, body.locale);
  return step('checkEmail', 202);
}

/** POST /auth/link: a setup link opens a setup session; a login link signs in. */
export async function useLink(ctx: AuthContext): Promise<Response> {
  const body = await parse(ctx.request, linkRequestSchema);
  const now = ctx.deps.now();
  const consumed = await consumeEmailToken(ctx.deps.db, body.token, body.purpose, now);
  const user = consumed === null ? null : await getUser(ctx.deps.db, consumed.userId);
  const wanted = body.purpose === 'setup' ? 'pending' : 'active';
  if (user?.status !== wanted) throw new HttpError(400, 'linkInvalid', 'This link has expired or was already used');
  const kind = body.purpose === 'setup' ? 'setup' : 'full';
  const issued = await createSession(ctx.deps.db, user.id, kind, now, userAgent(ctx.request));
  const cookie = { 'set-cookie': sessionCookie(issued.secret, issued.session.expiresAt, now) };
  if (kind === 'setup') return step('setup', 200, cookie);
  return json(meOf(user), 200, cookie);
}

/** POST /auth/setup: nickname, password and profile; then the player signs in again. */
export async function setup(ctx: AuthContext): Promise<Response> {
  const session = await currentSession(ctx);
  if (session?.kind !== 'setup') throw new HttpError(401, 'unauthorized', 'Open the link from your email again');
  const body = await parse(ctx.request, setupRequestSchema);
  const now = ctx.deps.now();
  if (isBlocked(body.nickname)) throw new HttpError(400, 'nicknameRejected', 'Choose another nickname');
  if (!(await nicknameAvailable(ctx.deps.db, body.nickname, session.userId, now))) {
    throw new HttpError(409, 'conflict', 'That nickname is taken');
  }
  if (await ctx.accounts.breach.isBreached(body.password)) {
    throw new HttpError(400, 'weakPassword', 'This password appears in known data breaches');
  }
  const passwordHash = await hashPassword(body.password, ctx.accounts.passwordIterations);
  const avatarSeed = ctx.deps.seed();
  await completeSetup(
    ctx.deps.db,
    session.userId,
    { nickname: body.nickname, passwordHash, locale: body.locale, public: body.public, avatarSeed },
    now,
  );
  await revokeSession(ctx.deps.db, session.idHash);
  return step('login', 200, { 'set-cookie': clearedSessionCookie() });
}

/** POST /auth/login: email and password. */
export async function login(ctx: AuthContext): Promise<Response> {
  const body = await parse(ctx.request, loginRequestSchema);
  const now = ctx.deps.now();
  const emailHash = await sha256Hex(body.email);
  const keys = ctx.clientHash === null ? [emailHash] : [emailHash, ctx.clientHash];
  await checkLogin(ctx.deps.db, keys, now);
  const user = await findUserByEmailHash(ctx.deps.db, emailHash);
  const stored = user?.status === 'active' ? user.password_hash : null;
  const ok = await verifyPassword(body.password, stored ?? dummyHash(ctx.accounts.passwordIterations));
  if (!ok || user === null || stored === null) {
    for (const key of keys) await recordAttempt(ctx.deps.db, key, 'login-failed', now);
    throw new HttpError(401, 'unauthorized', 'Wrong email or password');
  }
  if (needsRehash(stored, ctx.accounts.passwordIterations)) {
    await setPasswordHash(ctx.deps.db, user.id, await hashPassword(body.password, ctx.accounts.passwordIterations), now);
  }
  const issued = await createSession(ctx.deps.db, user.id, 'full', now, userAgent(ctx.request));
  return json(meOf(user), 200, { 'set-cookie': sessionCookie(issued.secret, issued.session.expiresAt, now) });
}

/** POST /auth/reset: a new password from a reset link; every session ends. */
export async function reset(ctx: AuthContext): Promise<Response> {
  const body = await parse(ctx.request, resetRequestSchema);
  const now = ctx.deps.now();
  if (await ctx.accounts.breach.isBreached(body.password)) {
    throw new HttpError(400, 'weakPassword', 'This password appears in known data breaches');
  }
  const consumed = await consumeEmailToken(ctx.deps.db, body.token, 'reset', now);
  const user = consumed === null ? null : await getUser(ctx.deps.db, consumed.userId);
  if (user?.status !== 'active') throw new HttpError(400, 'linkInvalid', 'This link has expired or was already used');
  await setPasswordHash(ctx.deps.db, user.id, await hashPassword(body.password, ctx.accounts.passwordIterations), now);
  await revokeAllSessions(ctx.deps.db, user.id);
  return step('login', 200, { 'set-cookie': clearedSessionCookie() });
}

/** POST /auth/logout: this device, or every device. */
export async function logout(ctx: AuthContext): Promise<Response> {
  const body = await parse(ctx.request, logoutRequestSchema);
  const session = await currentSession(ctx);
  if (session !== null) {
    if (body.everywhere) await revokeAllSessions(ctx.deps.db, session.userId);
    else await revokeSession(ctx.deps.db, session.idHash);
  }
  return step('signedOut', 200, { 'set-cookie': clearedSessionCookie() });
}

/** GET /me: the signed-in account, its tier and rights. */
export async function me(ctx: AuthContext): Promise<Response> {
  const session = await currentSession(ctx);
  const user = session?.kind === 'full' ? await getUser(ctx.deps.db, session.userId) : null;
  if (user?.status !== 'active') throw new HttpError(401, 'unauthorized', 'Not signed in');
  return json(meOf(user));
}
