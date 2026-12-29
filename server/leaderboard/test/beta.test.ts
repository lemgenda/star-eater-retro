import { beforeEach, describe, expect, it } from 'vitest';
import {
  BETA_CONFIRM_MS,
  BETA_REJECTED_KEEP_MS,
  BETA_SETUP_MS,
  BETA_WAITING_KEEP_MS,
  betaDetailSchema,
  betaListSchema,
  betaStepSchema,
  type BetaDetail,
  type BetaList,
  type BetaListing,
} from '../../../shared/beta-contract.ts';
import { can, meSchema, mfaEnrolSchema, nextStepSchema, staffUserDetailSchema } from '../../../shared/accounts-contract.ts';
import { errorResponseSchema } from '../../../shared/leaderboard-contract.ts';
import { EmailSendError } from '../src/accounts/email.ts';
import { fromBase32, stepAt, totpCode } from '../src/accounts/totp.ts';
import { cleanup } from '../src/services/cleanup.ts';
import { harness, PASSWORD, type Harness } from './helpers/account-harness.ts';
import { quietly } from './helpers/quietly.ts';

const FORM = {
  email: 'nova@example.com',
  nickname: 'NovaKid',
  ageGroup: '25-34',
  gender: 'woman',
  country: 'HR',
  locale: 'en',
  devices: ['windows', 'iphone'],
  browsers: ['chrome'],
  controls: ['keyboard'],
  plays: 'weekly',
  hours: '1-3',
  skill: 3,
  tested: 'no',
  games: 'Galaga',
  reason: 'I like stars',
  age18: true,
  consent: true,
  recordings: true,
  privacy: true,
} as const;

let h: Harness;
let adminCookie = '';
/** Another address of the network each time, so the hourly cap per client stays out of the way. */
let ip = 0;

const post = (path: string, body: unknown): Promise<Response> => h.call('POST', path, body, `198.51.100.${String(++ip)}`);
const stepOf = async (res: Response): Promise<string> => betaStepSchema.parse(await res.json()).next;
const errorOf = async (res: Response): Promise<string> => errorResponseSchema.parse(await res.json()).error;
const one = (query: string): unknown => h.db.raw.exec(query)[0]?.values[0]?.[0];
const lastText = (): string => h.outbox.sent.at(-1)?.text ?? '';

function secret(action: 'confirm' | 'withdraw'): string {
  const found = new RegExp(`#${action}=([A-Za-z0-9_-]{43})`).exec(lastText())?.[1];
  if (found === undefined) throw new Error(`no ${action} link in the last email`);
  return found;
}

async function asVisitor<T>(run: () => Promise<T>): Promise<T> {
  const kept = h.cookie;
  h.cookie = '';
  try {
    return await run();
  } finally {
    h.cookie = kept;
  }
}

/** Apply and confirm. */
const applied = (over: Partial<Record<keyof typeof FORM, unknown>> = {}): Promise<void> =>
  asVisitor(async () => {
    expect((await post('/beta/applications', { ...FORM, ...over })).status).toBe(202);
    expect(await stepOf(await post('/beta/applications/confirm', { token: secret('confirm') }))).toBe('received');
  });

const list = async (name: BetaList): Promise<BetaListing> =>
  betaListSchema.parse(await (await h.call('GET', `/admin/beta?list=${name}`)).json());

async function firstNew(): Promise<string> {
  const id = (await list('new')).applications[0]?.id;
  if (id === undefined) throw new Error('no new application');
  return id;
}

async function decided(decision: 'accept' | 'wait' | 'reject', id?: string): Promise<BetaDetail> {
  const res = await h.call('POST', `/admin/beta/${id ?? (await firstNew())}/decision`, { decision });
  expect(res.status).toBe(200);
  return betaDetailSchema.parse(await res.json());
}

