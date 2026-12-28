import { beforeEach, describe, expect, it, vi } from 'vitest';
import { meSchema, mfaEnrolSchema } from '../../../shared/accounts-contract.ts';
import { statsReportResultSchema, type StatsReportResult } from '../../../shared/stats-contract.ts';
import { TEST_SHIP_HOURS } from '../../../shared/test-ships.ts';
import { REPORTS_PER_DAY, reportListSchema, surveyDueSchema, testerTeamSchema, type ReportListing, type TesterTeam } from '../../../shared/tester-contract.ts';
import { fromBase32, stepAt, totpCode } from '../src/accounts/totp.ts';
import { EmailSendError, type EmailSender } from '../src/accounts/email.ts';
import { remindOfSurveys, SURVEY_REMIND_MS } from '../src/accounts/survey-reminders.ts';
import { unlockTestShips } from '../src/accounts/test-ship-unlock.ts';
import { harness, PASSWORD, type Harness } from './helpers/account-harness.ts';
import { quietly } from './helpers/quietly.ts';

const REPORT = {
  kind: 'broken',
  text: 'The boss flew out of the screen',
  place: { mode: 'endless', level: 90, score: 1200, playTimeS: 300, practice: false, style: 'retro', version: '0.111.0', screen: '1920x1080', browser: 'Firefox' },
};
const ANSWERS = {
  start: { choice: 'yes' },
  steering: { choice: 'right' },
  controls: { choice: '4' },
  readable: { choice: 'mostly' },
  broken: { choice: 'yes', text: 'The sound stopped once' },
  goOn: { choice: 'yes' },
};

let h: Harness;
let tester = '';
let admin = '';

const as = (cookie: string, method: 'GET' | 'POST', path: string, body?: unknown): Promise<Response> => {
  h.cookie = cookie;
  return h.call(method, path, body);
};
const one = (query: string): unknown => h.db.raw.exec(query)[0]?.values[0]?.[0];
const reports = async (status: string): Promise<ReportListing> => reportListSchema.parse(await (await as(admin, 'GET', `/admin/reports?status=${status}`)).json());
const due = async (): Promise<string | null> => surveyDueSchema.parse(await (await as(tester, 'GET', '/me/surveys')).json()).due;

function played(seconds: number, startedAfter: number, id: string): void {
  h.db.raw.run(
    `INSERT INTO play_sessions (id, user_id, started_at, active_s, ended_at) SELECT '${id}', id, tester_since + ${String(startedAfter)}, ${String(seconds)}, tester_since + 1 FROM users WHERE nickname = 'Tess'`,
  );
}

beforeEach(async () => {
  h = await harness();
  await h.signUp('tess@example.com', 'Tess');
  tester = h.cookie;
  h.db.raw.run(`UPDATE users SET tester_since = ${String(h.deps.clock)} WHERE nickname = 'Tess'`);
  h.cookie = '';
  await h.signUp('admin@example.com', 'Boss');
  h.db.raw.run("UPDATE users SET role = 'admin' WHERE nickname = 'Boss'");
  const enrol = mfaEnrolSchema.parse(await (await h.call('POST', '/me/mfa/enrol', { password: PASSWORD })).json());
  await h.call('POST', '/me/mfa/confirm', { code: await totpCode(fromBase32(enrol.secret), stepAt(h.deps.clock)) });
  admin = h.cookie;
});

