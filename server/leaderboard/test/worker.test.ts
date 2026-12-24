import { beforeEach, describe, expect, it } from 'vitest';
import {
  boardResponseSchema,
  errorResponseSchema,
  runTicketSchema,
  submitResultSchema,
  TICKET_TTL_MS,
  type RunSubmission,
  type RunTicket,
} from '../../../shared/leaderboard-contract.ts';
import { validRun } from '../../../tests/helpers/runs.ts';
import { handle } from '../src/router.ts';
import { allowedOrigins } from '../src/services/cors.ts';
import { cleanup } from '../src/services/cleanup.ts';
import { issueTicket } from '../src/services/run-tickets.ts';
import { filterName, isBlocked, normalise } from '../src/services/name-filter.ts';
import { HOURLY_LIMIT } from '../src/services/rate-limiter.ts';
import { freshDb, testDeps, type FakeD1, type TestDeps } from './helpers/sql-fake.ts';

const ORIGIN = 'https://game.example';
const BASE = 'https://lb.example/v1';

let db: FakeD1;
let deps: TestDeps;

beforeEach(async () => {
  db = await freshDb();
  deps = testDeps(db);
});

function call(path: string, init: RequestInit & { ip?: string; origin?: string | null } = {}): Promise<Response> {
  const headers = new Headers({ 'content-type': 'application/json', 'cf-connecting-ip': init.ip ?? '203.0.113.7' });
  if (init.origin !== null) headers.set('origin', init.origin ?? ORIGIN);
  return handle(new Request(`${BASE}${path}`, { ...init, headers }), deps, [ORIGIN]);
}

async function ticket(mode: 'campaign' | 'endless' = 'campaign', ip?: string): Promise<RunTicket> {
  // A Survival run belongs to an account; the account tests cover how it gets one.
  if (mode === 'endless') return issueTicket(deps, mode, null, 'player-1');
  const res = await call('/runs', { method: 'POST', body: JSON.stringify({ mode }), ...(ip === undefined ? {} : { ip }) });
  expect(res.status).toBe(201);
  return runTicketSchema.parse(await res.json());
}

function submit(run: RunSubmission, ip?: string): Promise<Response> {
  return call('/scores', { method: 'POST', body: JSON.stringify(run), ...(ip === undefined ? {} : { ip }) });
}

async function errorOf(res: Response): Promise<string> {
  return errorResponseSchema.parse(await res.json()).error;
}

/** Issue a ticket and submit a plausible run after enough wall time. */
async function play(over: Partial<RunSubmission> = {}, ip?: string): Promise<Response> {
  const t = await ticket(over.mode ?? 'campaign', ip);
  deps.clock += 10 * 60 * 1000;
  return submit(validRun({ runId: t.runId, ...over }), ip);
}

describe('CORS', () => {
  it('reduces configured entries to bare origins and skips invalid ones', () => {
    expect(allowedOrigins(' https://pilot.github.io/star-eater-retro/ ,not a url,, http://localhost:5173')).toEqual([
      'https://pilot.github.io',
      'http://localhost:5173',
    ]);
  });

  it('answers preflight for an allowed origin', async () => {
    const res = await call('/runs', { method: 'OPTIONS' });
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
  });

  it('refuses other origins', async () => {
    const res = await call('/runs', { method: 'POST', body: '{}', origin: 'https://evil.example' });
    expect(res.status).toBe(403);
    expect(await errorOf(res)).toBe('forbidden');
  });

  it('allows requests with no origin (curl, cron)', async () => {
    const res = await call('/boards/campaign', { origin: null });
    expect(res.status).toBe(200);
  });
});

