import { beforeEach, describe, expect, it } from 'vitest';
import { profileSchema, publicProfileSchema, sessionListSchema } from '../../../shared/accounts-contract.ts';
import { errorResponseSchema } from '../../../shared/leaderboard-contract.ts';
import { DELETED_NAME, PURGE_AFTER_MS } from '../src/accounts/account-deletion.ts';
import { cleanup } from '../src/services/cleanup.ts';
import { harness, NEW_PASSWORD, PASSWORD, WRONG_PASSWORD, type Harness } from './helpers/account-harness.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

let h: Harness;

beforeEach(async () => {
  h = await harness();
  await h.signUp();
});

const errorOf = async (res: Response): Promise<string> => errorResponseSchema.parse(await res.json()).error;
const profile = async (): Promise<ReturnType<typeof profileSchema.parse>> =>
  profileSchema.parse(await (await h.call('GET', '/me/profile')).json());
const count = (sql: string): number => Number(h.db.raw.exec(sql)[0]?.values[0]?.[0]);

describe('profile', () => {
  it('shows the owner their account and edits it', async () => {
    const before = await profile();
    expect(before).toMatchObject({ nickname: 'StarAce', email: 'ace@example.com', tier: 'pilot', public: false, country: null });
    const res = await h.call('PATCH', '/me/profile', { country: 'HR', locale: 'hr', public: true, avatarSeed: 77 });
    expect(profileSchema.parse(await res.json())).toMatchObject({ country: 'HR', locale: 'hr', public: true, avatarSeed: 77 });
  });

  it('rejects unknown countries and empty edits', async () => {
    expect((await h.call('PATCH', '/me/profile', { country: 'XX' })).status).toBe(400);
    expect((await h.call('PATCH', '/me/profile', {})).status).toBe(400);
  });

  it('changes the nickname for a token, gives a new one after 30 days and reserves the old name', async () => {
    const first = await h.call('PATCH', '/me/profile', { nickname: 'NovaAce' });
    expect(profileSchema.parse(await first.json()).nicknameChangeAt).toBe(h.deps.clock + 30 * DAY_MS);
    const again = await h.call('PATCH', '/me/profile', { nickname: 'Comet' });
    expect(again.status).toBe(409);
    expect(await errorOf(again)).toBe('noToken');
    expect((await profile()).nickname).toBe('NovaAce');
    h.cookie = '';
    await h.signUp('two@example.com', 'Rival');
    expect((await h.call('PATCH', '/me/profile', { nickname: 'starace' })).status).toBe(409);
  });

  it('gives one token every 30 days, and a refused change does not use it', async () => {
    await h.call('PATCH', '/me/profile', { nickname: 'NovaAce' });
    h.deps.clock += 30 * DAY_MS;
    // The session has ended by then.
    await h.call('POST', '/auth/login', { email: 'ace@example.com', password: PASSWORD });
    expect((await profile()).nicknameChangeAt).toBeNull();
    // The same name is no change.
    expect((await h.call('PATCH', '/me/profile', { nickname: 'NovaAce' })).status).toBe(200);
    expect((await profile()).nicknameChangeAt).toBeNull();
    expect((await h.call('PATCH', '/me/profile', { nickname: 'Comet' })).status).toBe(200);
    expect((await profile()).nicknameChangeAt).toBe(h.deps.clock + 30 * DAY_MS);
  });

  it('needs a full session', async () => {
    h.cookie = '';
    expect(await errorOf(await h.call('GET', '/me/profile'))).toBe('unauthorized');
  });
});

