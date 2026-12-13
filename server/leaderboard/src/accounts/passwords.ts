/**
 * Storage hash of a password proof (decision 5, revised in v0.26.0): the
 * browser already stretched the password at OWASP strength
 * (`shared/password-proof.ts`), so the Worker adds a 16-byte random salt
 * and a few PBKDF2-HMAC-SHA256 rounds, within the Workers Free CPU limit.
 * Stored as `pbkdf2-sha256$<iterations>$<salt>$<hash>` (base64url), so the
 * count can rise later: `needsRehash` tells the login route to re-hash.
 */
import { timingSafeEqual } from './secrets.ts';
import { base64url, fromBase64url } from '../../../../shared/base64url.ts';

export const PBKDF2_ITERATIONS = 1_000;
const SALT_BYTES = 16;
const KEY_BITS = 256;
const SCHEME = 'pbkdf2-sha256';

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, KEY_BITS);
  return new Uint8Array(bits);
}

export async function hashPassword(password: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derive(password, salt, iterations);
  return `${SCHEME}$${String(iterations)}$${base64url(salt)}$${base64url(hash)}`;
}

interface Parsed {
  readonly iterations: number;
  readonly salt: Uint8Array<ArrayBuffer>;
  readonly hash: Uint8Array;
}

function parse(stored: string): Parsed | null {
  const [scheme, iter, salt, hash] = stored.split('$');
  const iterations = Number(iter);
  if (scheme !== SCHEME || !Number.isInteger(iterations) || iterations < 1 || salt === undefined || hash === undefined) {
    return null;
  }
  return { iterations, salt: fromBase64url(salt), hash: fromBase64url(hash) };
}

/** False for a wrong password or an unreadable stored hash. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parse(stored);
  if (parsed === null) return false;
  return timingSafeEqual(await derive(password, parsed.salt, parsed.iterations), parsed.hash);
}

export function needsRehash(stored: string, iterations = PBKDF2_ITERATIONS): boolean {
  const parsed = parse(stored);
  return parsed === null || parsed.iterations < iterations;
}
