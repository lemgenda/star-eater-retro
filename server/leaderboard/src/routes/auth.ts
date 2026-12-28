/**
 * Account routes (design Section 4, phase B): register, links, first-time
 * setup, password login, forgot and reset, logout and `GET /me`. Answers
 * that could reveal whether an address has an account are identical for
 * every address.
 */
import {
  emailChangeConfirmSchema,
  emailRequestSchema,
  linkRequestSchema,
  loginRequestSchema,
  logoutRequestSchema,
  registerRequestSchema,
  resetRequestSchema,
  saltRequestSchema,
  setupRequestSchema,
} from '../../../../shared/accounts-contract.ts';
import { checkEmailSend, checkLogin, recordAttempt } from '../accounts/auth-limits.ts';
import { findApplicationByEmail } from '../accounts/beta-applications.ts';
import { activeBan, liftBan } from '../accounts/bans.ts';
import { noticeEmail } from '../accounts/email-templates.ts';
import { consumeEmailToken, peekEmailToken } from '../accounts/email-tokens.ts';
import { hashPassword, needsRehash, verifyPassword } from '../accounts/passwords.ts';
import { sha256Hex } from '../accounts/secrets.ts';
import { base64url } from '../../../../shared/base64url.ts';
import { PASSWORD_SALT_BYTES } from '../../../../shared/password-proof.ts';
import {
  clearedSessionCookie,
  createSession,
  revokeAllSessions,
  revokeSession,
  sessionCookie,
} from '../accounts/sessions.ts';
import {
  changeEmail,
  completeSetup,
  addConsents,
  createPendingUser,
  findUserByEmailHash,
  getUser,
  hasConsents,
  nicknameAvailable,
  passwordSalt,
  SIGNUP_CONSENTS,
  setPasswordHash,
} from '../accounts/users.ts';
import { HttpError, json } from '../services/http.ts';
import { isBlocked } from '../services/name-filter.ts';
import {
  currentSession,
  meOf,
  parse,
  requireUser,
  sendLink,
  step,
  userAgent,
  type AuthContext,
} from './account-context.ts';

/** A dummy hash verified when the address is unknown, so timing does not reveal it. */
const dummyHash = (iterations: number): string =>
  `pbkdf2-sha256$${String(iterations)}$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`;

const linkInvalid = (): HttpError => new HttpError(400, 'linkInvalid', 'This link has expired or was already used');

/** POST /auth/register: a setup link for a new address, a sign-in link for a known one. */
export async function register(ctx: AuthContext): Promise<Response> {
  const body = await parse(ctx.request, registerRequestSchema);
  const now = ctx.deps.now();
  const emailHash = await sha256Hex(body.email);
  await checkEmailSend(ctx.deps.db, emailHash, ctx.clientHash, now);
  let user = await findUserByEmailHash(ctx.deps.db, emailHash);
  if (user === null) {
    const id = ctx.deps.uuid();
    await createPendingUser(ctx.deps.db, id, body.email, emailHash, SIGNUP_CONSENTS, now, ctx.clientHash);
    user = await getUser(ctx.deps.db, id);
  }
  if (user?.status === 'pending' || user?.status === 'active') {
    const purpose = user.status === 'pending' ? 'setup' : 'login';
    await sendLink(ctx, { userId: user.id, to: user.email, emailHash, purpose, locale: body.locale });
  }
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
  if (user?.status === 'active') await sendLink(ctx, { userId: user.id, to: user.email, emailHash, purpose, locale: body.locale });
  return step('checkEmail', 202);
}

/** POST /auth/link: a setup link opens a setup session; a login link signs in. */
export async function useLink(ctx: AuthContext): Promise<Response> {
  const body = await parse(ctx.request, linkRequestSchema);
  const now = ctx.deps.now();
  const consumed = await consumeEmailToken(ctx.deps.db, body.token, body.purpose, now);
  const user = consumed === null ? null : await getUser(ctx.deps.db, consumed.userId);
  const wanted = body.purpose === 'setup' ? 'pending' : 'active';
  if (user?.status !== wanted) throw linkInvalid();
  const kind = body.purpose === 'setup' ? 'setup' : 'full';
  const issued = await createSession(ctx.deps.db, user.id, kind, now, userAgent(ctx.request));
  const cookie = { 'set-cookie': sessionCookie(issued.secret, issued.session.expiresAt, now) };
  if (kind === 'setup') {
    const nickname = (await findApplicationByEmail(ctx.deps.db, user.email_hash))?.nickname;
    const held = user.role === 'tester' && nickname !== undefined ? { nickname } : {};
    return json({ next: 'setup', needsConsent: !(await hasConsents(ctx.deps.db, user.id)), ...held }, 200, cookie);
  }
  return json(meOf(user), 200, cookie);
}

