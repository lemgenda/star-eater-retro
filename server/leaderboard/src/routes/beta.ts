/**
 * Applications for the beta test: anybody applies, confirms and withdraws with
 * links from emails; admins read and decide. What the page answers never tells
 * whether an address has an account or an application.
 */
import {
  BETA_LISTS,
  betaApplySchema,
  betaConfirmSchema,
  betaDecisionSchema,
  BETA_SETUP_MS,
  betaWithdrawSchema,
  type BetaDecision,
  type BetaDetail,
  type BetaList,
  type BetaListing,
  type BetaRow,
  type BetaStep,
} from '../../../../shared/beta-contract.ts';
import { audit } from '../accounts/audit.ts';
import { checkEmailSend, recordAttempt } from '../accounts/auth-limits.ts';
import {
  addApplication,
  confirmApplication,
  countApplications,
  decide,
  findApplication,
  findApplicationByEmail,
  findApplicationByToken,
  listApplications,
  makeTester,
  markMailed,
  removeApplication,
  renewToken,
  type BetaApplicationRow,
} from '../accounts/beta-applications.ts';
import { betaEmail, betaUrl, type BetaMailParts } from '../accounts/beta-emails.ts';
import { EmailSendError } from '../accounts/email.ts';
import { linkUrl } from '../accounts/email-templates.ts';
import { issueEmailToken } from '../accounts/email-tokens.ts';
import { sha256Hex } from '../accounts/secrets.ts';
import { createPendingUser, findUserByEmailHash, nicknameAvailable, type UserRow } from '../accounts/users.ts';
import { HttpError, json } from '../services/http.ts';
import { log } from '../services/log.ts';
import { isBlocked } from '../services/name-filter.ts';
import { parse, type AuthContext } from './account-context.ts';
import { requireStaff } from './staff-guard.ts';

const answer = (next: BetaStep, status = 200): Response => json({ next }, status);
const linkInvalid = (): HttpError => new HttpError(400, 'linkInvalid', 'This link has expired or was already used');

function checkNickname(nickname: string): void {
  if (isBlocked(nickname)) throw new HttpError(400, 'nicknameRejected', 'Choose another nickname');
}

/** POST /beta/applications: keep the answers and send the link that confirms them. */
export async function apply(ctx: AuthContext): Promise<Response> {
  const body = await parse(ctx.request, betaApplySchema);
  checkNickname(body.nickname);
  const { db } = ctx.deps;
  const now = ctx.deps.now();
  const emailHash = await sha256Hex(body.email);
  await checkEmailSend(db, emailHash, ctx.clientHash, now);
  const earlier = await findApplicationByEmail(db, emailHash);
  const mail: BetaMailParts = { to: body.email, locale: body.locale, nickname: body.nickname };
  if (earlier === null || earlier.status === 'unconfirmed') {
    const secret = await addApplication(db, ctx.deps.uuid(), emailHash, body, now);
    await ctx.accounts.email.send(betaEmail('confirm', { ...mail, link: betaUrl(ctx.accounts.appUrl, body.locale, 'confirm', secret) }));
  } else {
    await ctx.accounts.email.send(betaEmail('known', mail));
  }
  await recordAttempt(db, emailHash, 'email-sent', now);
  if (ctx.clientHash !== null) await recordAttempt(db, ctx.clientHash, 'email-sent', now);
  return answer('checkEmail', 202);
}

/** POST /beta/applications/confirm: only now do the staff see it. */
export async function confirm(ctx: AuthContext): Promise<Response> {
  const body = await parse(ctx.request, betaConfirmSchema);
  const { db } = ctx.deps;
  const now = ctx.deps.now();
  const row = await findApplicationByToken(db, body.token, now);
  if (row === null) throw linkInvalid();
  if (row.status !== 'unconfirmed') return answer('received');
  const user = await findUserByEmailHash(db, row.email_hash);
  // A player with an account applies under its nickname.
  const nickname = user?.nickname ?? body.nickname ?? row.nickname;
  checkNickname(nickname);
  if (user?.nickname == null && !(await nicknameAvailable(db, { nickname, userId: user?.id ?? null, emailHash: row.email_hash }, now))) return answer('nicknameTaken');
  await confirmApplication(db, row.id, nickname, now);
  return answer('received');
}

/** POST /beta/applications/withdraw */
export async function withdraw(ctx: AuthContext): Promise<Response> {
  const { token } = await parse(ctx.request, betaWithdrawSchema);
  const now = ctx.deps.now();
  const row = await findApplicationByToken(ctx.deps.db, token, now);
  if (row === null) throw linkInvalid();
  await removeApplication(ctx.deps.db, row, now);
  return answer('withdrawn');
}

const toRow = (row: BetaApplicationRow, status: BetaList): BetaRow => ({
  id: row.id,
  nickname: row.nickname,
  status,
  devices: row.answers_json.devices,
  skill: row.answers_json.skill,
  hours: row.answers_json.hours,
  confirmedAt: row.confirmed_at ?? row.created_at,
});

const isList = (value: string | null): value is BetaList => BETA_LISTS.some((list) => list === value);