beforeEach(async () => {
  h = await harness();
  ip = 0;
  await h.signUp('player@example.com', 'Player');
  h.cookie = '';
  await h.signUp('admin@example.com', 'Boss');
  h.db.raw.run("UPDATE users SET role = 'admin' WHERE nickname = 'Boss'");
  const enrol = mfaEnrolSchema.parse(await (await h.call('POST', '/me/mfa/enrol', { password: PASSWORD })).json());
  await h.call('POST', '/me/mfa/confirm', { code: await totpCode(fromBase32(enrol.secret), stepAt(h.deps.clock)) });
  adminCookie = h.cookie;
});

describe('applying', () => {
  it('reaches the staff only after the link in the email', async () => {
    expect(await stepOf(await post('/beta/applications', FORM))).toBe('checkEmail');
    expect(lastText()).toContain('https://game.example/beta.html#confirm=');
    expect((await list('new')).counts.new).toBe(0);
    await post('/beta/applications/confirm', { token: secret('confirm') });
    expect((await list('new')).applications).toMatchObject([{ nickname: 'NovaKid', skill: 3, devices: ['windows', 'iphone'] }]);
  });

  it('refuses a form without a confirmation, with a choice twice or with a bad nickname', async () => {
    for (const over of [{ age18: false }, { consent: false }, { recordings: false }, { privacy: false }, { devices: [] }, { devices: ['mac', 'mac'] }, { ageGroup: '16-17' }]) {
      expect((await post('/beta/applications', { ...FORM, ...over })).status).toBe(400);
    }
    expect(await errorOf(await post('/beta/applications', { ...FORM, nickname: 'Hitler' }))).toBe('nicknameRejected');
    expect(one('SELECT COUNT(*) FROM beta_applications')).toBe(0);
  });

  it('answers the same for an address with an account or an application', async () => {
    await applied();
    const again = await post('/beta/applications', { ...FORM, nickname: 'Other' });
    expect([again.status, await stepOf(again)]).toEqual([202, 'checkEmail']);
    expect(h.outbox.sent.at(-1)?.subject).toContain('already have');
    expect(one('SELECT nickname FROM beta_applications')).toBe('NovaKid');
    const player = await post('/beta/applications', { ...FORM, email: 'player@example.com', nickname: 'Fresh' });
    expect([player.status, await stepOf(player)]).toEqual([202, 'checkEmail']);
  });

  it('caps the emails to one address', async () => {
    for (let i = 0; i < 3; i += 1) expect((await post('/beta/applications', FORM)).status).toBe(202);
    expect((await post('/beta/applications', FORM)).status).toBe(429);
  });

  it('drops the link after a day', async () => {
    await post('/beta/applications', FORM);
    h.deps.clock += BETA_CONFIRM_MS;
    expect(await errorOf(await post('/beta/applications/confirm', { token: secret('confirm') }))).toBe('linkInvalid');
  });

  it('asks for another nickname only after the link proved the address', async () => {
    await asVisitor(async () => {
      expect((await post('/beta/applications', { ...FORM, nickname: 'player' })).status).toBe(202);
      const token = secret('confirm');
      expect(await stepOf(await post('/beta/applications/confirm', { token }))).toBe('nicknameTaken');
      expect(await stepOf(await post('/beta/applications/confirm', { token, nickname: 'NovaKid' }))).toBe('received');
    });
    expect((await list('new')).applications[0]?.nickname).toBe('NovaKid');
  });

  it('keeps the nickname of a player with an account', async () => {
    await applied({ email: 'player@example.com', nickname: 'Somebody' });
    expect((await list('new')).applications[0]?.nickname).toBe('Player');
  });

  it('holds the nickname of an application against everybody else', async () => {
    await applied();
    expect((await h.call('PATCH', '/me/profile', { nickname: 'novakid' })).status).toBe(409);
  });

  it('deletes the application when the applicant withdraws', async () => {
    await applied();
    await decided('reject');
    const token = secret('withdraw');
    expect(await stepOf(await post('/beta/applications/withdraw', { token }))).toBe('withdrawn');
    expect(one('SELECT COUNT(*) FROM beta_applications')).toBe(0);
    expect(await errorOf(await post('/beta/applications/withdraw', { token }))).toBe('linkInvalid');
  });
});