describe('password and email', () => {
  it('changes the password, keeps this session and ends the others', async () => {
    const mine = h.cookie;
    await h.call('POST', '/auth/login', { email: 'ace@example.com', password: PASSWORD });
    const other = h.cookie;
    h.cookie = mine;
    expect((await h.call('POST', '/me/password', { current: WRONG_PASSWORD, next: NEW_PASSWORD })).status).toBe(401);
    expect((await h.call('POST', '/me/password', { current: PASSWORD, next: NEW_PASSWORD })).status).toBe(200);
    expect(h.outbox.sent.at(-1)?.subject).toContain('password was changed');
    expect((await h.call('GET', '/me')).status).toBe(200);
    h.cookie = other;
    expect((await h.call('GET', '/me')).status).toBe(401);
  });

  it('moves to a new address only after its link is used, and tells the old one', async () => {
    const res = await h.call('POST', '/me/email', { email: 'new@example.com', password: PASSWORD, locale: 'en' });
    expect(res.status).toBe(202);
    expect(h.outbox.sent.at(-1)?.to).toBe('new@example.com');
    const { purpose, token } = h.outbox.lastLink();
    expect(purpose).toBe('email-change');
    expect((await profile()).email).toBe('ace@example.com');
    expect((await h.call('POST', '/auth/email-change', { token })).status).toBe(200);
    expect((await profile()).email).toBe('new@example.com');
    expect(h.outbox.sent.at(-1)).toMatchObject({ to: 'ace@example.com' });
    h.cookie = '';
    expect((await h.call('POST', '/auth/login', { email: 'new@example.com', password: PASSWORD })).status).toBe(200);
  });

  it('gives no link for an address that already has an account', async () => {
    const sent = h.outbox.sent.length;
    h.cookie = '';
    await h.signUp('taken@example.com', 'Taken');
    const afterSignup = h.outbox.sent.length;
    const res = await h.call('POST', '/me/email', { email: 'ace@example.com', password: PASSWORD, locale: 'en' });
    expect(res.status).toBe(202);
    expect(h.outbox.sent.length).toBe(afterSignup);
    expect(afterSignup).toBeGreaterThan(sent);
  });
});

describe('sessions', () => {
  it('lists devices and signs one out', async () => {
    const mine = h.cookie;
    await h.call('POST', '/auth/login', { email: 'ace@example.com', password: PASSWORD });
    h.cookie = mine;
    const { sessions } = sessionListSchema.parse(await (await h.call('GET', '/me/sessions')).json());
    expect(sessions).toHaveLength(2);
    const other = sessions.find((s) => !s.current);
    expect(other?.id).toMatch(/^[0-9a-f]{16}$/);
    expect((await h.call('DELETE', `/me/sessions/${other?.id ?? ''}`)).status).toBe(200);
    expect(sessionListSchema.parse(await (await h.call('GET', '/me/sessions')).json()).sessions).toHaveLength(1);
    expect((await h.call('DELETE', '/me/sessions/0000000000000000')).status).toBe(404);
  });
});

describe('export and deletion', () => {
  it('exports the account without secrets', async () => {
    const res = await h.call('GET', '/me/export');
    expect(res.headers.get('content-disposition')).toContain('attachment');
    const text = await res.text();
    expect(text).toContain('ace@example.com');
    expect(text).not.toContain('pbkdf2');
    expect(text).not.toContain('email_hash');
    expect(text).not.toContain('id_hash');
  });

  it('includes the saved ships in the account data export', async () => {
    h.db.raw.run('UPDATE users SET endless_unlocked = 1');
    await h.call('PATCH', '/me/profile', { futuristicDesign: 'cherry', modernDesign: 'scout' });
    const data = (await (await h.call('GET', '/me/export')).json()) as { profile: Record<string, unknown>[] };
    expect(data.profile[0]).toHaveProperty('futuristic_design', 'striker');
    expect(data.profile[0]).toHaveProperty('modern_design', 'scout');
  });

  it('anonymises at once and removes the rest after 30 days', async () => {
    expect((await h.call('DELETE', '/me', { password: WRONG_PASSWORD })).status).toBe(401);
    const res = await h.call('DELETE', '/me', { password: PASSWORD });
    expect(res.status).toBe(200);
    expect(h.cookie).toBe('');
    expect(h.outbox.sent.at(-1)).toMatchObject({ to: 'ace@example.com' });
    expect(count("SELECT COUNT(*) FROM users WHERE status = 'deleted' AND email = '' AND nickname IS NULL")).toBe(1);
    expect(count('SELECT COUNT(*) FROM profiles')).toBe(0);
    expect(count('SELECT COUNT(*) FROM sessions')).toBe(0);
    expect((await h.call('POST', '/auth/login', { email: 'ace@example.com', password: PASSWORD })).status).toBe(401);
    // The address and nickname are free again for a new account.
    await h.signUp('ace@example.com', 'NewAce');
    await cleanup(h.db, h.deps.clock + PURGE_AFTER_MS + DAY_MS);
    expect(count("SELECT COUNT(*) FROM users WHERE status = 'deleted'")).toBe(0);
    expect(DELETED_NAME).toMatch(/^[A-Za-z0-9 _-]{1,12}$/);
  });
});