describe('problem reports', () => {
  it('go from a tester to the admins, who mark them done', async () => {
    expect((await as(tester, 'POST', '/me/reports', REPORT)).status).toBe(201);
    const listed = await reports('open');
    expect(listed).toMatchObject({ open: 1, reports: [{ ...REPORT, nickname: 'Tess', status: 'open' }] });
    expect((await as(admin, 'POST', `/admin/reports/${listed.reports[0]?.id ?? ''}`, { status: 'done' })).status).toBe(200);
    expect((await reports('open')).reports).toEqual([]);
    expect((await reports('done')).reports).toHaveLength(1);
  });

  it('are for testers only, and only admins read them', async () => {
    expect((await as(admin, 'POST', '/me/reports', REPORT)).status).toBe(403);
    expect((await as(tester, 'GET', '/admin/reports?status=open')).status).toBe(403);
  });

  it('need some words and stop at the daily limit', async () => {
    expect((await as(tester, 'POST', '/me/reports', { ...REPORT, text: 'bad' })).status).toBe(400);
    for (let i = 0; i < REPORTS_PER_DAY; i++) await as(tester, 'POST', '/me/reports', REPORT);
    expect((await as(tester, 'POST', '/me/reports', REPORT)).status).toBe(429);
  });
});

describe('surveys', () => {
  it('come after an hour as a tester; play from before does not count', async () => {
    played(9000, -1000, 'before');
    expect(await due()).toBeNull();
    expect((await as(tester, 'POST', '/me/surveys/first-flight', { answers: ANSWERS })).status).toBe(409);
    played(3600, 0, 'after');
    expect(await due()).toBe('first-flight');
  });

  it('are answered once', async () => {
    played(3600, 0, 'after');
    expect((await as(tester, 'POST', '/me/surveys/first-flight', { answers: ANSWERS })).status).toBe(201);
    expect(await due()).toBeNull();
    expect((await as(tester, 'POST', '/me/surveys/first-flight', { answers: ANSWERS })).status).toBe(409);
    expect(one('SELECT COUNT(*) FROM survey_answers')).toBe(1);
  });

  it('refuse answers that do not fit', async () => {
    played(3600, 0, 'after');
    const { goOn, ...missing } = ANSWERS;
    for (const answers of [missing, { ...ANSWERS, goOn: { choice: 'perhaps' } }, { ...ANSWERS, goOn: { ...goOn, text: 'no line here' } }]) {
      expect((await as(tester, 'POST', '/me/surveys/first-flight', { answers })).status).toBe(400);
    }
  });
});

it('reports and answers leave with the account', async () => {
  played(3600, 0, 'after');
  await as(tester, 'POST', '/me/reports', REPORT);
  await as(tester, 'POST', '/me/surveys/first-flight', { answers: ANSWERS });
  expect((await h.call('GET', '/me/export')).status).toBe(200);
  expect((await h.call('DELETE', '/me', { password: PASSWORD })).status).toBe(200);
  expect(one('SELECT (SELECT COUNT(*) FROM tester_reports) + (SELECT COUNT(*) FROM survey_answers)')).toBe(0);
});

describe('the beta team', () => {
  const team = async (): Promise<TesterTeam['testers'][number] | undefined> => testerTeamSchema.parse(await (await as(admin, 'GET', '/admin/testers')).json()).testers[0];
  const save = (level: number, form: number): void => {
    h.db.raw.run(
      `INSERT OR REPLACE INTO saves (user_id, slot, format, game_ver, data_json, revision, saved_at) SELECT id, 'auto-endless', 2, '1', '${JSON.stringify({ level, form })}', 1, 1 FROM users WHERE nickname = 'Tess'`,
    );
  };

  it('shows play time, accuracy, answers and reports', async () => {
    played(3600, 0, 'after');
    h.db.raw.run("INSERT INTO stats (user_id, key, value) SELECT id, 'shots.starBlaster', 200 FROM users WHERE nickname = 'Tess'");
    h.db.raw.run("INSERT INTO stats (user_id, key, value) SELECT id, 'hits.starBlaster', 50 FROM users WHERE nickname = 'Tess'");
    await as(tester, 'POST', '/me/reports', REPORT);
    await as(tester, 'POST', '/me/surveys/first-flight', { answers: ANSWERS });
    expect(await team()).toMatchObject({ nickname: 'Tess', playedS: 3600, shots: 200, hits: 50, surveys: 1, reports: 1, skill: null, claimed: null });
    expect((await as(tester, 'GET', '/admin/testers')).status).toBe(403);
  });

  it('tells the ships flown in Survival, and forgets them when the test ends', async () => {
    const send = (deltas: Record<string, number>): Promise<Response> => as(tester, 'POST', '/me/stats', { sessionId: crypto.randomUUID(), activeS: 10, deltas });
    expect((await send({ 'testShip.5.runs': 1, 'testShip.5.playedS': 10, 'testShip.0.levels': 1 })).status).toBe(200);
    expect((await send({ 'testShip.11.runs': 1 })).status).toBe(400);
    expect((await team())?.ships).toEqual([
      { level: 0, runs: 0, playedS: 0, levels: 1, bosses: 0, losses: 0 },
      { level: 5, runs: 1, playedS: 10, levels: 0, bosses: 0, losses: 0 },
    ]);
    await as(admin, 'POST', '/admin/testers/end', {});
    expect(one("SELECT COUNT(*) FROM stats WHERE key LIKE 'testShip%'")).toBe(0);
  });

  it('knows the skill once three levels of Survival are cleared', async () => {
    save(78, 0.7);
    expect((await team())?.skill).toBeNull();
    save(79, 0.7);
    expect((await team())?.skill).toBe(4);
    save(79, 0);
    expect((await team())?.skill).toBe(1);
  });
});

