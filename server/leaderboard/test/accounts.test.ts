import { beforeEach, describe, expect, it } from 'vitest';
import { PROOF_ITERATIONS, passwordProof } from '../../../shared/password-proof.ts';
import {
  can,
  EMAIL_LINK_TTL_MS,
  emailSchema,
  nicknameSchema,
  passwordSchema,
  RIGHTS,
  SESSION_TTL_MS,
  SETUP_SESSION_TTL_MS,
  tierOf,
  TIERS,
} from '../../../shared/accounts-contract.ts';
import { audit } from '../src/accounts/audit.ts';
import { consumeEmailToken, issueEmailToken } from '../src/accounts/email-tokens.ts';
import { hashPassword, needsRehash, PBKDF2_ITERATIONS, verifyPassword } from '../src/accounts/passwords.ts';
import { newSecret, sha256Hex } from '../src/accounts/secrets.ts';
import {
  createSession,
  readSession,
  revokeAllSessions,
  rotateSession,
  sessionCookie,
  sessionSecretOf,
  SESSION_COOKIE,
} from '../src/accounts/sessions.ts';
import { cleanup } from '../src/services/cleanup.ts';
import { freshDb, testDeps, type FakeD1, type TestDeps } from './helpers/sql-fake.ts';

const FAST = 10;
const USER = 'user-1';

let db: FakeD1;
let deps: TestDeps;

beforeEach(async () => {
  db = await freshDb();
  deps = testDeps(db);
  db.raw.run(
    "INSERT INTO users (id, email_hash, email, created_at, updated_at) VALUES (?, 'h1', 'ace@example.com', ?, ?)",
    [USER, deps.clock, deps.clock],
  );
});

const count = (sql: string, ...values: (string | number)[]): number =>
  Number(db.raw.exec(sql, values)[0]?.values[0]?.[0] ?? -1);

describe('accounts contract', () => {
  it('normalises emails and rejects bad ones', () => {
    expect(emailSchema.parse('  Ace@Example.COM ')).toBe('ace@example.com');
    expect(emailSchema.safeParse('not-an-email').success).toBe(false);
    expect(emailSchema.safeParse(`${'a'.repeat(250)}@x.io`).success).toBe(false);
  });

  it('applies the leaderboard name rules with at least 3 characters', () => {
    expect(nicknameSchema.parse('  Star   Ace ')).toBe('Star Ace');
    expect(nicknameSchema.safeParse('Al').success).toBe(false);
    expect(nicknameSchema.safeParse('bad<name>').success).toBe(false);
  });

  it('asks only for a length of 12 to 128 characters in passwords', () => {
    expect(passwordSchema.safeParse('short pass').success).toBe(false);
    expect(passwordSchema.safeParse('correct horse battery').success).toBe(true);
    expect(passwordSchema.safeParse('x'.repeat(129)).success).toBe(false);
  });

  it('derives the tier from role and progress', () => {
    expect(tierOf(null)).toBe('tourist');
    expect(tierOf({ role: 'player', endlessUnlocked: false, givenRank: null })).toBe('pilot');
    expect(tierOf({ role: 'player', endlessUnlocked: true, givenRank: null })).toBe('ace');
    expect(tierOf({ role: 'moderator', endlessUnlocked: false, givenRank: null })).toBe('moderator');
    expect(tierOf({ role: 'admin', endlessUnlocked: false, givenRank: null })).toBe('admin');
  });

  it('lets a rank given by hand take the place of the earned one, for players only', () => {
    expect(tierOf({ role: 'player', endlessUnlocked: true, givenRank: 'pilot' })).toBe('pilot');
    for (const givenRank of ['ace', 'elite', 'veteran'] as const) {
      expect(tierOf({ role: 'player', endlessUnlocked: false, givenRank })).toBe('ace');
    }
    expect(tierOf({ role: 'moderator', endlessUnlocked: false, givenRank: 'pilot' })).toBe('moderator');
  });

  it('matches the rights table of design Section 5', () => {
    expect(can('tourist', 'playCampaign')).toBe(true);
    expect(can('tourist', 'playEndless')).toBe(false);
    expect(can('pilot', 'playEndless')).toBe(true);
    expect(can('pilot', 'endlessAutosave')).toBe(false);
    expect(can('tourist', 'cloudProgress')).toBe(false);
    expect(can('pilot', 'shipBaseColour')).toBe(true);
    expect(can('pilot', 'shipDecalColour')).toBe(true);
    expect(can('pilot', 'saveTokens')).toBe(false);
    expect(can('ace', 'saveTokens')).toBe(true);
    expect(can('ace', 'endlessAutosave')).toBe(true);
    expect(can('ace', 'moderate')).toBe(false);
    expect(can('moderator', 'moderate')).toBe(true);
    expect(can('moderator', 'manageUsers')).toBe(false);
    expect(can('moderator', 'devTools')).toBe(false);
    for (const right of RIGHTS) expect(can('admin', right)).toBe(true);
  });

  it('gives every tier at least the rights of the tier below it', () => {
    for (let i = 1; i < TIERS.length; i++) {
      const lower = TIERS[i - 1];
      const upper = TIERS[i];
      if (lower === undefined || upper === undefined) throw new Error('tier list');
      for (const right of RIGHTS) if (can(lower, right)) expect(can(upper, right)).toBe(true);
    }
  });
});