/** GET /admin/beta?list=new */
export async function listBeta(ctx: AuthContext): Promise<Response> {
  await requireStaff(ctx, 'manageUsers');
  const list = new URL(ctx.request.url).searchParams.get('list');
  if (!isList(list)) throw new HttpError(400, 'badRequest', 'No such list');
  const rows = await listApplications(ctx.deps.db, list);
  const answered: BetaListing = { applications: rows.map((row) => toRow(row, list)), counts: await countApplications(ctx.deps.db) };
  return json(answered);
}

async function target(ctx: AuthContext): Promise<BetaApplicationRow & { readonly status: BetaList }> {
  const row = await findApplication(ctx.deps.db, ctx.params[0] ?? '');
  if (row === null || row.status === 'unconfirmed') throw new HttpError(404, 'notFound', 'No such application');
  return { ...row, status: row.status };
}

async function detail(ctx: AuthContext): Promise<Response> {
  const row = await target(ctx);
  const user = await findUserByEmailHash(ctx.deps.db, row.email_hash);
  const decided = row.status === 'accepted' || row.status === 'rejected';
  const shown: BetaDetail = {
    ...row.answers_json,
    ...toRow(row, row.status),
    ageGroup: decided ? row.age_group : null,
    gender: decided ? row.gender : null,
    hasAccount: user !== null && user.status !== 'pending',
    mailed: decided ? row.mailed_at !== null : null,
  };
  return json(shown);
}

/** GET /admin/beta/:id */
export async function betaApplication(ctx: AuthContext): Promise<Response> {
  await requireStaff(ctx, 'manageUsers');
  return detail(ctx);
}

/** The email with the decision. A mail server that fails leaves the decision, and the staff send again. */
async function mailDecision(ctx: AuthContext, row: BetaApplicationRow, user: UserRow | null): Promise<void> {
  const { db } = ctx.deps;
  const { appUrl, email } = ctx.accounts;
  const now = ctx.deps.now();
  const locale = user?.locale ?? row.answers_json.locale;
  const parts = { to: row.email, locale, nickname: user?.nickname ?? row.nickname, withdraw: betaUrl(appUrl, locale, 'withdraw', await renewToken(db, row.id)) };
  try {
    if (row.status === 'rejected') await email.send(betaEmail('rejected', parts));
    else if (user?.status === 'pending') {
      const secret = await issueEmailToken(db, user.id, 'setup', now, null, BETA_SETUP_MS);
      await email.send(betaEmail('accepted', { ...parts, link: linkUrl(appUrl, 'setup', secret) }));
    } else await email.send(betaEmail('promoted', parts));
    await markMailed(db, row.id, now);
  } catch (error) {
    if (!(error instanceof EmailSendError)) throw error;
    log('error', 'beta.mailFailed', { application: row.id, error: error.message });
  }
}

/** The account of an accepted applicant: their own, or a new one that waits for its password. */
async function welcome(ctx: AuthContext, row: BetaApplicationRow, user: UserRow | null): Promise<UserRow | null> {
  const { db } = ctx.deps;
  const now = ctx.deps.now();
  if (user !== null) {
    await makeTester(db, user.id, user.status === 'active', now);
    return user;
  }
  const id = ctx.deps.uuid();
  await createPendingUser(db, id, row.email, row.email_hash, [], now, null);
  await makeTester(db, id, false, now);
  return findUserByEmailHash(db, row.email_hash);
}

const STATUS_OF = { accept: 'accepted', wait: 'waiting', reject: 'rejected' } as const satisfies Record<BetaDecision, BetaList>;
const ACTION_OF = { accept: 'beta-accepted', wait: 'beta-waiting', reject: 'beta-rejected' } as const satisfies Record<BetaDecision, string>;

/** POST /admin/beta/:id/decision */
export async function decideBeta(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'manageUsers');
  const { decision } = await parse(ctx.request, betaDecisionSchema);
  const row = await target(ctx);
  const { db } = ctx.deps;
  const now = ctx.deps.now();
  const user = await findUserByEmailHash(db, row.email_hash);
  if (decision === 'accept' && user !== null && (user.status === 'banned' || user.role === 'moderator' || user.role === 'admin')) {
    throw new HttpError(409, 'conflict', 'Staff and banned players cannot become testers');
  }
  if (!(await decide(db, row.id, STATUS_OF[decision], now))) throw new HttpError(409, 'conflict', 'This application was decided already');
  const account = decision === 'accept' ? await welcome(ctx, row, user) : user;
  await audit(db, actor.user.id, ACTION_OF[decision], account?.id ?? null, now, { nickname: row.nickname });
  if (decision !== 'wait') await mailDecision(ctx, { ...row, status: STATUS_OF[decision] }, account);
  return detail(ctx);
}

/** POST /admin/beta/:id/mail: send the decision again. */
export async function mailBeta(ctx: AuthContext): Promise<Response> {
  await requireStaff(ctx, 'manageUsers');
  const row = await target(ctx);
  if (row.status !== 'accepted' && row.status !== 'rejected') throw new HttpError(409, 'conflict', 'Nothing was decided yet');
  await checkEmailSend(ctx.deps.db, row.email_hash, null, ctx.deps.now());
  await mailDecision(ctx, row, await findUserByEmailHash(ctx.deps.db, row.email_hash));
  await recordAttempt(ctx.deps.db, row.email_hash, 'email-sent', ctx.deps.now());
  return detail(ctx);
}
