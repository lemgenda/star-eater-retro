/** Account rows: lookup, creation, consents and first-time setup. */
import * as z from 'zod';
import {
  CONSENT_VERSION,
  ACCOUNT_STATUSES,
  type ConsentKind,
} from '../../../../shared/accounts-contract.ts';
import { ROLES, type Role } from '../../../../shared/roles.ts';
import { GIVEN_RANKS } from '../../../../shared/pilot-rank.ts';
import { PASSWORD_SALT_BYTES } from '../../../../shared/password-proof.ts';
import type { SqlDatabase } from '../env.ts';
import { base64url } from '../../../../shared/base64url.ts';
import { countOf } from '../services/rows.ts';

const userRowSchema = z.object({
  id: z.string(),
  email: z.string(),
  nickname: z.string().nullable(),
  password_hash: z.string().nullable(),
  role: z.enum(ROLES),
  tester_since: z.number().int().nullable(),
  tester_notice: z.number().int(),
  test_ships: z.number().int(),
  uploads_url: z.string().nullable(),
  email_hash: z.string(),
  status: z.enum(ACCOUNT_STATUSES),
  endless_unlocked: z.number().int(),
  given_rank: z.enum(GIVEN_RANKS).nullable(),
  locale: z.enum(['en', 'hr']).nullable(),
});

/** The table keeps the role of a beta tester in a column of its own (migration 0021). */
export const roleOf = (row: { readonly role: Role; readonly tester_since: number | null }): Role =>
  row.role === 'player' && row.tester_since !== null ? 'tester' : row.role;

export type UserRow = z.infer<typeof userRowSchema>;

const SELECT_USER =
  'SELECT u.id, u.email, u.email_hash, u.nickname, u.password_hash, u.role, u.tester_since, u.tester_notice, u.test_ships, u.uploads_url, u.status, u.endless_unlocked, u.given_rank, p.locale FROM users u LEFT JOIN profiles p ON p.user_id = u.id';

const parseUser = (row: Record<string, unknown> | null): UserRow | null => {
  if (row === null) return null;
  const user = userRowSchema.parse(row);
  return { ...user, role: roleOf(user) };
};

export async function findUserByEmailHash(db: SqlDatabase, emailHash: string): Promise<UserRow | null> {
  return parseUser(await db.prepare(`${SELECT_USER} WHERE u.email_hash = ?`).bind(emailHash).first());
}

export async function getUser(db: SqlDatabase, id: string): Promise<UserRow | null> {
  return parseUser(await db.prepare(`${SELECT_USER} WHERE u.id = ?`).bind(id).first());
}