describe('run tickets', () => {
  it('issues a ticket valid for 24 hours and stores only a hashed IP', async () => {
    const t = await ticket();
    expect(t.expiresAt - t.issuedAt).toBe(TICKET_TTL_MS);
    const rows = db.raw.exec('SELECT ip_hash FROM runs');
    const hash = rows[0]?.values[0]?.[0];
    expect(typeof hash).toBe('string');
    expect(hash).not.toContain('203.0.113.7');
  });

  it('rejects a bad mode', async () => {
    const res = await call('/runs', { method: 'POST', body: JSON.stringify({ mode: 'cheat' }) });
    expect(res.status).toBe(400);
  });

  it('rejects malformed JSON', async () => {
    const res = await call('/runs', { method: 'POST', body: '{' });
    expect(res.status).toBe(400);
    expect(await errorOf(res)).toBe('badRequest');
  });

  it('rate limits tickets per client', async () => {
    for (let i = 0; i < HOURLY_LIMIT; i++) await ticket('campaign', '198.51.100.1');
    const res = await call('/runs', { method: 'POST', body: JSON.stringify({ mode: 'campaign' }), ip: '198.51.100.1' });
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('3600');
    await ticket('campaign', '198.51.100.2');
  });
});

describe('score submission', () => {
  it('accepts a plausible run and ranks it on both boards', async () => {
    const res = await play();
    expect(res.status).toBe(201);
    const body = submitResultSchema.parse(await res.json());
    expect(body).toMatchObject({ accepted: true, name: 'Ace', board: 'campaign', rank: 1, weeklyRank: 1 });
  });

  it('accepts a ticket only once', async () => {
    const t = await ticket();
    deps.clock += 600_000;
    expect((await submit(validRun({ runId: t.runId }))).status).toBe(201);
    const again = await submit(validRun({ runId: t.runId }));
    expect(again.status).toBe(409);
    expect(await errorOf(again)).toBe('ticketUsed');
  });

  it('rejects unknown, expired and mismatched tickets', async () => {
    expect(await errorOf(await submit(validRun()))).toBe('ticketInvalid');
    const t = await ticket();
    deps.clock += TICKET_TTL_MS + 1;
    expect(await errorOf(await submit(validRun({ runId: t.runId })))).toBe('ticketExpired');
    const e = await ticket('endless');
    deps.clock += 600_000;
    const res = await submit(validRun({ runId: e.runId, mode: 'campaign' }));
    expect(res.status).toBe(422);
  });

  it('rejects play time longer than the ticket has existed', async () => {
    const t = await ticket();
    deps.clock += 60_000;
    const res = await submit(validRun({ runId: t.runId, durationS: 600 }));
    expect(res.status).toBe(422);
    expect(errorResponseSchema.parse(await res.json()).reason).toBe('durationExceedsTicket');
  });

  it('rejects implausible scores, bosses and continues', async () => {
    const reasons: (string | undefined)[] = [];
    for (const over of [{ score: 9_999_999 }, { bosses: 2 }, { continues: 1 }, { durationS: 1, level: 10 }]) {
      const res = await play(over);
      expect(res.status).toBe(422);
      reasons.push(errorResponseSchema.parse(await res.json()).reason);
    }
    expect(reasons).toEqual(['scoreTooHigh', 'bossesMismatch', 'continuesOutsideEndless', 'tooFast']);
  });

  it('replaces blocked or invalid names', async () => {
    const res = await play({ name: 'Sh1t' });
    const body = submitResultSchema.parse(await res.json());
    expect(body.name).toMatch(/^PILOT\d{4}$/);
  });

  it('keeps assist runs off the main and weekly boards', async () => {
    const res = await play({ assist: true });
    expect(submitResultSchema.parse(await res.json())).toMatchObject({ board: 'assist-campaign', weeklyRank: null });
    const main = boardResponseSchema.parse(await (await call('/boards/campaign')).json());
    expect(main.entries).toHaveLength(0);
    const assist = boardResponseSchema.parse(await (await call('/boards/assist-campaign')).json());
    expect(assist.entries[0]?.assist).toBe(true);
  });

  it('rolls back the score when the ticket update fails', async () => {
    const t = await ticket();
    deps.clock += 600_000;
    db.raw.run("CREATE TRIGGER block_submit BEFORE UPDATE ON runs BEGIN SELECT RAISE(ABORT, 'blocked'); END");
    const res = await submit(validRun({ runId: t.runId }));
    expect(res.status).toBe(500);
    expect(db.raw.exec('SELECT COUNT(*) FROM scores')[0]?.values[0]?.[0]).toBe(0);
  });
});