describe('public profiles', () => {
  it('shows a private profile as a nickname only', async () => {
    const res = await h.call('GET', '/profiles/starace');
    expect(publicProfileSchema.parse(await res.json())).toEqual({
      nickname: 'StarAce',
      public: false,
      tier: null,
      avatarSeed: null,
      country: null,
      joinedAt: null,
      ageGroup: null,
      gender: null,
      stats: null,
    });
    await h.call('PATCH', '/me/profile', { public: true, country: 'HR' });
    h.cookie = '';
    const shown = publicProfileSchema.parse(await (await h.call('GET', '/profiles/StarAce')).json());
    expect(shown).toMatchObject({ public: true, tier: 'pilot', country: 'HR' });
    expect((await h.call('GET', '/profiles/Nobody')).status).toBe(404);
  });

  it('shows age group and gender only to whom the player lets see them', async () => {
    const seen = async (): Promise<unknown> => publicProfileSchema.parse(await (await h.call('GET', '/profiles/StarAce')).json());
    const about = { ageGroup: '25-34', gender: 'woman' };
    const saved = await h.call('PATCH', '/me/profile', { ...about, public: true });
    expect(profileSchema.parse(await saved.json())).toMatchObject({ ...about, showAbout: false });
    expect(await seen()).toMatchObject({ public: true, ageGroup: null, gender: null });
    await h.call('PATCH', '/me/profile', { showAbout: true });
    expect(await seen()).toMatchObject(about);
    await h.call('PATCH', '/me/profile', { public: false });
    expect(await seen()).toMatchObject({ ageGroup: null, gender: null });
    expect((await h.call('PATCH', '/me/profile', { gender: 'unsaid' })).status).toBe(400);
  });
});

