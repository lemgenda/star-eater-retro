import { beforeEach, describe, expect, it } from 'vitest';
import { profileSchema } from '../../../shared/accounts-contract.ts';
import { errorResponseSchema } from '../../../shared/leaderboard-contract.ts';
import { santaAnswerSchema, santaStartSchema, santaStatusSchema, type SantaReport, type SantaStart, type SantaStatus } from '../../../shared/santa-contract.ts';
import { DELETED_NAME } from '../src/accounts/account-deletion.ts';
import { harness, PASSWORD, type Harness } from './helpers/account-harness.ts';
import { quietly } from './helpers/quietly.ts';

const at = (text: string): number => Date.parse(text);
const MINUTE = 60_000;
let h: Harness;

const errorOf = async (res: Response): Promise<string> => errorResponseSchema.parse(await res.json()).error;
const status = async (): Promise<SantaStatus> => santaStatusSchema.parse(await (await h.call('GET', '/santa')).json());
const start = async (): Promise<SantaStart> => santaStartSchema.parse(await (await h.call('POST', '/santa/runs')).json());
const report = (run: SantaStart, over: Partial<SantaReport> = {}): Promise<Response> =>
  h.call('PUT', '/santa/runs', { runId: run.ticket.runId, presents: run.presents, lives: run.lives, level: 76, save: null, ...over });

async function staff(email = 'ace@example.com', nickname = 'StarAce'): Promise<string> {
  h.cookie = '';
  await h.signUp(email, nickname);
  h.db.raw.run("UPDATE users SET role = 'moderator' WHERE nickname = ?", [nickname]);
  return h.cookie;
}

/** A player like any other. */
async function player(): Promise<void> {
  await h.signUp();
}

beforeEach(async () => {
  h = await harness();
  h.deps.clock = at('2026-12-27T18:00:00+01:00');
});

describe('who may play', () => {
  it('is every player with an account', async () => {
    await h.signUp();
    expect((await h.call('GET', '/santa')).status).toBe(200);
    expect((await h.call('POST', '/santa/runs')).status).toBe(201);
    h.cookie = '';
    expect((await h.call('GET', '/santa')).status).toBe(401);
    expect((await h.call('POST', '/santa/runs')).status).toBe(401);
  });

  it('ends with the event', async () => {
    await staff();
    const run = await start();
    h.deps.clock = at('2027-01-16T00:00:00+01:00');
    expect((await h.call('GET', '/santa')).status).toBe(410);
    expect((await report(run)).status).toBe(410);
  });
});