/** POST /auth/setup: nickname, password and profile; then the player signs in again. */
export async function setup(ctx: AuthContext): Promise<Response> {
  const session = await currentSession(ctx);
  if (session?.kind !== 'setup') throw new HttpError(401, 'unauthorized', 'Open the link from your email again');
  const body = await parse(ctx.request, setupRequestSchema);
  const now = ctx.deps.now();
  const needsConsent = !(await hasConsents(ctx.deps.db, session.userId));
  if (needsConsent && (body.consent !== true || body.age16 !== true)) {
    throw new HttpError(400, 'badRequest', 'Confirm the sign-up consents');
  }
  if (isBlocked(body.nickname)) throw new HttpError(400, 'nicknameRejected', 'Choose another nickname');
  const user = await getUser(ctx.deps.db, session.userId);
  if (user === null) throw linkInvalid();
  if (!(await nicknameAvailable(ctx.deps.db, { nickname: body.nickname, userId: user.id, emailHash: user.email_hash }, now))) {
    throw new HttpError(409, 'conflict', 'That nickname is taken');
  }
  const passwordHash = await hashPassword(body.password, ctx.accounts.passwordIterations);
  const avatarSeed = ctx.deps.seed();
  await completeSetup(
    ctx.deps.db,
    session.userId,
    { nickname: body.nickname, passwordHash, locale: body.locale, public: body.public, avatarSeed },
    now,
  );
  if (needsConsent) await addConsents(ctx.deps.db, session.userId, SIGNUP_CONSENTS, now, ctx.clientHash);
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
  const stored = user?.status === 'active' || user?.status === 'banned' ? user.password_hash : null;
  const ok = await verifyPassword(body.password, stored ?? dummyHash(ctx.accounts.passwordIterations));
  if (!ok || user === null || stored === null) {
    for (const key of keys) await recordAttempt(ctx.deps.db, key, 'login-failed', now);
    throw new HttpError(401, 'unauthorized', 'Wrong email or password');
  }
  if (user.status === 'banned') {
    // Only a player who knows the password learns about the ban.
    const ban = await activeBan(ctx.deps.db, user.id, now);
    if (ban !== null) {
      const wait = ban.expiresAt === null ? undefined : Math.ceil((ban.expiresAt - now) / 1000);
      throw new HttpError(403, 'banned', ban.reason, wait);
    }
    await liftBan(ctx.deps.db, user.id, now);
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
  const consumed = await consumeEmailToken(ctx.deps.db, body.token, 'reset', now);
  const user = consumed === null ? null : await getUser(ctx.deps.db, consumed.userId);
  if (user?.status !== 'active') throw linkInvalid();
  await setPasswordHash(ctx.deps.db, user.id, await hashPassword(body.password, ctx.accounts.passwordIterations), now);
  await revokeAllSessions(ctx.deps.db, user.id);
  return step('login', 200, { 'set-cookie': clearedSessionCookie() });
}

/** POST /auth/salt: the password salt for the browser's proof (see the contract). */
export async function salt(ctx: AuthContext): Promise<Response> {
  const body = await parse(ctx.request, saltRequestSchema);
  const now = ctx.deps.now();
  let userId: string | null;
  if (body.email !== undefined) {
    const user = await findUserByEmailHash(ctx.deps.db, await sha256Hex(body.email));
    if (user === null) return json({ salt: await madeUpSalt(ctx.deps.salt, body.email) });
    userId = user.id;
  } else if (body.token === undefined) {
    userId = (await currentSession(ctx))?.userId ?? null;
    if (userId === null) throw new HttpError(401, 'unauthorized', 'Not signed in');
  } else {
    userId = await peekEmailToken(ctx.deps.db, body.token, 'reset', now);
    if (userId === null) throw linkInvalid();
  }
  return json({ salt: await passwordSalt(ctx.deps.db, userId) });
}

/** A stable salt for an unknown address, shaped like a real one. */
async function madeUpSalt(key: string, email: string): Promise<string> {
  const hmac = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', hmac, new TextEncoder().encode(`password-salt:${email}`));
  return base64url(new Uint8Array(mac).slice(0, PASSWORD_SALT_BYTES));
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
  return json(meOf((await requireUser(ctx)).user));
}

/** POST /me/tester-notice: the player saw that they became a beta tester. */
export async function seeTesterNotice(ctx: AuthContext): Promise<Response> {
  const { user } = await requireUser(ctx);
  await ctx.deps.db.prepare('UPDATE users SET tester_notice = 0 WHERE id = ?').bind(user.id).run();
  return json(meOf({ ...user, tester_notice: 0 }));
}

/** POST /auth/email-change: confirm a new address from its link; the old one is told. */
export async function confirmEmailChange(ctx: AuthContext): Promise<Response> {
  const body = await parse(ctx.request, emailChangeConfirmSchema);
  const now = ctx.deps.now();
  const consumed = await consumeEmailToken(ctx.deps.db, body.token, 'email-change', now);
  const user = consumed === null ? null : await getUser(ctx.deps.db, consumed.userId);
  const newEmail = consumed?.newEmail ?? null;
  if (user?.status !== 'active' || newEmail === null) throw linkInvalid();
  const newHash = await sha256Hex(newEmail);
  if ((await findUserByEmailHash(ctx.deps.db, newHash)) !== null) throw new HttpError(409, 'conflict', 'That address already has an account');
  await changeEmail(ctx.deps.db, user.id, newEmail, newHash, now);
  await ctx.accounts.email.send(noticeEmail(user.email, 'email-changed', user.locale ?? 'en'));
  return step('signedIn');
}
