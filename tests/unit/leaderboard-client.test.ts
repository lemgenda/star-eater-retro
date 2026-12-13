import { describe, expect, it } from 'vitest';
import * as z from 'zod';
import type { RunTicket } from '../../shared/leaderboard-contract.ts';
import { HttpLeaderboard, OfflineLeaderboard, type FetchLike } from '../../js/modules/leaderboard/http-leaderboard.ts';
import { LeaderboardError } from '../../js/modules/leaderboard/leaderboard-port.ts';
import { LeaderboardService, type FinishedRun } from '../../js/modules/leaderboard/leaderboard-service.ts';
import { loadHighScores } from '../../js/modules/persistence/high-scores.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';

const NOW = Date.UTC(2026, 11, 9);

const ticket: RunTicket = {
  runId: '0b9d6c1e-4c3a-4f7e-9a51-2f6d8e1c3b70',
  seed: 77,
  mode: 'campaign',
  issuedAt: NOW,
  expiresAt: NOW + 86_400_000,
};

const finished: FinishedRun = {
  name: 'Ace',
  score: 300,
  level: 5,
  mode: 'campaign',
  bosses: 0,
  durationS: 120,
  assist: false,
  continues: 0,
  victory: false,
};

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function fakeFetch(responses: (() => Response)[]): FetchLike & { calls: string[] } {
  const calls: string[] = [];
  const fn = (input: string, init?: RequestInit): Promise<Response> => {
    calls.push(`${init?.method ?? 'GET'} ${input}`);
    const next = responses.shift();
    if (next === undefined) return Promise.reject(new TypeError('network down'));
    return Promise.resolve(next());
  };
  return Object.assign(fn, { calls });
}

async function kindOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return 'resolved';
  } catch (error) {
    if (!(error instanceof LeaderboardError)) throw error;
    return error.kind;
  }
}

describe('HttpLeaderboard', () => {
  it('calls versioned routes and validates responses', async () => {
    const fetch = fakeFetch([() => json(ticket, 201)]);
    const port = new HttpLeaderboard('https://lb.example/', fetch);
    expect(await port.createRun('campaign')).toEqual(ticket);
    expect(fetch.calls).toEqual(['POST https://lb.example/v1/runs']);
  });

  it('maps failures to typed error kinds', async () => {
    const port = new HttpLeaderboard('https://lb.example', fakeFetch([
      () => json({ error: 'rateLimited', retryAfter: 60 }, 429),
      () => json({ error: 'internal' }, 503),
      () => json({ error: 'implausible', reason: 'tooFast' }, 422),
      () => json({ unexpected: true }),
      () => new Response('<html>', { status: 200 }),
    ]));
    expect(await kindOf(port.createRun('campaign'))).toBe('rateLimited');
    expect(await kindOf(port.createRun('campaign'))).toBe('offline');
    expect(await kindOf(port.createRun('campaign'))).toBe('rejected');
    expect(await kindOf(port.createRun('campaign'))).toBe('invalid');
    expect(await kindOf(port.createRun('campaign'))).toBe('invalid');
    expect(await kindOf(port.createRun('campaign'))).toBe('offline');
  });

  it('offline port always fails as offline', async () => {
    const port = new OfflineLeaderboard();
    expect(port.online).toBe(false);
    expect(await kindOf(port.board())).toBe('offline');
  });
});

describe('LeaderboardService', () => {
  const storage = (): VersionedStorage => new VersionedStorage(new MemoryStore());

  it('plays offline with a random seed and still records locally', async () => {
    const store = storage();
    const service = new LeaderboardService(new OfflineLeaderboard(), store, () => NOW);
    const started = await service.startRun('campaign');
    expect(started.ticket).toBeNull();
    const outcome = await service.finishRun(null, finished);
    expect(outcome).toEqual({ status: 'offline', localRank: 1 });
    expect(loadHighScores(store)).toHaveLength(1);
  });

  it('falls back to offline play when the ticket request fails', async () => {
    const service = new LeaderboardService(new HttpLeaderboard('https://lb', fakeFetch([])), storage(), () => NOW);
    expect((await service.startRun('campaign')).ticket).toBeNull();
  });

  it('keeps a failed submission pending and retries it on launch', async () => {
    const store = storage();
    const result = { accepted: true, name: 'Ace', board: 'campaign', rank: 3, weeklyRank: 1 };
    const fetch = fakeFetch([() => json({ error: 'internal' }, 500), () => json(result, 201)]);
    const service = new LeaderboardService(new HttpLeaderboard('https://lb', fetch), store, () => NOW);
    expect((await service.finishRun(ticket, finished)).status).toBe('pending');
    expect(await service.retryPending()).toBe(1);
    expect(await service.retryPending()).toBe(0);
  });

  it('drops a rejected run instead of retrying it', async () => {
    const store = storage();
    const fetch = fakeFetch([() => json({ error: 'implausible', reason: 'tooFast' }, 422)]);
    const service = new LeaderboardService(new HttpLeaderboard('https://lb', fetch), store, () => NOW);
    expect(await service.finishRun(ticket, finished)).toMatchObject({ status: 'rejected', reason: 'tooFast' });
    expect(store.read(STORAGE_KEYS.pendingRuns, z.array(z.unknown()))).toEqual([]);
  });

  it('drops pending runs whose ticket has expired', async () => {
    const store = storage();
    let now = NOW;
    const service = new LeaderboardService(new HttpLeaderboard('https://lb', fakeFetch([])), store, () => now);
    service.savePending(ticket, finished);
    now += 86_400_001;
    expect(await service.retryPending()).toBe(0);
  });
});