describe('a run', () => {
  it('starts with three lives and the values of the day, and goes on where it was left', async () => {
    await staff();
    expect(await status()).toMatchObject({ lives: 3, presents: 0, skill: 9, started: false, board: [] });
    const run = await start();
    expect(run).toMatchObject({ lives: 3, presents: 0, save: null, season: { skill: 9, presentRarity: 2, nickTokenRarity: null } });
    h.deps.clock += 5 * MINUTE;
    const save = { format: 2, gameVer: '0.81.0', data: '{"level":79}' };
    expect((await report(run, { presents: 4, lives: 2, level: 79, save })).status).toBe(200);
    h.deps.clock += MINUTE;
    // A later report without a save keeps the stored one.
    expect((await report(run, { presents: 5, lives: 2, level: 79 })).status).toBe(200);
    const next = await start();
    expect(next).toMatchObject({ lives: 2, presents: 5, save: { format: 2, data: '{"level":79}' } });
    expect(await status()).toMatchObject({ lives: 2, presents: 5, started: true });
  });

  it('answers to its newest visit only', async () => {
    await staff();
    const first = await start();
    await start();
    const res = await report(first, { presents: 1 });
    expect(res.status).toBe(409);
    expect((await status()).presents).toBe(0);
  });

  it('waits for the next day once the lives are gone', async () => {
    await staff();
    const run = await start();
    expect((await report(run, { lives: 0 })).status).toBe(200);
    // Nothing brings a life back on the same day.
    expect((await report(run, { lives: 2 })).status).toBe(200);
    const res = await h.call('POST', '/santa/runs');
    expect(res.status).toBe(429);
    expect(errorResponseSchema.parse(await res.json()).retryAfter).toBe(6 * 60 * 60);
    h.deps.clock = at('2026-12-28T00:00:00+01:00');
    expect((await start()).lives).toBe(3);
  });

  it('gets three lives at midnight in the middle of a visit', async () => {
    await staff();
    h.deps.clock = at('2026-12-27T23:50:00+01:00');
    const run = await start();
    expect(santaAnswerSchema.parse(await (await report(run, { lives: 1 })).json())).toMatchObject({ newLives: null, season: { skill: 9 } });
    h.deps.clock = at('2026-12-28T00:05:00+01:00');
    expect(santaAnswerSchema.parse(await (await report(run, { lives: 1 })).json())).toMatchObject({ newLives: 3, season: { skill: 8 } });
    expect(santaAnswerSchema.parse(await (await report(run, { lives: 3 })).json()).newLives).toBeNull();
  });

  it('stays off the normal boards and saves but may gain tokens', async () => {
    await staff();
    const { ticket } = await start();
    h.deps.clock += 60 * MINUTE;
    const facts = { mode: 'endless', level: 80, score: 10, bosses: 5, durationS: 60, continues: 0 };
    const score = await h.call('POST', '/scores', { runId: ticket.runId, name: 'StarAce', ...facts, assist: false, victory: false });
    expect(await errorOf(score)).toBe('ticketInvalid');
    const save = await h.call('PUT', '/me/saves/auto-endless', { runId: ticket.runId, revision: 0, format: 2, gameVer: '0.81.0', facts, data: '{}' });
    expect(await errorOf(save)).toBe('ticketInvalid');
    expect((await h.call('POST', '/me/tokens/gain', { runId: ticket.runId, mode: 'endless', kind: 'save', playS: 3000 })).status).toBe(200);
  });
});

describe('fair play', () => {
  const send = async (run: SantaStart, over: Partial<SantaReport>): Promise<SantaStatus> => {
    expect((await report(run, over)).status).toBe(200);
    return status();
  };
  /** A report that says more than can be, and the standing after it. */
  const trimmed = async (run: SantaStart, over: Partial<SantaReport>): Promise<SantaStatus> => {
    await quietly('warn', async () => {
      await send(run, over);
    });
    return status();
  };

  // Two may lie ready when the season starts; at rarity 2 one more comes every 40 s.
  it('counts no more Presents than the cooldown of the day allows, and catches up later', async () => {
    await player();
    const run = await start();
    h.deps.clock += 2 * MINUTE;
    expect((await trimmed(run, { presents: 50 })).presents).toBe(5);
    expect((await send(run, { presents: 1 })).presents).toBe(5);
    h.deps.clock += 2 * MINUTE;
    expect((await send(run, { presents: 8 })).presents).toBe(8);
  });

  it('gives nothing for opening the event again and again', async () => {
    await player();
    for (let i = 0; i < 20; i++) expect((await trimmed(await start(), { presents: 1000 })).presents).toBe(2);
    // Nor does the time between two visits count.
    h.deps.clock += 5 * MINUTE;
    expect((await trimmed(await start(), { presents: 1000 })).presents).toBe(2);
  });

  it('counts a long silence as ten minutes', async () => {
    await player();
    const run = await start();
    h.deps.clock += 180 * MINUTE;
    expect((await trimmed(run, { presents: 1000 })).presents).toBe(17);
  });

  it('follows the rarity of the hour', async () => {
    await player();
    h.deps.clock = at('2027-01-15T20:59:00+01:00');
    const run = await start();
    h.deps.clock += 3 * MINUTE;
    // Last Chance: one every 17 s.
    expect((await trimmed(run, { presents: 1000 })).presents).toBe(12);
  });

  it('lets lives grow no faster than Red Rockets and Santa Lives come, and fall at any time', async () => {
    await player();
    const run = await start();
    expect((await trimmed(run, { lives: 9 })).lives).toBe(4);
    expect((await trimmed(run, { lives: 9 })).lives).toBe(4);
    expect((await send(run, { lives: 1 })).lives).toBe(1);
    expect((await trimmed(run, { lives: 3 })).lives).toBe(1);
    // One life in 350 s and one in 450 s: together one every 197 s.
    h.deps.clock += 196_000;
    expect((await trimmed(run, { lives: 2 })).lives).toBe(1);
    h.deps.clock += 2_000;
    expect((await trimmed(run, { lives: 3 })).lives).toBe(2);
    h.deps.clock += 197_000;
    expect((await send(run, { lives: 3 })).lives).toBe(3);
  });

  it('does not charge a life found across midnight', async () => {
    await player();
    h.deps.clock = at('2026-12-27T23:59:00+01:00');
    const run = await start();
    await send(run, { lives: 1 });
    h.deps.clock += 2 * MINUTE;
    expect((await send(run, { lives: 2 })).lives).toBe(3);
    expect((await send(run, { lives: 4 })).lives).toBe(4);
  });
});