describe('deciding', () => {
  it('is for admins with the second factor', async () => {
    await applied();
    const id = await firstNew();
    h.cookie = '';
    expect((await h.call('GET', '/admin/beta?list=new')).status).toBe(401);
    await h.call('POST', '/auth/login', { email: 'player@example.com', password: PASSWORD });
    for (const [method, path] of [['GET', ''], ['POST', '/decision'], ['POST', '/mail']] as const) {
      expect((await h.call(method, `/admin/beta/${id}${path}`, method === 'POST' ? { decision: 'accept' } : undefined)).status).toBe(403);
    }
    h.cookie = adminCookie;
    expect((await h.call('GET', '/admin/beta?list=unconfirmed')).status).toBe(400);
    expect((await h.call('GET', '/admin/beta?list=unconfirmed')).status).toBe(400);
  });

  it('hides age group and gender until the decision', async () => {
    await applied();
    const id = await firstNew();
    const before = betaDetailSchema.parse(await (await h.call('GET', `/admin/beta/${id}`)).json());
    expect(before).toMatchObject({ ageGroup: null, gender: null, mailed: null, hasAccount: false, country: 'HR' });
    expect(await decided('wait', id)).toMatchObject({ status: 'waiting', ageGroup: null, gender: null });
    expect(await decided('accept', id)).toMatchObject({ status: 'accepted', ageGroup: '25-34', gender: 'woman', mailed: true });
  });

  it('gives an accepted applicant an account of their own, with a link of seven days', async () => {
    await applied();
    await decided('accept');
    const { token } = h.outbox.lastLink();
    h.deps.clock += BETA_SETUP_MS - 1;
    h.cookie = '';
    const link = nextStepSchema.parse(await (await h.call('POST', '/auth/link', { purpose: 'setup', token })).json());
    expect(link).toEqual({ next: 'setup', needsConsent: true, nickname: 'NovaKid' });
    const setup = { nickname: 'NovaKid', password: PASSWORD, locale: 'en', public: false, consent: true, age16: true };
    expect((await h.call('POST', '/auth/setup', setup)).status).toBe(200);
    const me = meSchema.parse(await (await h.call('POST', '/auth/login', { email: FORM.email, password: PASSWORD })).json());
    expect(me).toMatchObject({ role: 'tester', tier: 'ace', givenRank: 'ace', testerNotice: false });
    expect(can(me.tier, 'moderate')).toBe(false);
    expect((await h.call('GET', '/admin/users')).status).toBe(403);
  });

  it('tells a player with an account by email and in the game, without a link to a password', async () => {
    await applied({ email: 'player@example.com' });
    expect(await decided('accept')).toMatchObject({ hasAccount: true, mailed: true });
    expect(lastText()).not.toContain('#auth=');
    h.cookie = '';
    const login = await h.call('POST', '/auth/login', { email: 'player@example.com', password: PASSWORD });
    expect(meSchema.parse(await login.json())).toMatchObject({ nickname: 'Player', role: 'tester', testerNotice: true });
    expect(meSchema.parse(await (await h.call('POST', '/me/tester-notice')).json()).testerNotice).toBe(false);
    expect(meSchema.parse(await (await h.call('GET', '/me')).json()).testerNotice).toBe(false);
  });

  it('leaves a higher rank, earned or given, as it is', async () => {
    h.db.raw.run("UPDATE users SET given_rank = 'veteran' WHERE nickname = 'Player'");
    await applied({ email: 'player@example.com' });
    await decided('accept');
    expect(one("SELECT given_rank FROM users WHERE nickname = 'Player'")).toBe('veteran');
    h.cookie = '';
    await h.signUp('earned@example.com', 'Earned');
    h.db.raw.run("UPDATE users SET endless_unlocked = 1 WHERE nickname = 'Earned'");
    h.cookie = adminCookie;
    await applied({ email: 'earned@example.com' });
    await decided('accept');
    expect(one("SELECT given_rank FROM users WHERE nickname = 'Earned'")).toBeNull();
  });

  it('decides once, and never makes staff or banned players testers', async () => {
    await applied();
    const id = await firstNew();
    await decided('reject', id);
    expect((await h.call('POST', `/admin/beta/${id}/decision`, { decision: 'accept' })).status).toBe(409);
    await applied({ email: 'admin@example.com' });
    expect((await h.call('POST', `/admin/beta/${await firstNew()}/decision`, { decision: 'accept' })).status).toBe(409);
    expect(one("SELECT role FROM users WHERE nickname = 'Boss'")).toBe('admin');
  });

  it('keeps a decision whose email failed, and sends it again', async () => {
    await applied();
    const id = await firstNew();
    const send = h.outbox.send.bind(h.outbox);
    h.outbox.send = () => Promise.reject(new EmailSendError('down'));
    await quietly('error', async () => {
      expect(await decided('accept', id)).toMatchObject({ status: 'accepted', mailed: false });
    });
    h.outbox.send = send;
    expect(betaDetailSchema.parse(await (await h.call('POST', `/admin/beta/${id}/mail`)).json()).mailed).toBe(true);
    expect(h.outbox.lastLink().purpose).toBe('setup');
  });

  it('writes in the language of the applicant', async () => {
    await applied({ locale: 'hr' });
    await decided('reject');
    expect(lastText()).toContain('Hvala na prijavi, NovaKid');
    expect(lastText()).toContain('/beta-hr.html#withdraw=');
  });

  it('lists the oldest first and counts every list', async () => {
    for (let i = 0; i < 3; i += 1) {
      await applied({ email: `p${String(i)}@example.com`, nickname: `Pilot ${String(i)}` });
      h.deps.clock += 1000;
    }
    const { applications, counts } = await list('new');
    expect(applications.map((row) => row.nickname)).toEqual(['Pilot 0', 'Pilot 1', 'Pilot 2']);
    expect(counts).toEqual({ new: 3, waiting: 0, accepted: 0, rejected: 0 });
  });

  it('lets an admin give and take the role by hand', async () => {
    const id = String(one("SELECT id FROM users WHERE nickname = 'Player'"));
    const given = await h.call('PATCH', `/admin/users/${id}`, { role: 'tester' });
    expect(staffUserDetailSchema.parse(await given.json())).toMatchObject({ role: 'tester', tier: 'ace' });
    const taken = await h.call('PATCH', `/admin/users/${id}`, { role: 'player' });
    expect(staffUserDetailSchema.parse(await taken.json())).toMatchObject({ role: 'player', tier: 'pilot' });
  });
});

