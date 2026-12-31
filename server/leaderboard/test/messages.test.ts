import { beforeEach, describe, expect, it } from 'vitest';
import { mfaEnrolSchema } from '../../../shared/accounts-contract.ts';
import { DAY_MS } from '../../../shared/durations.ts';
import { createdMessageSchema, inboxResponseSchema, staffMessageListSchema } from '../../../shared/messages-contract.ts';
import { purgeDeletedAccounts } from '../src/accounts/account-deletion.ts';
import { fromBase32, stepAt, totpCode } from '../src/accounts/totp.ts';
import { harness, PASSWORD, type Harness } from './helpers/account-harness.ts';

let h: Harness;
let admin = '';
let player = '';
let playerId = '';
let tester = '';
let testerId = '';
let ace = '';

const as = (cookie: string, method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<Response> => {
  h.cookie = cookie;
  return h.call(method, path, body);
};

const idOf = (nickname: string): string => {
  const value = h.db.raw.exec(`SELECT id FROM users WHERE nickname = '${nickname}'`)[0]?.values[0]?.[0];
  if (typeof value !== 'string') throw new Error(`missing user ${nickname}`);
  return value;
};

const count = (sql: string): unknown => h.db.raw.exec(sql)[0]?.values[0]?.[0];

const create = async (body: unknown): Promise<string> => {
  const res = await as(admin, 'POST', '/admin/messages', body);
  expect(res.status).toBe(201);
  return createdMessageSchema.parse(await res.json()).id;
};

const inboxOf = async (cookie: string) => {
  const res = await as(cookie, 'GET', '/me/messages');
  expect(res.status).toBe(200);
  return inboxResponseSchema.parse(await res.json());
};

const staffList = async () => {
  const res = await as(admin, 'GET', '/admin/messages');
  expect(res.status).toBe(200);
  return staffMessageListSchema.parse(await res.json()).messages;
};

beforeEach(async () => {
  h = await harness();
  await h.signUp('player@example.com', 'PilotOne');
  player = h.cookie;
  playerId = idOf('PilotOne');

  h.cookie = '';
  await h.signUp('tester@example.com', 'BetaOne');
  tester = h.cookie;
  testerId = idOf('BetaOne');
  h.db.raw.run(`UPDATE users SET tester_since = ${String(h.deps.clock)} WHERE id = '${testerId}'`);

  h.cookie = '';
  await h.signUp('ace@example.com', 'AceOne');
  ace = h.cookie;
  h.db.raw.run("UPDATE users SET endless_unlocked = 1 WHERE nickname = 'AceOne'");

  h.cookie = '';
  await h.signUp('admin@example.com', 'Boss');
  h.db.raw.run("UPDATE users SET role = 'admin' WHERE nickname = 'Boss'");
  const enrol = mfaEnrolSchema.parse(await (await h.call('POST', '/me/mfa/enrol', { password: PASSWORD })).json());
  await h.call('POST', '/me/mfa/confirm', { code: await totpCode(fromBase32(enrol.secret), stepAt(h.deps.clock)) });
  admin = h.cookie;
});

describe('announcements', () => {
  it('reaches everyone when roles and ranks are empty and defaults Croatian to English', async () => {
    const id = await create({
      kind: 'announcement',
      targetRoles: null,
      targetRanks: null,
      targetMatch: 'all',
      titleEn: 'Update live',
      bodyEn: 'Shorter beams are now active.',
      pinned: false,
      expiresInDays: null,
    });
    const inbox = await inboxOf(player);
    expect(inbox.unread).toBe(1);
    expect(inbox.messages).toMatchObject([
      {
        id,
        kind: 'announcement',
        titleEn: 'Update live',
        bodyEn: 'Shorter beams are now active.',
        titleHr: 'Update live',
        bodyHr: 'Shorter beams are now active.',
        pinned: false,
        read: false,
      },
    ]);
  });

  it('targets roles and ranks with AND (all) and OR (any) matching', async () => {
    const testerAceAll = await create({
      kind: 'announcement',
      targetRoles: ['tester'],
      targetRanks: ['ace'],
      targetMatch: 'all',
      titleEn: 'Tester Ace only',
      bodyEn: 'Only testers who are Ace.',
      pinned: false,
      expiresInDays: null,
    });
    const testerOrAce = await create({
      kind: 'announcement',
      targetRoles: ['tester'],
      targetRanks: ['ace'],
      targetMatch: 'any',
      titleEn: 'Testers or Aces',
      bodyEn: 'Either condition matches.',
      pinned: false,
      expiresInDays: null,
    });
    h.db.raw.run(`UPDATE users SET endless_unlocked = 1 WHERE id = '${testerId}'`);

    expect((await inboxOf(player)).messages.map((m) => m.id)).toEqual([]);
    expect((await inboxOf(ace)).messages.map((m) => m.id)).toEqual([testerOrAce]);
    expect((await inboxOf(tester)).messages.map((m) => m.id).sort()).toEqual([testerAceAll, testerOrAce].sort());
  });

  it('orders pinned before unpinned, hides expired and archived, and counts reads idempotently', async () => {
    const older = await create({
      kind: 'announcement',
      targetRoles: null,
      targetRanks: null,
      targetMatch: 'all',
      titleEn: 'Normal',
      bodyEn: 'Unpinned note.',
      pinned: false,
      expiresInDays: null,
    });
    h.deps.clock += 1000;
    const pinned = await create({
      kind: 'announcement',
      targetRoles: null,
      targetRanks: null,
      targetMatch: 'all',
      titleEn: 'Pinned',
      bodyEn: 'Read first.',
      titleHr: 'Pričvršćeno',
      bodyHr: 'Pročitaj prvo.',
      pinned: true,
      expiresInDays: 1,
    });

    const first = await inboxOf(player);
    expect(first.messages.map((m) => m.id)).toEqual([pinned, older]);
    expect(first.messages[0]?.titleHr).toBe('Pričvršćeno');
    expect(first.unread).toBe(2);

    expect((await as(player, 'POST', `/me/messages/${pinned}/read`)).status).toBe(200);
    expect((await as(player, 'POST', `/me/messages/${pinned}/read`)).status).toBe(200);
    expect((await inboxOf(player)).unread).toBe(1);
    expect((await staffList()).find((m) => m.id === pinned)?.readCount).toBe(1);

    h.deps.clock += 2 * DAY_MS;
    expect((await inboxOf(player)).messages.map((m) => m.id)).toEqual([older]);

    expect((await as(admin, 'POST', `/admin/messages/${older}/archive`)).status).toBe(200);
    expect((await inboxOf(player)).messages).toEqual([]);
    expect((await staffList()).find((m) => m.id === older)?.active).toBe(false);
    expect(count("SELECT COUNT(*) FROM audit_log WHERE action = 'message-archived'")).toBe(1);
  });

  it('hides scheduled announcements until publishAt and counts expiry from publishAt', async () => {
    const publishAt = h.deps.clock + DAY_MS;
    const id = await create({
      kind: 'announcement',
      targetRoles: ['tester'],
      targetRanks: null,
      targetMatch: 'all',
      titleEn: 'Daily beta update',
      bodyEn: 'Scheduled report.',
      pinned: true,
      publishAt,
      expiresInDays: 2,
    });

    expect((await inboxOf(tester)).messages).toEqual([]);
    expect((await as(tester, 'POST', `/me/messages/${id}/read`)).status).toBe(404);
    expect((await staffList()).find((m) => m.id === id)?.publishAt).toBe(publishAt);

    h.deps.clock = publishAt;
    expect((await inboxOf(tester)).messages.map((m) => m.id)).toEqual([id]);
    expect((await inboxOf(player)).messages).toEqual([]);

    h.deps.clock = publishAt + 2 * DAY_MS;
    expect((await inboxOf(tester)).messages).toEqual([]);
  });
});

describe('direct messages and access control', () => {
  it('delivers direct messages only to the recipient and blocks non-admins from staff routes', async () => {
    const id = await create({
      kind: 'direct',
      recipientId: playerId,
      titleEn: 'Thanks for testing',
      bodyEn: 'We fixed the beam length.',
      pinned: false,
    });

    expect((await inboxOf(player)).messages.map((m) => m.id)).toEqual([id]);
    expect((await inboxOf(tester)).messages).toEqual([]);
    expect((await as(tester, 'POST', `/me/messages/${id}/read`)).status).toBe(404);
    expect((await as(tester, 'GET', '/admin/messages')).status).toBe(403);
    expect((await as(tester, 'POST', '/admin/messages', { kind: 'direct', recipientId: playerId, titleEn: 'Hi', bodyEn: 'Nope', pinned: false })).status).toBe(403);
    expect((await as(tester, 'POST', `/admin/messages/${id}/archive`)).status).toBe(403);
    expect(count("SELECT COUNT(*) FROM audit_log WHERE action = 'message-sent'")).toBe(1);
  });

  it('exports direct messages and read records and cleans them on deletion and purge', async () => {
    const announcementId = await create({
      kind: 'announcement',
      targetRoles: null,
      targetRanks: null,
      targetMatch: 'all',
      titleEn: 'Patch note',
      bodyEn: 'Details inside.',
      pinned: false,
      expiresInDays: null,
    });
    const dmId = await create({
      kind: 'direct',
      recipientId: playerId,
      titleEn: 'Private note',
      bodyEn: 'Just for you.',
      pinned: false,
    });
    expect((await as(player, 'POST', `/me/messages/${announcementId}/read`)).status).toBe(200);
    expect((await as(player, 'POST', `/me/messages/${dmId}/read`)).status).toBe(200);

    const exported = (await (await as(player, 'GET', '/me/export')).json()) as {
      directMessages: unknown[];
      messageReads: unknown[];
    };
    expect(exported.directMessages).toHaveLength(1);
    expect(exported.messageReads).toHaveLength(2);

    expect((await as(player, 'DELETE', '/me', { password: PASSWORD })).status).toBe(200);
    expect(count(`SELECT COUNT(*) FROM messages WHERE id = '${dmId}'`)).toBe(0);
    expect(count(`SELECT COUNT(*) FROM message_reads WHERE user_id = '${playerId}'`)).toBe(0);
    expect((await as(admin, 'POST', '/admin/messages', { kind: 'direct', recipientId: playerId, titleEn: 'Gone', bodyEn: 'Deleted.', pinned: false })).status).toBe(404);

    await purgeDeletedAccounts(h.deps.db, h.deps.clock + 31 * DAY_MS);
    expect(count(`SELECT COUNT(*) FROM messages WHERE id = '${announcementId}'`)).toBe(1);
  });

  it('sends one inbox message to the reporter when an open feedback report is marked done', async () => {
    const reportRes = await as(tester, 'POST', '/me/reports', {
      kind: 'broken',
      text: 'Zoom gets stuck after tapping touch controls.',
      place: {
        mode: 'campaign',
        level: 2,
        score: 75,
        playTimeS: 60,
        practice: false,
        style: 'retro',
        version: '0.131.0',
        screen: '874x379',
        browser: 'Safari',
      },
    });
    expect(reportRes.status).toBe(201);
    const reportId = String(count('SELECT id FROM tester_reports LIMIT 1'));
    const deployedAt = Date.parse('2026-12-30T21:30:00.000Z');

    expect((await as(admin, 'POST', `/admin/reports/${reportId}`, { status: 'done', version: '0.136.0', deployedAt })).status).toBe(200);
    // Marking done a second time does not duplicate the inbox message.
    expect((await as(admin, 'POST', `/admin/reports/${reportId}`, { status: 'done', version: '0.136.0', deployedAt })).status).toBe(200);

    const testerInbox = await inboxOf(tester);
    expect(testerInbox.messages).toHaveLength(1);
    expect(testerInbox.messages[0]).toMatchObject({
      kind: 'direct',
      titleEn: 'Feedback report resolved',
      titleHr: 'Prijava problema je riješena',
    });
    expect(testerInbox.messages[0]?.bodyEn).toContain('0.136.0');
    expect(testerInbox.messages[0]?.bodyEn).toContain('2026-12-30 21:30 UTC');
    expect(testerInbox.messages[0]?.bodyHr).toContain('0.136.0');
    expect(testerInbox.messages[0]?.bodyHr).toContain('2026-12-30 21:30 UTC');
    expect((await inboxOf(player)).messages).toEqual([]);
  });

  it('lets a player delete a message from their own inbox and auto-purges after 7 days', async () => {
    const id = await create({
      kind: 'announcement',
      targetRoles: null,
      targetRanks: null,
      targetMatch: 'all',
      titleEn: 'Seven-day note',
      bodyEn: 'Disappears automatically after 7 days.',
      pinned: false,
      expiresInDays: null,
    });

    expect((await as(player, 'DELETE', `/me/messages/${id}`)).status).toBe(200);
    expect((await inboxOf(player)).messages).toEqual([]);
    // Deleting for one player keeps it visible to others.
    expect((await inboxOf(tester)).messages.map((m) => m.id)).toEqual([id]);

    // After 7 days, listInbox hides it and cleanup deletes it from D1.
    const { forgetExpiredMessages } = await import('../src/accounts/messages.ts');
    h.deps.clock += 7 * DAY_MS;
    expect((await inboxOf(tester)).messages).toEqual([]);
    const deleted = await forgetExpiredMessages(h.deps.db, h.deps.clock);
    expect(deleted).toBe(1);
    expect(count(`SELECT COUNT(*) FROM messages WHERE id = '${id}'`)).toBe(0);
    expect(count(`SELECT COUNT(*) FROM message_deletes WHERE message_id = '${id}'`)).toBe(0);
  });
});
