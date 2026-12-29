/**
 * Profile routes (design Sections 4.4, 9 and 11, phase C): the owner's
 * profile and edits, password and email changes, the sessions list, data
 * export, account deletion, and public profiles by nickname.
 */
import {
  can,
  canUseStyle,
  deleteAccountSchema,
  emailChangeRequestSchema,
  nicknameSchema,
  passwordChangeSchema,
  profileUpdateSchema,
  type Profile,
  type PublicProfile,
  type SessionInfo,
} from '../../../../shared/accounts-contract.ts';
import { BASE_IDS, DECAL_IDS, isCustomColour } from '../../../../shared/ship-colours.ts';
import { weaponColoursSchema, weaponEffectsSchema } from '../../../../shared/weapon-loadout.ts';
import { VISUAL_STYLE_IDS, type VisualStyleId } from '../../../../shared/visual-styles.ts';
import { canonicalFuturisticShipDesign, MODERN_SHIP_DESIGN_IDS } from '../../../../shared/ship-designs.ts';
import { isSantaShipAvailable } from '../../../../shared/seasonal-ships.ts';
import { anonymiseAccount } from '../accounts/account-deletion.ts';
import { audit } from '../accounts/audit.ts';
import { checkEmailSend } from '../accounts/auth-limits.ts';
import { exportAccount } from '../accounts/data-export.ts';
import { dropEmailTokens } from '../accounts/email-tokens.ts';
import { hashPassword } from '../accounts/passwords.ts';
import { ACCOUNT_TOKEN_MAX } from '../../../../shared/account-tokens.ts';
import { nextNickTokenAt, renameForToken } from '../accounts/nick-token.ts';
import { getProfileRow, updateProfile } from '../accounts/profiles.ts';
import { sha256Hex } from '../accounts/secrets.ts';
import {
  clearedSessionCookie,
  listSessions,
  publicSessionId,
  revokeAllSessions,
  revokeSessionByPublicId,
} from '../accounts/sessions.ts';
import { findUserByEmailHash, findUserByNickname, nicknameAvailable, setPasswordHash } from '../accounts/users.ts';
import { HttpError, json } from '../services/http.ts';
import { log } from '../services/log.ts';
import { isBlocked } from '../services/name-filter.ts';
import {
  confirmPassword,
  parse,
  requireUser,
  sendLink,
  sendNotice,
  step,
  tierOfUser,
  type AuthContext,
} from './account-context.ts';
import { publicStatsOf } from './stats.ts';

/** GET /me/profile */
export async function getProfile(ctx: AuthContext): Promise<Response> {
  const { user } = await requireUser(ctx);
  const row = await getProfileRow(ctx.deps.db, user.id);
  if (row === null) throw new HttpError(404, 'notFound', 'No profile');
  const nicknameChangeAt = nextNickTokenAt(row, ctx.deps.now());
  const profile: Profile = {
    nickname: user.nickname ?? '',
    email: user.email,
    tier: tierOfUser(user),
    avatarSeed: row.avatar_seed,
    country: row.country,
    locale: row.locale ?? 'en',
    public: row.public === 1,
    joinedAt: row.created_at,
    nicknameChangeAt,
    // A palette id that left the palette falls back to the default ship; a column holds an id or a custom colour.
    shipBase: BASE_IDS.includes(row.ship_base ?? '') ? row.ship_base : null,
    shipDecal: DECAL_IDS.includes(row.ship_decal ?? '') ? row.ship_decal : null,
    shipBaseCustom: isCustomColour(row.ship_base) ? row.ship_base : null,
    shipDecalCustom: isCustomColour(row.ship_decal) ? row.ship_decal : null,
    // An id that is no longer a style reads as no choice; the game checks the tier itself on every load.
    visualStyle: VISUAL_STYLE_IDS.find((id): id is VisualStyleId => id === row.visual_style) ?? null,
    futuristicDesign: canonicalFuturisticShipDesign(row.futuristic_design),
    modernDesign: MODERN_SHIP_DESIGN_IDS.find((id) => id === row.modern_design) ?? null,
    // A stored effect that is no longer offered reads as no choice.
    weaponColours: weaponColoursSchema.nullable().safeParse(JSON.parse(row.weapon_colours ?? 'null')).data ?? null,
    weaponEffects: weaponEffectsSchema.nullable().safeParse(JSON.parse(row.weapon_effects ?? 'null')).data ?? null,
    tokens: { save: row.save_tokens, load: row.load_tokens, nickname: nicknameChangeAt === null ? ACCOUNT_TOKEN_MAX.nickname : 0, pilot: row.pilot_tokens },
    ageGroup: row.age_group,
    gender: row.gender,
    showAbout: row.show_about === 1,
    portraitAbout: row.portrait_about === 1,
  };
  return json(profile);
}

