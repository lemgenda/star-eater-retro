/** Regression tests of the code audit before version 1.0 (docs/audits/01-code-architecture-audit.md, C8). */
import { beforeEach, describe, expect, it } from 'vitest';
import { errorResponseSchema, runTicketSchema } from '../../../shared/leaderboard-contract.ts';
import { resumeSchema, type TokenKind } from '../../../shared/progress-contract.ts';
import { validRun } from '../../../tests/helpers/runs.ts';
import { PURGE_AFTER_MS } from '../src/accounts/account-deletion.ts';
import { EmailSendError, ResendSender } from '../src/accounts/email.ts';
import { SmtpSender } from '../src/accounts/smtp.ts';
import { cleanup } from '../src/services/cleanup.ts';
import { harness, NEW_PASSWORD, PASSWORD, type Harness } from './helpers/account-harness.ts';
import { quietly } from './helpers/quietly.ts';

const OLD = 'ace@example.com';
const NEW = 'new@example.com';
let h: Harness;

const errorOf = async (res: Response): Promise<string> => errorResponseSchema.parse(await res.json()).error;
const one = (query: string): unknown => h.db.raw.exec(query)[0]?.values[0]?.[0];
const sql = (query: string): void => {
  h.db.raw.run(query);
};
const ticketFor = async (mode: 'campaign' | 'endless'): Promise<string> =>
  runTicketSchema.parse(await (await h.call('POST', '/runs', { mode })).json()).runId;

async function askEmailChange(): Promise<string> {
  await h.call('POST', '/me/email', { email: NEW, password: PASSWORD, locale: 'en' });
  return h.outbox.lastLink().token;
}

const application = (id: string, email: string, hash: string): void => {
  sql(`INSERT INTO beta_applications (id, email_hash, email, nickname, age_group, answers_json, status, token_hash, consent_version, created_at)
       VALUES ('${id}', ${hash}, '${email}', 'StarAce', '25-34', '{}', 'accepted', 'token-${id}', '1', 0)`);
};

beforeEach(async () => {
  h = await harness();
  await h.signUp(OLD, 'StarAce');
});

describe('a mail server that is down', () => {
  const down = (): void => {
    h.outbox.send = () => Promise.reject(new EmailSendError('down'));
  };

  it('does not turn a password that was changed into an error', async () => {
    down();
    await quietly('error', async () => {
      expect((await h.call('POST', '/me/password', { current: PASSWORD, next: NEW_PASSWORD })).status).toBe(200);
    });
  });

  it('does not turn an address that was changed into an error', async () => {
    const token = await askEmailChange();
    down();
    await quietly('error', async () => {
      expect((await h.call('POST', '/auth/email-change', { token })).status).toBe(200);
    });
  });

  it('still signs out an account that was deleted', async () => {
    down();
    await quietly('error', async () => {
      expect((await h.call('DELETE', '/me', { password: PASSWORD })).status).toBe(200);
    });
    expect(h.cookie).toBe('');
  });

  it('is a send error for both senders, also when no connection opens', async () => {
    const message = { to: OLD, subject: 'Hi', text: 'Hi' };
    const lost = new ResendSender('key', 'game@example.com', () => Promise.reject(new TypeError('network')));
    const broken = new SmtpSender(
      { host: 'mail', port: 465, user: 'u', password: 'p', from: 'game@example.com' },
      () => ({
        readable: new ReadableStream<Uint8Array>({ start: (c) => { c.error(new Error('connection refused')); } }),
        writable: new WritableStream<Uint8Array>(),
        close: () => Promise.resolve(),
      }),
      { now: () => 0, uuid: () => 'id' },
    );
    await quietly('error', async () => {
      await expect(lost.send(message)).rejects.toThrow(EmailSendError);
      await expect(broken.send(message)).rejects.toThrow(EmailSendError);
    });
  });
});

describe('a new email address', () => {
  it('takes the beta application along, so it can still be deleted with the account', async () => {
    application('mine', OLD, `(SELECT email_hash FROM users)`);
    application('other', NEW, `'f0030501023327437b06e5c6f87df7871b8e704ae608d1d0b7b24fdd2a06c716'`);
    const token = await askEmailChange();
    expect((await h.call('POST', '/auth/email-change', { token })).status).toBe(200);
    expect(one("SELECT email FROM beta_applications WHERE id = 'mine'")).toBe(NEW);
    expect(one("SELECT email_hash = (SELECT email_hash FROM users) FROM beta_applications WHERE id = 'mine'")).toBe(1);
    await h.call('DELETE', '/me', { password: PASSWORD });
    expect(one("SELECT COUNT(*) FROM beta_applications WHERE id = 'mine'")).toBe(0);
  });
});

