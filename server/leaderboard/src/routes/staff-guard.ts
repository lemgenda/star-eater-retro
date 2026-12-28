/**
 * Staff access (design Section 3): the right comes from the tier, and
 * every staff route also needs a session that passed the second factor.
 */
import { can, type Right } from '../../../../shared/accounts-contract.ts';
import { isStaffRole } from '../../../../shared/roles.ts';
import { mfaState, sessionMfaAt } from '../accounts/mfa.ts';
import { HttpError } from '../services/http.ts';
import { requireUser, tierOfUser, type AuthContext, type SignedIn } from './account-context.ts';

export const isStaff = (signedIn: SignedIn): boolean => isStaffRole(signedIn.user.role);

/** The MFA key, or 503 while staff tools are not configured. */
export function mfaKeyOf(ctx: AuthContext): string {
  if (ctx.accounts.mfaKey === null) throw new HttpError(503, 'unavailable', 'Staff tools are not configured');
  return ctx.accounts.mfaKey;
}

export async function requireStaff(ctx: AuthContext, right: Right): Promise<SignedIn> {
  mfaKeyOf(ctx);
  const signedIn = await requireUser(ctx);
  if (!can(tierOfUser(signedIn.user), right)) throw new HttpError(403, 'forbidden', 'Not allowed');
  const enrolled = (await mfaState(ctx.deps.db, signedIn.user.id)) === 'enrolled';
  if (!enrolled || (await sessionMfaAt(ctx.deps.db, signedIn.session.idHash)) === null) {
    throw new HttpError(401, 'mfaRequired', 'Confirm your second factor first');
  }
  return signedIn;
}