describe('the folder for pictures', () => {
  const url = 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing';
  const mine = async (): Promise<string | null> => meSchema.parse(await (await as(tester, 'GET', '/me')).json()).uploads;
  const set = async (value: string | null): Promise<number> => (await as(admin, 'POST', `/admin/testers/${String(one("SELECT id FROM users WHERE nickname = 'Tess'"))}/uploads`, { url: value })).status;

  it('is set by an admin and seen by the tester until the test ends', async () => {
    expect(await set(url)).toBe(200);
    expect(await mine()).toBe(url);
    expect(one("SELECT detail_json FROM audit_log WHERE action = 'tester-uploads'")).toBe('{"set":true}');
    await as(admin, 'POST', '/admin/testers/end', {});
    expect(await mine()).toBeNull();
    expect(one('SELECT COUNT(*) FROM users WHERE uploads_url IS NOT NULL')).toBe(0);
    expect(await set(url)).toBe(404);
  });

  it('takes nothing but a folder of Google Drive, from admins only', async () => {
    for (const bad of ['https://drive.google.com.example.com/drive/folders/1AbCdEfGhIjKlMnOp', 'http://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp', 'javascript:alert(1)']) expect(await set(bad)).toBe(400);
    expect(await set(null)).toBe(200);
    expect((await as(tester, 'POST', '/admin/testers/11111111-1111-4111-8111-111111111111/uploads', { url })).status).toBe(403);
  });

  it('comes with the wishes of the latest survey reached, answered or not', async () => {
    played(3600, 0, 'after');
    await as(tester, 'POST', '/me/surveys/first-flight', { answers: ANSWERS });
    expect(surveyDueSchema.parse(await (await as(tester, 'GET', '/me/surveys')).json())).toEqual({ due: null, stage: 'first-flight' });
  });
});