/** A pending account and its sign-up consents, in one transaction. */
export async function createPendingUser(
  db: SqlDatabase,
  id: string,
  email: string,
  emailHash: string,
  consents: readonly ConsentKind[],
  now: number,
  clientHash: string | null,
): Promise<void> {
  await db.batch([
    db
      .prepare('INSERT INTO users (id, email_hash, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .bind(id, emailHash, email, now, now),
    ...consents.map((kind) =>
      db
        .prepare('INSERT INTO consents (user_id, kind, version, granted_at, ip_hash) VALUES (?, ?, ?, ?, ?)')
        .bind(id, kind, CONSENT_VERSION, now, clientHash),
    ),
  ]);
}

export const SIGNUP_CONSENTS: readonly ConsentKind[] = ['signup-link', 'terms', 'privacy', 'age-16'];

export async function hasConsents(db: SqlDatabase, userId: string): Promise<boolean> {
  return countOf(await db.prepare('SELECT COUNT(*) AS n FROM consents WHERE user_id = ?').bind(userId).first()) > 0;
}

export async function addConsents(
  db: SqlDatabase,
  userId: string,
  kinds: readonly ConsentKind[],
  now: number,
  clientHash: string | null,
): Promise<void> {
  await db.batch(
    kinds.map((kind) =>
      db
        .prepare('INSERT INTO consents (user_id, kind, version, granted_at, ip_hash) VALUES (?, ?, ?, ?, ?)')
        .bind(userId, kind, CONSENT_VERSION, now, clientHash),
    ),
  );
}

export interface NicknameWish {
  readonly nickname: string;
  /** The account that wants it; null for an applicant without one. */
  readonly userId: string | null;
  readonly emailHash: string;
}

/** Free when no other account uses it or holds it reserved, and no other beta application waits with it. */
export async function nicknameAvailable(db: SqlDatabase, wish: NicknameWish, now: number): Promise<boolean> {
  const { nickname, emailHash } = wish;
  const userId = wish.userId ?? '';
  const taken = countOf(
    await db.prepare('SELECT COUNT(*) AS n FROM users WHERE nickname = ? AND id != ?').bind(nickname, userId).first(),
  );
  const reserved = countOf(
    await db
      .prepare('SELECT COUNT(*) AS n FROM nickname_reservations WHERE nickname = ? AND user_id != ? AND until > ?')
      .bind(nickname, userId, now)
      .first(),
  );
  const wanted = countOf(
    await db
      .prepare("SELECT COUNT(*) AS n FROM beta_applications WHERE nickname = ? AND email_hash != ? AND status IN ('new', 'waiting', 'accepted')")
      .bind(nickname, emailHash)
      .first(),
  );
  return taken === 0 && reserved === 0 && wanted === 0;
}

export interface SetupDetails {
  readonly nickname: string;
  readonly passwordHash: string;
  readonly locale: 'en' | 'hr';
  readonly public: boolean;
  readonly avatarSeed: number;
}

/** Activate a pending account with its nickname, password and profile. */
export async function completeSetup(db: SqlDatabase, userId: string, d: SetupDetails, now: number): Promise<void> {
  await db.batch([
    db
      .prepare(
        "UPDATE users SET nickname = ?, password_hash = ?, status = 'active', updated_at = ? WHERE id = ? AND status = 'pending'",
      )
      .bind(d.nickname, d.passwordHash, now, userId),
    db
      .prepare(
        "INSERT INTO profiles (user_id, avatar_seed, locale, public, hangar_json, meta_json, updated_at) VALUES (?, ?, ?, ?, '{}', '{}', ?)",
      )
      .bind(userId, d.avatarSeed, d.locale, d.public ? 1 : 0, now),
  ]);
}

export async function setPasswordHash(db: SqlDatabase, userId: string, passwordHash: string, now: number): Promise<void> {
  await db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').bind(passwordHash, now, userId).run();
}

/**
 * A new address, also on the player's beta application, which is found by its
 * address. One the player sent from the new address gives way to it.
 */
export async function changeEmail(db: SqlDatabase, userId: string, email: string, emailHash: string, now: number): Promise<void> {
  const own = 'SELECT email_hash FROM users WHERE id = ?';
  await db.batch([
    db
      .prepare(`DELETE FROM beta_applications WHERE email_hash = ? AND EXISTS (SELECT 1 FROM beta_applications WHERE email_hash = (${own}))`)
      .bind(emailHash, userId),
    db.prepare(`UPDATE beta_applications SET email = ?, email_hash = ? WHERE email_hash = (${own})`).bind(email, emailHash, userId),
    db.prepare('UPDATE users SET email = ?, email_hash = ?, updated_at = ? WHERE id = ?').bind(email, emailHash, now, userId),
  ]);
}

export async function findUserByNickname(db: SqlDatabase, nickname: string): Promise<UserRow | null> {
  return parseUser(await db.prepare(`${SELECT_USER} WHERE u.nickname = ?`).bind(nickname).first());
}

/**
 * The account's password salt for the browser's proof, made on first
 * request; it never changes, so a new email keeps the same password.
 */
export async function passwordSalt(db: SqlDatabase, userId: string): Promise<string> {
  const fresh = base64url(crypto.getRandomValues(new Uint8Array(PASSWORD_SALT_BYTES)));
  await db.prepare('UPDATE users SET password_salt = ? WHERE id = ? AND password_salt IS NULL').bind(fresh, userId).run();
  const row = await db.prepare('SELECT password_salt FROM users WHERE id = ?').bind(userId).first();
  const salt = row?.['password_salt'];
  return typeof salt === 'string' ? salt : fresh;
}
