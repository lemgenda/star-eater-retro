/**
 * Staff second factor store (decision 6): an encrypted TOTP secret per
 * staff account, one-time recovery codes, and marking a session as having
 * passed the second factor.
 */
import * as z from 'zod';
import type { SqlDatabase } from '../env.ts';
import { sha256Hex } from './secrets.ts';
import { base64url, fromBase64url } from '../../../../shared/base64url.ts';
import { base32, fromBase32, matchStep, TOTP_SECRET_BYTES } from './totp.ts';

export const RECOVERY_CODES = 8;
const RECOVERY_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const RECOVERY_LENGTH = 10;

const mfaRowSchema = z.object({
  secret_enc: z.string(),
  confirmed_at: z.number().int().nullable(),
  last_step: z.number().int(),
});

async function aesKey(keyText: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', fromBase64url(keyText), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function encrypt(keyText: string, plain: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(keyText), new TextEncoder().encode(plain));
  return `${base64url(iv)}.${base64url(new Uint8Array(data))}`;
}

async function decrypt(keyText: string, sealed: string): Promise<string> {
  const [iv, data] = sealed.split('.');
  if (iv === undefined || data === undefined) throw new RangeError('Bad sealed secret');
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64url(iv) }, await aesKey(keyText), fromBase64url(data));
  return new TextDecoder().decode(plain);
}

export type MfaState = 'none' | 'pending' | 'enrolled';

async function readRow(db: SqlDatabase, userId: string): Promise<z.infer<typeof mfaRowSchema> | null> {
  const row = await db.prepare('SELECT secret_enc, confirmed_at, last_step FROM staff_mfa WHERE user_id = ?').bind(userId).first();
  return row === null ? null : mfaRowSchema.parse(row);
}

export async function mfaState(db: SqlDatabase, userId: string): Promise<MfaState> {
  const row = await readRow(db, userId);
  if (row === null) return 'none';
  return row.confirmed_at === null ? 'pending' : 'enrolled';
}

/** Start (or restart) enrolment; returns the base32 secret to show once. */
export async function beginEnrolment(db: SqlDatabase, keyText: string, userId: string, now: number): Promise<string> {
  const secret = base32(crypto.getRandomValues(new Uint8Array(TOTP_SECRET_BYTES)));
  await db
    .prepare('INSERT OR REPLACE INTO staff_mfa (user_id, secret_enc, confirmed_at, last_step, created_at) VALUES (?, ?, NULL, 0, ?)')
    .bind(userId, await encrypt(keyText, secret), now)
    .run();
  return secret;
}

/** Check a code and consume its step; false when wrong or replayed. */
export async function verifyCode(db: SqlDatabase, keyText: string, userId: string, code: string, now: number): Promise<boolean> {
  const row = await readRow(db, userId);
  if (row === null) return false;
  const secret = fromBase32(await decrypt(keyText, row.secret_enc));
  const step = await matchStep(secret, code, now, row.last_step);
  if (step === null) return false;
  const claimed = await db
    .prepare('UPDATE staff_mfa SET last_step = ? WHERE user_id = ? AND last_step < ?')
    .bind(step, userId, step)
    .run();
  return claimed.meta.changes === 1;
}

function recoveryCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(RECOVERY_LENGTH));
  return [...bytes].map((b) => RECOVERY_ALPHABET[b % RECOVERY_ALPHABET.length] ?? 'a').join('');
}

/** Finish enrolment and issue fresh recovery codes (shown once). */
export async function confirmEnrolment(db: SqlDatabase, userId: string, now: number): Promise<string[]> {
  const codes = Array.from({ length: RECOVERY_CODES }, recoveryCode);
  const hashes = await Promise.all(codes.map((c) => sha256Hex(c)));
  await db.batch([
    db.prepare('UPDATE staff_mfa SET confirmed_at = ? WHERE user_id = ?').bind(now, userId),
    db.prepare('DELETE FROM mfa_recovery WHERE user_id = ?').bind(userId),
    ...hashes.map((h) => db.prepare('INSERT INTO mfa_recovery (user_id, code_hash) VALUES (?, ?)').bind(userId, h)),
  ]);
  return codes;
}

/** Use a recovery code once; false when unknown or used. */
export async function useRecoveryCode(db: SqlDatabase, userId: string, code: string, now: number): Promise<boolean> {
  const hash = await sha256Hex(code.trim().toLowerCase());
  const result = await db
    .prepare('UPDATE mfa_recovery SET used_at = ? WHERE user_id = ? AND code_hash = ? AND used_at IS NULL')
    .bind(now, userId, hash)
    .run();
  return result.meta.changes === 1;
}

export async function markSessionMfa(db: SqlDatabase, idHash: string, now: number): Promise<void> {
  await db.prepare('UPDATE sessions SET mfa_at = ? WHERE id_hash = ?').bind(now, idHash).run();
}

export async function sessionMfaAt(db: SqlDatabase, idHash: string): Promise<number | null> {
  const row = await db.prepare('SELECT mfa_at FROM sessions WHERE id_hash = ?').bind(idHash).first();
  return row === null ? null : z.object({ mfa_at: z.number().int().nullable() }).parse(row).mfa_at;
}

/** Remove a staff member's second factor (on demotion or by another admin). */
export async function clearMfa(db: SqlDatabase, userId: string): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM staff_mfa WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM mfa_recovery WHERE user_id = ?').bind(userId),
  ]);
}