describe('links sent before', () => {
  it('stop working when the password changes', async () => {
    const token = await askEmailChange();
    await h.call('POST', '/me/password', { current: PASSWORD, next: NEW_PASSWORD });
    expect(await errorOf(await h.call('POST', '/auth/email-change', { token }))).toBe('linkInvalid');
  });

  it('stop working when a reset link sets the password', async () => {
    const change = await askEmailChange();
    await h.call('POST', '/auth/forgot', { email: OLD, locale: 'en' });
    const { token } = h.outbox.lastLink();
    expect((await h.call('POST', '/auth/reset', { token, password: NEW_PASSWORD })).status).toBe(200);
    expect(await errorOf(await h.call('POST', '/auth/email-change', { token: change }))).toBe('linkInvalid');
  });

  it('to the old address stop working when the address changes', async () => {
    await h.call('POST', '/auth/forgot', { email: OLD, locale: 'en' });
    const { token } = h.outbox.lastLink();
    await h.call('POST', '/auth/email-change', { token: await askEmailChange() });
    expect(await errorOf(await h.call('POST', '/auth/reset', { token, password: NEW_PASSWORD }))).toBe('linkInvalid');
  });
});

describe('scores', () => {
  const survival = (runId: string, mode: 'campaign' | 'endless'): ReturnType<typeof validRun> =>
    validRun({ runId, mode, level: 77, bosses: 5, durationS: 3000 });

  it('of a run still open when its player was banned stay off the board', async () => {
    const runId = await ticketFor('endless');
    h.deps.clock += 3600_000;
    sql("UPDATE users SET status = 'banned'");
    expect(await errorOf(await h.call('POST', '/scores', survival(runId, 'endless')))).toBe('forbidden');
    expect(one('SELECT COUNT(*) FROM scores')).toBe(0);
    sql("UPDATE users SET status = 'active'");
    expect((await h.call('POST', '/scores', survival(runId, 'endless'))).status).toBe(201);
  });

  it('of a campaign run that went on into Survival belong to the player', async () => {
    const runId = await ticketFor('campaign');
    h.deps.clock += 3600_000;
    expect((await h.call('POST', '/scores', survival(runId, 'campaign'))).status).toBe(201);
    expect(one('SELECT user_id = (SELECT id FROM users) FROM scores')).toBe(1);
  });
});

describe('public profiles', () => {
  it('answer 404 for a name that is no valid address', async () => {
    await quietly('warn', async () => {
      expect((await h.call('GET', '/profiles/%E0%A4%A')).status).toBe(404);
    });
  });
});

describe('tokens', () => {
  const gain = (runId: string, kind: TokenKind): Promise<Response> =>
    h.call('POST', '/me/tokens/gain', { runId, mode: 'campaign', kind, playS: 3000 });

  it('come no faster when the same save is continued again and again', async () => {
    sql('UPDATE users SET endless_unlocked = 1');
    const runId = await ticketFor('campaign');
    h.deps.clock += 600_000;
    const facts = { mode: 'campaign', level: 16, score: 8_000, bosses: 1, durationS: 600, continues: 0 };
    expect((await h.call('PUT', '/me/saves/auto-campaign', { runId, revision: 0, format: 1, gameVer: '0.21.0', facts, data: '{}' })).status).toBe(200);
    let gained = 0;
    await quietly('warn', async () => {
      for (let i = 0; i < 6; i++) {
        const { ticket } = resumeSchema.parse(await (await h.call('POST', '/me/saves/auto-campaign/resume')).json());
        if ((await gain(ticket.runId, 'save')).status === 200) gained++;
        sql('UPDATE profiles SET save_tokens = 0');
      }
    });
    // Ten minutes hold three cooldowns of 190 s, and one more may have been under way.
    expect(gained).toBe(4);
  });
});

describe('the daily job', () => {
  it('removes a deleted player together with the deleted moderator who banned them', async () => {
    h.cookie = '';
    await h.signUp('mod@example.com', 'Moddy');
    const id = (name: string): string => String(one(`SELECT id FROM users WHERE nickname = '${name}'`));
    sql(`INSERT INTO bans (user_id, reason, by_user, created_at) VALUES ('${id('StarAce')}', 'x', '${id('Moddy')}', 0)`);
    sql("UPDATE users SET status = 'deleted', updated_at = 0");
    sql('DELETE FROM sessions');
    sql('DELETE FROM profiles');
    sql('DELETE FROM email_tokens');
    sql('PRAGMA foreign_keys = ON');
    await cleanup(h.db, h.deps.clock + PURGE_AFTER_MS);
    expect(one('SELECT COUNT(*) FROM users')).toBe(0);
  });
});