describe('ship colours', () => {
  it('lets a Pilot pick Retro and Modern ship colours, but not a Futuristic design', async () => {
    expect((await profile()).shipBase).toBeNull();
    expect((await profile()).futuristicDesign).toBeNull();
    const res = await h.call('PATCH', '/me/profile', { shipBase: 'scarlet' });
    expect(profileSchema.parse(await res.json())).toMatchObject({ shipBase: 'scarlet', shipDecal: null });
    expect(profileSchema.parse(await (await h.call('PATCH', '/me/profile', { shipDecal: 'ivory' })).json())).toMatchObject({ shipDecal: 'ivory' });
    expect(await errorOf(await h.call('PATCH', '/me/profile', { futuristicDesign: 'blue' }))).toBe('forbidden');
    expect((await h.call('PATCH', '/me/profile', { futuristicDesign: 'neon' })).status).toBe(400);
    expect((await h.call('PATCH', '/me/profile', { shipBase: 'teal' })).status).toBe(400);
  });

  it('allows a Pilot to select Santa in Modern only during the seasonal window', async () => {
    expect(await errorOf(await h.call('PATCH', '/me/profile', { futuristicDesign: 'santa' }))).toBe('forbidden');
    h.deps.clock = Date.UTC(2026, 11, 15, 12, 0);
    const response = await h.call('PATCH', '/me/profile', { futuristicDesign: 'santa' });
    expect(response.status).toBe(200);
    expect(profileSchema.parse(await response.json()).futuristicDesign).toBe('santa');
    h.deps.clock = Date.UTC(2027, 0, 16, 12, 0);
    h.cookie = '';
    await h.call('POST', '/auth/login', { email: 'ace@example.com', password: PASSWORD });
    expect(await errorOf(await h.call('PATCH', '/me/profile', { futuristicDesign: 'santa' }))).toBe('forbidden');
  });

  it('lets an Ace choose a fixed Futuristic ship design and clear the decal', async () => {
    h.db.raw.run('UPDATE users SET endless_unlocked = 1');
    await h.call('PATCH', '/me/profile', { shipBase: 'violet', shipDecal: 'jade', futuristicDesign: 'blue' });
    expect(await profile()).toMatchObject({ shipBase: 'violet', shipDecal: 'jade', futuristicDesign: 'comet' });
    expect(h.db.raw.exec('SELECT futuristic_design FROM profiles')[0]?.values[0]?.[0]).toBe('comet');
    await h.call('PATCH', '/me/profile', { shipDecal: null });
    expect((await profile()).shipDecal).toBeNull();
  });

  it('allows a Moderator to use Futuristic and choose its fixed design', async () => {
    h.db.raw.run("UPDATE users SET role = 'moderator'");
    const style = await h.call('PATCH', '/me/profile', { visualStyle: 'futuristic' });
    expect(profileSchema.parse(await style.json())).toMatchObject({ tier: 'moderator', visualStyle: 'futuristic' });
    const design = await h.call('PATCH', '/me/profile', { futuristicDesign: 'black' });
    expect(profileSchema.parse(await design.json()).futuristicDesign).toBe('shadow');
    expect(h.db.raw.exec('SELECT futuristic_design FROM profiles')[0]?.values[0]?.[0]).toBe('shadow');
  });

  it('persists the Ace design across a fresh sign-in and safely ignores retired design IDs', async () => {
    h.db.raw.run('UPDATE users SET endless_unlocked = 1');
    await h.call('PATCH', '/me/profile', { visualStyle: 'futuristic', futuristicDesign: 'striker' });
    expect(await profile()).toMatchObject({ tier: 'ace', visualStyle: 'futuristic', futuristicDesign: 'striker' });

    h.cookie = '';
    expect((await h.call('POST', '/auth/login', { email: 'ace@example.com', password: PASSWORD })).status).toBe(200);
    expect(await profile()).toMatchObject({ visualStyle: 'futuristic', futuristicDesign: 'striker' });

    // A Pilot keeps the saved preference but the client must fall back to Modern.
    h.db.raw.run('UPDATE users SET endless_unlocked = 0');
    expect(await profile()).toMatchObject({ tier: 'pilot', visualStyle: 'futuristic', futuristicDesign: 'striker' });
    h.db.raw.run('UPDATE users SET endless_unlocked = 1');
    expect(await profile()).toMatchObject({ tier: 'ace', visualStyle: 'futuristic', futuristicDesign: 'striker' });

    h.db.raw.run("UPDATE profiles SET futuristic_design = 'retired'");
    expect((await profile()).futuristicDesign).toBeNull();
  });

  it('normalizes legacy aliases in existing profile rows and rejects unknown retired IDs', async () => {
    const aliases = { white: 'hunter', black: 'shadow', blue: 'comet', cherry: 'striker' } as const;
    for (const [legacy, canonical] of Object.entries(aliases)) {
      h.db.raw.run('UPDATE profiles SET futuristic_design = ?', [legacy]);
      expect((await profile()).futuristicDesign).toBe(canonical);
    }
    h.db.raw.run("UPDATE profiles SET futuristic_design = 'unknown-retired'");
    expect((await profile()).futuristicDesign).toBeNull();
  });

  it('keeps the ship of Modern apart from the Futuristic one', async () => {
    expect((await profile()).modernDesign).toBeNull();
    expect((await h.call('PATCH', '/me/profile', { modernDesign: 'scout' })).status).toBe(200);
    expect(await profile()).toMatchObject({ modernDesign: 'scout', futuristicDesign: null });
    expect((await h.call('PATCH', '/me/profile', { modernDesign: 'neon' })).status).toBe(400);
    h.db.raw.run("UPDATE profiles SET modern_design = 'retired'");
    expect((await profile()).modernDesign).toBeNull();
  });

  it('keeps weapon colours for Modern and weapon effects for an Ace', async () => {
    const weaponColours = { blaster: '#00ff88', beam: null, ion: '#ff00ff' };
    const weaponEffects = { blaster: 'alien', beam: 'plasma', ion: 'fire' };
    expect(await profile()).toMatchObject({ weaponColours: null, weaponEffects: null });
    expect((await h.call('PATCH', '/me/profile', { weaponColours })).status).toBe(200);
    expect(await errorOf(await h.call('PATCH', '/me/profile', { weaponEffects }))).toBe('forbidden');
    h.db.raw.run('UPDATE users SET endless_unlocked = 1');
    expect((await h.call('PATCH', '/me/profile', { weaponEffects })).status).toBe(200);
    expect(await profile()).toMatchObject({ weaponColours, weaponEffects });
    await h.call('PATCH', '/me/profile', { weaponColours: null });
    expect(await profile()).toMatchObject({ weaponColours: null, weaponEffects });
  });

  it('refuses a weapon look it does not offer and ignores a stored one it no longer knows', async () => {
    h.db.raw.run('UPDATE users SET endless_unlocked = 1');
    expect((await h.call('PATCH', '/me/profile', { weaponEffects: { blaster: 'present', beam: 'plasma', ion: 'void' } })).status).toBe(400);
    expect((await h.call('PATCH', '/me/profile', { weaponColours: { blaster: 'red', beam: null, ion: null } })).status).toBe(400);
    const stored = '{"blaster":"retired","beam":"plasma","ion":"void"}';
    h.db.raw.run('UPDATE profiles SET weapon_effects = ?, weapon_colours = ?', [stored, stored]);
    expect(await profile()).toMatchObject({ weaponColours: null, weaponEffects: null });
  });

  it('stores a custom colour from the free picker in place of a palette id', async () => {
    const res = await h.call('PATCH', '/me/profile', { shipBaseCustom: '#123456' });
    expect(profileSchema.parse(await res.json())).toMatchObject({ shipBase: null, shipBaseCustom: '#123456' });
    expect(profileSchema.parse(await (await h.call('PATCH', '/me/profile', { shipDecalCustom: '#abcdef' })).json())).toMatchObject({ shipDecalCustom: '#abcdef' });
    expect((await h.call('PATCH', '/me/profile', { shipBaseCustom: 'red' })).status).toBe(400);
    expect((await h.call('PATCH', '/me/profile', { shipBaseCustom: '#ABCDEF' })).status).toBe(400);
    await h.call('PATCH', '/me/profile', { shipBase: 'lime' });
    expect(await profile()).toMatchObject({ shipBase: 'lime', shipBaseCustom: null });
    await h.call('PATCH', '/me/profile', { shipDecalCustom: '#abcdef' });
    expect(await profile()).toMatchObject({ shipDecal: null, shipDecalCustom: '#abcdef' });
    await h.call('PATCH', '/me/profile', { shipDecal: null, shipDecalCustom: null });
    expect(await profile()).toMatchObject({ shipDecal: null, shipDecalCustom: null });
  });

  it('falls back to the default ship for a colour that left the palette', async () => {
    h.db.raw.run("UPDATE profiles SET ship_base = 'retired'");
    expect((await profile()).shipBase).toBeNull();
  });
});

