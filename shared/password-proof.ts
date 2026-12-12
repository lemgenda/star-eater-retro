/**
 * Password proofs (accounts decision 5, revised in v0.26.0). The browser
 * stretches the password with PBKDF2-HMAC-SHA256 at OWASP strength over the
 * account's random salt and sends only the result, the proof. The Worker
 * stores a cheap salted hash of the proof, which fits the Workers Free CPU
 * limit; a stolen database still costs an attacker the full stretching for
 * every guess, per account.
 */
import * as z from 'zod';
import { base64url, fromBase64url } from './base64url.ts';

export const PROOF_ITERATIONS = 600_000;
export const PASSWORD_SALT_BYTES = 16;
const PROOF_BITS = 256;

/** 32 bytes in base64url. */
export const passwordProofSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'Not a password proof');
/** 16 bytes in base64url. */
export const passwordSaltSchema = z.string().regex(/^[A-Za-z0-9_-]{22}$/, 'Not a password salt');

export async function passwordProof(password: string, salt: string, iterations = PROOF_ITERATIONS): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFKC')), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64url(salt), iterations },
    key,
    PROOF_BITS,
  );
  return base64url(new Uint8Array(bits));
}
