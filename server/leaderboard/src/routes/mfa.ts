/**
 * Staff second factor routes (decision 6): status, enrolment with an
 * authenticator app, and verifying this session with a code or a
 * recovery code.
 */
import { mfaCodeSchema, mfaEnrolRequestSchema, type MfaStatus } from '../../../../shared/accounts-contract.ts';
import { audit } from '../accounts/audit.ts';
import { checkLogin, recordAttempt } from '../accounts/auth-limits.ts';
import {
  beginEnrolment,
  confirmEnrolment,
  markSessionMfa,
  mfaState,
  sessionMfaAt,
  useRecoveryCode,
  verifyCode,
} from '../accounts/mfa.ts';
import { otpauthUri } from '../accounts/totp.ts';
import { HttpError, json } from '../services/http.ts';
import { confirmPassword, parse, requireUser, type AuthContext, type SignedIn } from './account-context.ts';
import { isStaff, mfaKeyOf } from './staff-guard.ts';

const ISSUER = 'Star Eater Retro';

async function requireStaffUser(ctx: AuthContext): Promise<SignedIn> {
  const signedIn = await requireUser(ctx);
  if (!isStaff(signedIn)) throw new HttpError(403, 'forbidden', 'Only staff accounts use a second factor');
  return signedIn;
}

/** GET /me/mfa */
export async function status(ctx: AuthContext): Promise<Response> {
  const { user, session } = await requireStaffUser(ctx);
  const body: MfaStatus = {
    state: await mfaState(ctx.deps.db, user.id),
    verified: (await sessionMfaAt(ctx.deps.db, session.idHash)) !== null,
  };
  return json(body);
}

/** POST /me/mfa/enrol: re-enrolling an enrolled account needs a verified session. */
export async function enrol(ctx: AuthContext): Promise<Response> {
  const key = mfaKeyOf(ctx);
  const { user, session } = await requireStaffUser(ctx);
  const body = await parse(ctx.request, mfaEnrolRequestSchema);
  await confirmPassword(ctx, user, body.password);
  const enrolled = (await mfaState(ctx.deps.db, user.id)) === 'enrolled';
  if (enrolled && (await sessionMfaAt(ctx.deps.db, session.idHash)) === null) {
    throw new HttpError(401, 'mfaRequired', 'Confirm your current second factor first');
  }
  const secret = await beginEnrolment(ctx.deps.db, key, user.id, ctx.deps.now());
  return json({ secret, uri: otpauthUri(ISSUER, user.nickname ?? user.id, secret) });
}

/** A wrong code counts like a failed sign-in, so codes cannot be guessed quickly. */
async function checkCode(ctx: AuthContext, signedIn: SignedIn, allowRecovery: boolean): Promise<void> {
  const key = mfaKeyOf(ctx);
  const body = await parse(ctx.request, mfaCodeSchema);
  const now = ctx.deps.now();
  const keys = [`mfa:${signedIn.user.id}`];
  await checkLogin(ctx.deps.db, keys, now);
  const ok =
    'code' in body
      ? await verifyCode(ctx.deps.db, key, signedIn.user.id, body.code, now)
      : allowRecovery && (await useRecoveryCode(ctx.deps.db, signedIn.user.id, body.recoveryCode, now));
  if (!ok) {
    for (const k of keys) await recordAttempt(ctx.deps.db, k, 'login-failed', now);
    throw new HttpError(401, 'unauthorized', 'Wrong code');
  }
}

/** POST /me/mfa/confirm: the first code from the app; answers the recovery codes once. */
export async function confirm(ctx: AuthContext): Promise<Response> {
  const signedIn = await requireStaffUser(ctx);
  if ((await mfaState(ctx.deps.db, signedIn.user.id)) !== 'pending') throw new HttpError(409, 'conflict', 'Start enrolment first');
  await checkCode(ctx, signedIn, false);
  const now = ctx.deps.now();
  const recoveryCodes = await confirmEnrolment(ctx.deps.db, signedIn.user.id, now);
  await markSessionMfa(ctx.deps.db, signedIn.session.idHash, now);
  await audit(ctx.deps.db, signedIn.user.id, 'mfa-enrolled', signedIn.user.id, now);
  return json({ recoveryCodes });
}

/** POST /me/mfa/verify: unlock staff tools for this session. */
export async function verify(ctx: AuthContext): Promise<Response> {
  const signedIn = await requireStaffUser(ctx);
  if ((await mfaState(ctx.deps.db, signedIn.user.id)) !== 'enrolled') throw new HttpError(409, 'conflict', 'Enrol first');
  await checkCode(ctx, signedIn, true);
  await markSessionMfa(ctx.deps.db, signedIn.session.idHash, ctx.deps.now());
  return json({ state: 'enrolled', verified: true } satisfies MfaStatus);
}
