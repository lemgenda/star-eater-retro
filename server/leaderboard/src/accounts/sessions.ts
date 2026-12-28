/**
 * Sessions (design Section 3): the cookie carries a random secret; the
 * table keeps only its hash. Full sessions slide to 30 days on use; setup
 * sessions last 15 minutes and never slide. Rotation replaces the secret
 * on login and privilege change; revocation ends one or every session.
 */
import * as z from 'zod';
import { SESSION_TTL_MS, SETUP_SESSION_TTL_MS } from '../../../../shared/accounts-contract.ts';
import type { SqlDatabase } from '../env.ts';
import { sessionRowSchema } from '../services/rows.ts';
import { newSecret, sha256Hex } from './secrets.ts';

export const SESSION_COOKIE = '__Host-session';
/** Write the sliding expiry at most this often, to spare database writes. */
const TOUCH_INTERVAL_MS = 60 * 60 * 1000;

export type SessionKind = 'setup' | 'full';

export interface Session {
  readonly idHash: string;
  readonly userId: string;
  readonly kind: SessionKind;
  readonly expiresAt: number;
}

export interface IssuedSession {
  /** The cookie value; never stored. */
  readonly secret: string;
  readonly session: Session;
}

const ttl = (kind: SessionKind): number => (kind === 'full' ? SESSION_TTL_MS : SETUP_SESSION_TTL_MS);

export async function createSession(
  db: SqlDatabase,
  userId: string,
  kind: SessionKind,
  now: number,
  userAgent: string | null,
): Promise<IssuedSession> {
  const secret = newSecret();
  const idHash = await sha256Hex(secret);
  const expiresAt = now + ttl(kind);
  await db
    .prepare(
      'INSERT INTO sessions (id_hash, user_id, kind, created_at, last_seen, expires_at, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .bind(idHash, userId, kind, now, now, expiresAt, userAgent === null ? null : userAgent.slice(0, 200))
    .run();
  return { secret, session: { idHash, userId, kind, expiresAt } };
}

/** The live session for a cookie secret, extending a full one; null when absent or expired. */
export async function readSession(db: SqlDatabase, secret: string, now: number): Promise<Session | null> {
  const idHash = await sha256Hex(secret);
  const row = await db
    .prepare('SELECT user_id, kind, last_seen, expires_at FROM sessions WHERE id_hash = ?')
    .bind(idHash)
    .first();
  if (row === null) return null;
  const { user_id: userId, kind, last_seen: lastSeen, expires_at: expiresAt } = sessionRowSchema.parse(row);
  if (expiresAt <= now) return null;
  if (kind === 'full' && now - lastSeen >= TOUCH_INTERVAL_MS) {
    const extended = now + SESSION_TTL_MS;
    await db.prepare('UPDATE sessions SET last_seen = ?, expires_at = ? WHERE id_hash = ?').bind(now, extended, idHash).run();
    return { idHash, userId, kind, expiresAt: extended };
  }
  return { idHash, userId, kind, expiresAt };
}

export async function revokeSession(db: SqlDatabase, idHash: string): Promise<void> {
  await db.prepare('DELETE FROM sessions WHERE id_hash = ?').bind(idHash).run();
}

/** End every session of a user, optionally keeping one (the current device). */
export async function revokeAllSessions(db: SqlDatabase, userId: string, keepIdHash: string | null = null): Promise<number> {
  const result = await db
    .prepare('DELETE FROM sessions WHERE user_id = ? AND id_hash IS NOT ?')
    .bind(userId, keepIdHash)
    .run();
  return result.meta.changes;
}

/** Replace a session's secret, keeping its user and kind. */
export async function rotateSession(
  db: SqlDatabase,
  old: Session,
  kind: SessionKind,
  now: number,
  userAgent: string | null,
): Promise<IssuedSession> {
  await revokeSession(db, old.idHash);
  return createSession(db, old.userId, kind, now, userAgent);
}

/**
 * `Set-Cookie` for a session: host-only, HTTPS-only, invisible to scripts.
 * The `__Host-` prefix makes browsers drop the cookie unless its `Path` is
 * `/`, so the path is never narrowed to the API's folder.
 */
export function sessionCookie(secret: string, expiresAt: number, now: number): string {
  const maxAge = Math.max(0, Math.floor((expiresAt - now) / 1000));
  return `${SESSION_COOKIE}=${secret}; Path=/; Max-Age=${String(maxAge)}; HttpOnly; Secure; SameSite=Lax`;
}

export const clearedSessionCookie = (): string =>
  `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

/**
 * The same cookie for a page of another site (GitHub Pages, the local dev
 * server): browsers drop a `Lax` cookie there. `Partitioned` ties it to that
 * one site, so no third site can use it.
 */
export const crossSiteCookie = (cookie: string): string => cookie.replace('SameSite=Lax', 'SameSite=None; Partitioned');

/** The session secret from a `Cookie` header, if present. */
export function sessionSecretOf(cookieHeader: string | null): string | null {
  if (cookieHeader === null) return null;
  for (const part of cookieHeader.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === SESSION_COOKIE) {
      const value = rest.join('=');
      return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null;
    }
  }
  return null;
}

/** Length of the public session id: a prefix of the stored hash, never the cookie. */
const PUBLIC_ID_LENGTH = 16;

export const publicSessionId = (idHash: string): string => idHash.slice(0, PUBLIC_ID_LENGTH);

export interface SessionListing {
  readonly idHash: string;
  readonly userAgent: string | null;
  readonly createdAt: number;
  readonly lastSeen: number;
}

const listingRowSchema = z.object({
  id_hash: z.string(),
  user_agent: z.string().nullable(),
  created_at: z.number().int(),
  last_seen: z.number().int(),
});

/** Live full sessions of one account, most recently used first. */
export async function listSessions(db: SqlDatabase, userId: string, now: number): Promise<SessionListing[]> {
  const { results } = await db
    .prepare(
      "SELECT id_hash, user_agent, created_at, last_seen FROM sessions WHERE user_id = ? AND kind = 'full' AND expires_at > ? ORDER BY last_seen DESC",
    )
    .bind(userId, now)
    .all();
  return results.map((row) => {
    const r = listingRowSchema.parse(row);
    return { idHash: r.id_hash, userAgent: r.user_agent, createdAt: r.created_at, lastSeen: r.last_seen };
  });
}

/** End one of the account's own sessions by its public id; false when none matched. */
export async function revokeSessionByPublicId(db: SqlDatabase, userId: string, publicId: string): Promise<boolean> {
  const result = await db
    .prepare('DELETE FROM sessions WHERE user_id = ? AND substr(id_hash, 1, ?) = ?')
    .bind(userId, PUBLIC_ID_LENGTH, publicId)
    .run();
  return result.meta.changes > 0;
}