/** PATCH /me/profile */
export async function patchProfile(ctx: AuthContext): Promise<Response> {
  const { user } = await requireUser(ctx);
  const update = await parse(ctx.request, profileUpdateSchema);
  const tier = tierOfUser(user);
  const base = update.shipBase !== undefined || update.shipBaseCustom !== undefined;
  const decal = update.shipDecal !== undefined || update.shipDecalCustom !== undefined;
  if (base && !can(tier, 'shipBaseColour')) throw new HttpError(403, 'forbidden', 'Ship colours need a Pilot account');
  if (decal && !can(tier, 'shipDecalColour')) throw new HttpError(403, 'forbidden', 'The decal colour needs a Pilot account');
  if (update.modernDesign != null && !canUseStyle(tier, 'modern')) throw new HttpError(403, 'forbidden', 'Modern ships need a Pilot account');
  if (update.weaponColours != null && !canUseStyle(tier, 'modern')) throw new HttpError(403, 'forbidden', 'Weapon colours need a Pilot account');
  if (update.weaponEffects != null && !canUseStyle(tier, 'futuristic')) throw new HttpError(403, 'forbidden', 'Weapon effects need an Ace account');
  if (update.futuristicDesign === 'santa' && !isSantaShipAvailable(new Date(ctx.deps.now()))) {
    throw new HttpError(403, 'forbidden', 'The Santa ship is available from December 15 through January 15');
  }
  if (update.futuristicDesign != null) {
    const canChooseDesign = update.futuristicDesign === 'santa'
      ? canUseStyle(tier, 'modern') || canUseStyle(tier, 'futuristic')
      : canUseStyle(tier, 'futuristic');
    if (!canChooseDesign) throw new HttpError(403, 'forbidden', 'Futuristic ship designs need an Ace account');
  }
  if (update.visualStyle != null && !canUseStyle(tier, update.visualStyle)) {
    throw new HttpError(403, 'forbidden', 'That style needs a higher tier');
  }
  const now = ctx.deps.now();
  const oldNickname = user.nickname ?? '';
  if (update.nickname !== undefined && update.nickname !== oldNickname) {
    const row = await getProfileRow(ctx.deps.db, user.id);
    const wait = row === null ? null : nextNickTokenAt(row, now);
    if (wait !== null) throw new HttpError(409, 'noToken', 'No nickname token left', Math.ceil((wait - now) / 1000));
    if (isBlocked(update.nickname)) throw new HttpError(400, 'nicknameRejected', 'Choose another nickname');
    if (!(await nicknameAvailable(ctx.deps.db, { nickname: update.nickname, userId: user.id, emailHash: user.email_hash }, now))) {
      throw new HttpError(409, 'conflict', 'That nickname is taken');
    }
    if (!(await renameForToken(ctx.deps.db, user.id, update.nickname, now))) throw new HttpError(409, 'noToken', 'No nickname token left');
  }
  await updateProfile(ctx.deps.db, user.id, oldNickname, update, now);
  return getProfile(ctx);
}

/** POST /me/password: other sessions end, this one stays. */
export async function changePassword(ctx: AuthContext): Promise<Response> {
  const { user, session } = await requireUser(ctx);
  const body = await parse(ctx.request, passwordChangeSchema);
  await confirmPassword(ctx, user, body.current);
  const now = ctx.deps.now();
  await setPasswordHash(ctx.deps.db, user.id, await hashPassword(body.next, ctx.accounts.passwordIterations), now);
  await revokeAllSessions(ctx.deps.db, user.id, session.idHash);
  await dropEmailTokens(ctx.deps.db, user.id);
  await sendNotice(ctx, user.email, 'password-changed', user.locale);
  return step('signedIn');
}