describe('secrets', () => {
  it('makes 43-character base64url secrets that differ every time', () => {
    const a = newSecret();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newSecret()).not.toBe(a);
  });

  it('hashes to SHA-256 hex', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('passwords (decision 5)', () => {
  it('verifies the right password only, and salts every hash', async () => {
    const stored = await hashPassword('correct horse battery', FAST);
    expect(stored).toMatch(/^pbkdf2-sha256\$10\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/);
    expect(await verifyPassword('correct horse battery', stored)).toBe(true);
    expect(await verifyPassword('correct horse batterz', stored)).toBe(false);
    expect(await hashPassword('correct horse battery', FAST)).not.toBe(stored);
  });

  it('stretches at OWASP strength in the browser and flags weaker stored hashes for rehash', async () => {
    expect(PROOF_ITERATIONS).toBeGreaterThanOrEqual(600_000);
    // The Worker's own rounds stay small enough for the Workers Free CPU limit.
    expect(PBKDF2_ITERATIONS).toBeLessThanOrEqual(10_000);
    expect(needsRehash(await hashPassword('correct horse battery', FAST))).toBe(true);
    expect(needsRehash(`pbkdf2-sha256$${String(PBKDF2_ITERATIONS)}$c2FsdA$aGFzaA`)).toBe(false);
  });

  it('rejects unreadable stored hashes', async () => {
    expect(await verifyPassword('anything at all', 'md5$abc')).toBe(false);
    expect(needsRehash('garbage')).toBe(true);
  });
});

describe('password proofs', () => {
  it('derives the same 43-character proof from the same password and salt', async () => {
    const salt = 'AAECAwQFBgcICQoLDA0ODw';
    const proof = await passwordProof('correct horse battery', salt, 1000);
    expect(proof).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await passwordProof('correct horse battery', salt, 1000)).toBe(proof);
    expect(await passwordProof('correct horse battery', 'AAECAwQFBgcICQoLDA0OEA', 1000)).not.toBe(proof);
    expect(await passwordProof('correct horse batterz', salt, 1000)).not.toBe(proof);
  });
});

describe('sessions', () => {
  it('stores only the hash of the cookie secret', async () => {
    const { secret } = await createSession(db, USER, 'full', deps.clock, 'test agent');
    expect(count('SELECT COUNT(*) FROM sessions WHERE id_hash = ?', secret)).toBe(0);
    expect(count('SELECT COUNT(*) FROM sessions WHERE id_hash = ?', await sha256Hex(secret))).toBe(1);
  });

  it('slides a full session on use and ends it once expired', async () => {
    const { secret } = await createSession(db, USER, 'full', deps.clock, null);
    deps.clock += SESSION_TTL_MS - 1000;
    const live = await readSession(db, secret, deps.clock);
    expect(live?.expiresAt).toBe(deps.clock + SESSION_TTL_MS);
    deps.clock += SESSION_TTL_MS;
    expect(await readSession(db, secret, deps.clock)).toBeNull();
  });

  it('never slides a setup session', async () => {
    const { secret } = await createSession(db, USER, 'setup', deps.clock, null);
    deps.clock += SETUP_SESSION_TTL_MS + 1;
    expect(await readSession(db, secret, deps.clock)).toBeNull();
  });

  it('rotates to a new secret and signs out other devices on demand', async () => {
    const a = await createSession(db, USER, 'setup', deps.clock, null);
    const b = await createSession(db, USER, 'full', deps.clock, null);
    const rotated = await rotateSession(db, a.session, 'full', deps.clock, null);
    expect(await readSession(db, a.secret, deps.clock)).toBeNull();
    expect((await readSession(db, rotated.secret, deps.clock))?.kind).toBe('full');
    expect(await revokeAllSessions(db, USER, rotated.session.idHash)).toBe(1);
    expect(await readSession(db, b.secret, deps.clock)).toBeNull();
    expect(await readSession(db, rotated.secret, deps.clock)).not.toBeNull();
  });

  it('writes a host-only, script-proof cookie and reads only well-formed values', () => {
    const secret = newSecret();
    const cookie = sessionCookie(secret, deps.clock + 60_000, deps.clock);
    expect(cookie).toBe(`${SESSION_COOKIE}=${secret}; Path=/; Max-Age=60; HttpOnly; Secure; SameSite=Lax`);
    expect(sessionSecretOf(`theme=dark; ${SESSION_COOKIE}=${secret}`)).toBe(secret);
    expect(sessionSecretOf(`${SESSION_COOKIE}=not a secret`)).toBeNull();
    expect(sessionSecretOf(null)).toBeNull();
  });
});

describe('email tokens', () => {
  it('works once, for its purpose, within 15 minutes', async () => {
    const secret = await issueEmailToken(db, USER, 'login', deps.clock);
    expect(await consumeEmailToken(db, secret, 'reset', deps.clock)).toBeNull();
    expect(await consumeEmailToken(db, secret, 'login', deps.clock)).toEqual({ userId: USER, newEmail: null });
    expect(await consumeEmailToken(db, secret, 'login', deps.clock)).toBeNull();
    const late = await issueEmailToken(db, USER, 'login', deps.clock);
    expect(await consumeEmailToken(db, late, 'login', deps.clock + EMAIL_LINK_TTL_MS)).toBeNull();
  });

  it('voids earlier unused links of the same purpose', async () => {
    const first = await issueEmailToken(db, USER, 'reset', deps.clock);
    const second = await issueEmailToken(db, USER, 'reset', deps.clock);
    expect(await consumeEmailToken(db, first, 'reset', deps.clock)).toBeNull();
    expect(await consumeEmailToken(db, second, 'reset', deps.clock)).not.toBeNull();
  });

  it('carries the new address of an email change', async () => {
    const secret = await issueEmailToken(db, USER, 'email-change', deps.clock, 'new@example.com');
    expect((await consumeEmailToken(db, secret, 'email-change', deps.clock))?.newEmail).toBe('new@example.com');
  });
});

describe('audit log and cleanup', () => {
  it('appends staff actions with their detail', async () => {
    await audit(db, USER, 'ban', USER, deps.clock, { reason: 'test', days: 7 });
    expect(count("SELECT COUNT(*) FROM audit_log WHERE action = 'ban' AND detail_json LIKE '%\"days\":7%'")).toBe(1);
  });

  it('clears expired sessions and links in the daily cron', async () => {
    await createSession(db, USER, 'setup', deps.clock, null);
    await issueEmailToken(db, USER, 'login', deps.clock);
    const result = await cleanup(db, deps.clock + EMAIL_LINK_TTL_MS + 1);
    expect(result.sessions).toBe(1);
    expect(result.emailTokens).toBe(1);
  });
});