describe('high scores', () => {
  it('list the most Presents first, and of equal counts the earlier one', async () => {
    const one = await staff();
    const first = await start();
    const two = await staff('two@example.com', 'Rival');
    const second = await start();
    h.deps.clock += 5 * MINUTE;
    await report(second, { presents: 3 });
    h.cookie = one;
    h.deps.clock += MINUTE;
    await report(first, { presents: 3 });
    expect((await status()).board.map((e) => e.name)).toEqual(['Rival', 'StarAce']);
    // A report of the same count does not move the time it was reached.
    h.cookie = two;
    h.deps.clock += MINUTE;
    await report(second, { presents: 3 });
    expect((await status()).board.map((e) => [e.rank, e.name])).toEqual([[1, 'Rival'], [2, 'StarAce']]);
    h.cookie = one;
    await report(first, { presents: 4 });
    expect((await status()).board[0]).toMatchObject({ name: 'StarAce', presents: 4 });
  });

  it('leave out a deleted account, whose run goes with it', async () => {
    const keep = await staff();
    await staff('two@example.com', 'Rival');
    const run = await start();
    await report(run, { presents: 1 });
    expect((await h.call('DELETE', '/me', { password: PASSWORD })).status).toBe(200);
    h.cookie = keep;
    expect((await status()).board).toEqual([]);
    expect(h.db.raw.exec('SELECT COUNT(*) FROM santa_runs')[0]?.values[0]?.[0]).toBe(0);
    expect(DELETED_NAME).not.toBe('Rival');
  });
});

describe('the nickname token', () => {
  const change = async (): Promise<number | null> => profileSchema.parse(await (await h.call('GET', '/me/profile')).json()).nicknameChangeAt;

  it('appears from New Year for a player without one, and is kept once', async () => {
    await staff();
    h.deps.clock = at('2027-01-02T12:00:00+01:00');
    // An account that never changed its name holds a token already.
    expect((await start()).season.nickTokenRarity).toBeNull();
    await h.call('PATCH', '/me/profile', { nickname: 'NovaAce' });
    expect(await change()).not.toBeNull();
    const run = await start();
    expect(run.season.nickTokenRarity).toBe(7);
    expect((await h.call('POST', '/santa/nick-token', { runId: run.ticket.runId })).status).toBe(200);
    expect(await change()).toBeNull();
    expect((await h.call('POST', '/santa/nick-token', { runId: run.ticket.runId })).status).toBe(422);
    expect((await h.call('PATCH', '/me/profile', { nickname: 'Comet' })).status).toBe(200);
    expect((await h.call('PATCH', '/me/profile', { nickname: 'Meteor' })).status).toBe(409);
  });

  it('cannot be had before New Year', async () => {
    await staff();
    await h.call('PATCH', '/me/profile', { nickname: 'NovaAce' });
    const run = await start();
    expect(run.season.nickTokenRarity).toBeNull();
    expect((await h.call('POST', '/santa/nick-token', { runId: run.ticket.runId })).status).toBe(422);
  });
});