describe('boards', () => {
  it('orders by score, then earlier entry, and honours the limit', async () => {
    await play({ name: 'Low', score: 100 });
    await play({ name: 'High', score: 400 });
    await play({ name: 'Tie', score: 400 });
    const body = boardResponseSchema.parse(await (await call('/boards/campaign?limit=2')).json());
    expect(body.entries.map((e) => [e.rank, e.name])).toEqual([
      [1, 'High'],
      [2, 'Tie'],
    ]);
  });

  it('sends a rank with the first entry only', async () => {
    await play({ name: 'Low', score: 100 });
    await play({ name: 'High', score: 400 });
    const body = boardResponseSchema.parse(await (await call('/boards/campaign')).json());
    expect(body.entries.map((e) => e.pilotRank)).toEqual(['rookie', undefined]);
  });

  it('lists only current-ruleset scores on Endless boards, every ruleset on campaign boards', async () => {
    await play({ name: 'NewEndless', mode: 'endless', score: 300, level: 77, bosses: 5 });
    await play({ name: 'NewCampaign', score: 200 });
    db.raw.exec('UPDATE scores SET ruleset = 1');
    await play({ name: 'Current', mode: 'endless', score: 100, level: 77, bosses: 5 });
    const endless = boardResponseSchema.parse(await (await call('/boards/endless')).json());
    expect(endless.entries.map((e) => e.name)).toEqual(['Current']);
    const campaign = boardResponseSchema.parse(await (await call('/boards/campaign')).json());
    expect(campaign.entries.map((e) => e.name)).toEqual(['NewCampaign']);
  });

  it('resets weekly boards on Monday UTC', async () => {
    await play({ score: 200 });
    deps.clock += 7 * 24 * 60 * 60 * 1000;
    const weekly = boardResponseSchema.parse(await (await call('/boards/weekly-campaign')).json());
    expect(weekly.entries).toHaveLength(0);
    const allTime = boardResponseSchema.parse(await (await call('/boards/campaign')).json());
    expect(allTime.entries).toHaveLength(1);
  });

  it('rejects unknown boards and bad limits', async () => {
    expect((await call('/boards/nope')).status).toBe(404);
    expect((await call('/boards/campaign?limit=0')).status).toBe(400);
    expect((await call('/boards/campaign?limit=101')).status).toBe(400);
    expect((await call('/nowhere')).status).toBe(404);
  });

  it('is cacheable for 30 seconds', async () => {
    const res = await call('/boards/endless');
    expect(res.headers.get('cache-control')).toBe('public, max-age=30');
  });
});

describe('cleanup cron', () => {
  it('expires stale tickets and deletes week-old unsubmitted runs', async () => {
    await ticket();
    await play();
    deps.clock += TICKET_TTL_MS + 1;
    expect(await cleanup(db, deps.clock)).toMatchObject({ expired: 1, deleted: 0 });
    deps.clock += 7 * 24 * 60 * 60 * 1000;
    expect(await cleanup(db, deps.clock)).toMatchObject({ expired: 0, deleted: 1 });
    expect(db.raw.exec('SELECT COUNT(*) FROM runs')[0]?.values[0]?.[0]).toBe(1);
  });
});

describe('name filter', () => {
  it('normalises digit swaps, case and diacritics', () => {
    expect(normalise('Sh1T')).toBe('shit');
    expect(normalise('Ćevap 4')).toBe('cevapa');
    expect(isBlocked('K u r a c')).toBe(true);
    expect(isBlocked('Ana')).toBe(false);
  });

  it('collapses spaces and keeps valid names', () => {
    expect(filterName('  Star   Pilot ', 1)).toBe('Star Pilot');
    expect(filterName('<b>', 12)).toBe('PILOT0012');
  });
});