describe('the test ships', () => {
  const report = async (): Promise<StatsReportResult> =>
    statsReportResultSchema.parse(await (await as(tester, 'POST', '/me/stats', { sessionId: crypto.randomUUID(), activeS: 10, deltas: {} })).json());
  const open = async (): Promise<boolean> => meSchema.parse(await (await as(tester, 'GET', '/me')).json()).testShips;
  const mails = (): string[] => h.outbox.sent.filter((m) => m.subject.includes('test ships')).map((m) => m.text);
  const sixHours = TEST_SHIP_HOURS * 3600;

  it('open after six hours as a tester, with one email', async () => {
    played(sixHours, -1, 'before');
    played(sixHours - 60, 0, 'after');
    expect([(await report()).testShips, await open(), mails()]).toEqual([false, false, []]);
    played(60, 1, 'more');
    expect([(await report()).testShips, await open()]).toEqual([true, true]);
    await report();
    expect(mails()).toHaveLength(1);
    expect(mails()[0]).toContain('Hello Tess');
    expect(mails()[0]).toContain('6 hours');
  });

  it('open even when the email fails, which the daily job sends again', async () => {
    played(sixHours, 0, 'after');
    const send = vi.fn<EmailSender['send']>().mockRejectedValueOnce(new EmailSendError('down')).mockResolvedValue();
    const mail = { email: { send }, appUrl: 'https://game.test/' };
    await quietly('warn', async () => {
      expect(await unlockTestShips(h.deps.db, mail)).toBe(0);
    });
    expect(await open()).toBe(true);
    expect([await unlockTestShips(h.deps.db, mail), await unlockTestShips(h.deps.db, mail)]).toEqual([1, 0]);
  });

  it('stay closed for players, and close with the role', async () => {
    played(sixHours, 0, 'after');
    await report();
    h.db.raw.run('UPDATE users SET tester_since = NULL');
    expect(await open()).toBe(false);
    h.db.raw.run('UPDATE users SET test_ships = 0');
    expect((await report()).testShips).toBe(false);
  });
});

describe('the reminder', () => {
  const run = (days: number, send: EmailSender['send'] = () => Promise.resolve()): Promise<number> =>
    remindOfSurveys(h.deps.db, { send }, 'https://game.test/', h.deps.clock + days * (SURVEY_REMIND_MS / 3));

  it('goes out once, three days after the survey was due', async () => {
    played(3600, 0, 'after');
    expect([await run(0), await run(2)]).toEqual([0, 0]);
    const send = vi.fn<EmailSender['send']>(() => Promise.resolve());
    expect(await run(3, send)).toBe(1);
    expect(send.mock.calls[0]?.[0]).toMatchObject({ to: 'tess@example.com' });
    expect(send.mock.calls[0]?.[0].text).toContain('https://game.test/');
    expect(await run(4)).toBe(0);
  });

  it('spares those who answered', async () => {
    played(3600, 0, 'after');
    await run(0);
    await as(tester, 'POST', '/me/surveys/first-flight', { answers: ANSWERS });
    expect(await run(3)).toBe(0);
  });

  it('is tried again after a mail that failed', async () => {
    played(3600, 0, 'after');
    await run(0);
    await quietly('warn', async () => {
      expect(await run(3, () => Promise.reject(new EmailSendError('down')))).toBe(0);
    });
    expect(await run(4)).toBe(1);
  });
});

describe('the end of the test', () => {
  const end = (cookie: string): Promise<Response> => as(cookie, 'POST', '/admin/testers/end', {});

  it('takes the names off, gives the badge and makes testers players', async () => {
    played(3600, 0, 'after');
    await as(tester, 'POST', '/me/reports', REPORT);
    await as(tester, 'POST', '/me/surveys/first-flight', { answers: ANSWERS });
    expect((await end(admin)).status).toBe(200);
    expect((await reports('open')).reports).toMatchObject([{ nickname: null, text: REPORT.text }]);
    expect(one('SELECT COUNT(*) FROM survey_answers WHERE user_id IS NULL')).toBe(1);
    expect(one('SELECT COUNT(*) FROM users WHERE tester_since IS NOT NULL')).toBe(0);
    expect(one("SELECT u.nickname FROM user_achievements a JOIN users u ON u.id = a.user_id WHERE a.achievement = 'testPilot'")).toBe('Tess');
    expect(one("SELECT detail_json FROM audit_log WHERE action = 'beta-ended'")).toBe('{"testers":1}');
    expect((await as(tester, 'POST', '/me/reports', REPORT)).status).toBe(403);
  });

  it('is for admins only', async () => {
    expect((await end(tester)).status).toBe(403);
    expect(one('SELECT COUNT(*) FROM users WHERE tester_since IS NOT NULL')).toBe(1);
  });
});