describe('forgetting', () => {
  it('follows the times of the privacy notice', async () => {
    await applied({ email: 'a@example.com', nickname: 'Waits' });
    await decided('wait');
    await applied({ email: 'b@example.com', nickname: 'Refused' });
    await decided('reject');
    await applied({ email: 'c@example.com', nickname: 'Accepted' });
    await decided('accept');
    await post('/beta/applications', { ...FORM, email: 'd@example.com' });
    const start = h.deps.clock;
    const left = async (after: number): Promise<unknown> => {
      await cleanup(h.db, start + after);
      return one('SELECT COUNT(*) FROM beta_applications');
    };
    expect(await left(BETA_CONFIRM_MS - 1)).toBe(4);
    expect(await left(BETA_CONFIRM_MS)).toBe(3);
    expect(await left(BETA_REJECTED_KEEP_MS)).toBe(2);
    expect(await left(BETA_WAITING_KEEP_MS)).toBe(1);
    expect(one('SELECT status FROM beta_applications')).toBe('accepted');
  });

  it('is part of the export and leaves with the account', async () => {
    await applied({ email: 'player@example.com' });
    await decided('accept');
    h.cookie = '';
    await h.call('POST', '/auth/login', { email: 'player@example.com', password: PASSWORD });
    expect(await (await h.call('GET', '/me/export')).json()).toMatchObject({ betaApplication: [{ nickname: 'Player', status: 'accepted' }] });
    expect((await h.call('DELETE', '/me', { password: PASSWORD })).status).toBe(200);
    expect(one('SELECT COUNT(*) FROM beta_applications')).toBe(0);
  });
});