describe('presentation style (D-14)', () => {
  it('stores a style the tier permits and refuses one above it', async () => {
    expect((await profile()).visualStyle).toBeNull();
    const res = await h.call('PATCH', '/me/profile', { visualStyle: 'modern' });
    expect(profileSchema.parse(await res.json()).visualStyle).toBe('modern');
    expect(await errorOf(await h.call('PATCH', '/me/profile', { visualStyle: 'futuristic' }))).toBe('forbidden');
    expect((await profile()).visualStyle).toBe('modern');
    expect((await h.call('PATCH', '/me/profile', { visualStyle: 'vaporwave' })).status).toBe(400);
  });

  it('lets an Ace choose Futuristic and anyone clear the choice', async () => {
    h.db.raw.run('UPDATE users SET endless_unlocked = 1');
    await h.call('PATCH', '/me/profile', { visualStyle: 'futuristic' });
    expect((await profile()).visualStyle).toBe('futuristic');
    await h.call('PATCH', '/me/profile', { visualStyle: null });
    expect((await profile()).visualStyle).toBeNull();
  });

  it('reads a style id that no longer exists as no choice, and exports the column', async () => {
    h.db.raw.run("UPDATE profiles SET visual_style = 'retired'");
    expect((await profile()).visualStyle).toBeNull();
    const data = (await (await h.call('GET', '/me/export')).json()) as { profile: Record<string, unknown>[] };
    expect(data.profile[0]).toHaveProperty('visual_style', 'retired');
  });
});