/** POST /me/email: a confirmation link to the new address; nothing changes until it is used. */
export async function requestEmailChange(ctx: AuthContext): Promise<Response> {
  const { user } = await requireUser(ctx);
  const body = await parse(ctx.request, emailChangeRequestSchema);
  await confirmPassword(ctx, user, body.password);
  const emailHash = await sha256Hex(body.email);
  await checkEmailSend(ctx.deps.db, emailHash, ctx.clientHash, ctx.deps.now());
  // A taken address gets no link but the same answer, so it is not revealed.
  if ((await findUserByEmailHash(ctx.deps.db, emailHash)) === null) {
    await sendLink(ctx, { userId: user.id, to: body.email, emailHash, purpose: 'email-change', locale: body.locale, newEmail: body.email });
  }
  return step('checkEmail', 202);
}

/** GET /me/sessions */
export async function getSessions(ctx: AuthContext): Promise<Response> {
  const { user, session } = await requireUser(ctx);
  const sessions: SessionInfo[] = (await listSessions(ctx.deps.db, user.id, ctx.deps.now())).map((s) => ({
    id: publicSessionId(s.idHash),
    userAgent: s.userAgent,
    createdAt: s.createdAt,
    lastSeen: s.lastSeen,
    current: s.idHash === session.idHash,
  }));
  return json({ sessions });
}

/** DELETE /me/sessions/:id */
export async function deleteSession(ctx: AuthContext): Promise<Response> {
  const { user, session } = await requireUser(ctx);
  const id = ctx.params[0] ?? '';
  if (!(await revokeSessionByPublicId(ctx.deps.db, user.id, id))) throw new HttpError(404, 'notFound', 'No such session');
  if (publicSessionId(session.idHash) === id) return step('signedOut', 200, { 'set-cookie': clearedSessionCookie() });
  return step('signedIn');
}

/** GET /me/export: a JSON download of every row about the account. */
export async function exportData(ctx: AuthContext): Promise<Response> {
  const { user } = await requireUser(ctx);
  const data = await exportAccount(ctx.deps, user.id, ctx.deps.now());
  return json(data, 200, { 'content-disposition': 'attachment; filename="star-eater-account.json"', 'cache-control': 'no-store' });
}

/** DELETE /me: the password confirms; the account is anonymised at once. */
export async function deleteAccount(ctx: AuthContext): Promise<Response> {
  const { user } = await requireUser(ctx);
  const body = await parse(ctx.request, deleteAccountSchema);
  await confirmPassword(ctx, user, body.password);
  if (user.role === 'admin') throw new HttpError(403, 'forbidden', 'An admin account cannot delete itself');
  const now = ctx.deps.now();
  await anonymiseAccount(ctx.deps, user.id, now);
  await audit(ctx.deps.db, user.id, 'self-delete', user.id, now);
  await sendNotice(ctx, user.email, 'account-deleted', user.locale);
  return step('signedOut', 200, { 'set-cookie': clearedSessionCookie() });
}

/** The name in an address; null when it is no valid text. */
function nameInPath(part: string): string | null {
  try {
    return decodeURIComponent(part);
  } catch (error) {
    if (!(error instanceof URIError)) throw error;
    log('warning', 'profiles.badName', { part });
    return null;
  }
}

/** GET /profiles/:nickname: private profiles show only the nickname. */
export async function getPublicProfile(ctx: AuthContext): Promise<Response> {
  const parsed = nicknameSchema.safeParse(nameInPath(ctx.params[0] ?? ''));
  const user = parsed.success ? await findUserByNickname(ctx.deps.db, parsed.data) : null;
  const row = user?.status === 'active' ? await getProfileRow(ctx.deps.db, user.id) : null;
  if (user === null || row === null) throw new HttpError(404, 'notFound', 'No such pilot');
  const shown = row.public === 1;
  const about = shown && row.show_about === 1;
  const profile: PublicProfile = {
    nickname: user.nickname ?? '',
    public: shown,
    tier: shown ? tierOfUser(user) : null,
    avatarSeed: shown ? row.avatar_seed : null,
    country: shown ? row.country : null,
    joinedAt: shown ? row.created_at : null,
    ageGroup: about ? row.age_group : null,
    gender: about ? row.gender : null,
    stats: shown ? await publicStatsOf(ctx.deps.db, user.id, ctx.deps.now()) : null,
  };
  return json(profile);
}
