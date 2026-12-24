import { describe, expect, it, vi } from 'vitest';
import * as z from 'zod';
import type { RunTicket } from '../../shared/leaderboard-contract.ts';
import { HttpLeaderboard, OfflineLeaderboard, type FetchLike } from '../../js/modules/leaderboard/http-leaderboard.ts';
import { LeaderboardError, type LeaderboardPort } from '../../js/modules/leaderboard/leaderboard-port.ts';
import { LeaderboardService, type FinishedRun } from '../../js/modules/leaderboard/leaderboard-service.ts';
import { loadHighScores } from '../../js/modules/persistence/high-scores.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { validRun } from '../helpers/runs.ts';
import { logRecords } from '../setup.ts';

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

const ticketNo = (n: number): RunTicket => ({ ...ticket, runId: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}` });

const pendingIds = (store: VersionedStorage): string[] =>
  (store.read(STORAGE_KEYS.pendingRuns, z.array(z.object({ run: z.object({ runId: z.string() }) }))) ?? []).map((p) => p.run.runId);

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

  it('sends runs and scores with the session, and keeps a score refused for a missing one', async () => {
    const inits: (RequestInit | undefined)[] = [];
    const port = new HttpLeaderboard('https://lb.example', (_input, init) => {
      inits.push(init);
      return Promise.resolve(json({ error: 'unauthorized' }, 401));
    });
    expect(await kindOf(port.createRun('endless'))).toBe('offline');
    expect(await kindOf(port.submit(validRun()))).toBe('offline');
    expect(inits.map((init) => init?.credentials)).toEqual(['include', 'include']);
  });

  it('gives up on a server that never answers', async () => {
    vi.useFakeTimers();
    try {
      const hanging: FetchLike = (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('aborted', 'AbortError'));
          });
        });
      const kind = kindOf(new HttpLeaderboard('https://lb.example', hanging).createRun('campaign'));
      await vi.runAllTimersAsync();
      expect(await kind).toBe('offline');
    } finally {
      vi.useRealTimers();
    }
  });

  it('gives a refusal without a readable error a plain reason', async () => {
    const port = new HttpLeaderboard('https://lb.example', fakeFetch([() => json({ odd: true }, 400), () => json({ error: 'badRequest' }, 400)]));
    await expect(port.createRun('campaign')).rejects.toMatchObject({ kind: 'rejected', message: 'rejected' });
    await expect(port.createRun('campaign')).rejects.toMatchObject({ kind: 'rejected', message: 'badRequest' });
  });

  it('offline port always fails as offline', async () => {
    const port = new OfflineLeaderboard();
    expect(port.online).toBe(false);
    expect(await kindOf(port.board())).toBe('offline');
    expect(await kindOf(port.createRun())).toBe('offline');
    expect(await kindOf(port.submit())).toBe('offline');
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

  it('reports the rank and leaves nothing pending once the server accepts a run', async () => {
    const store = storage();
    const result = { accepted: true, name: 'Ace', board: 'campaign', rank: 3, weeklyRank: 1 };
    const fetch = fakeFetch([() => json(ticket, 201), () => json(result, 201)]);
    const service = new LeaderboardService(new HttpLeaderboard('https://lb', fetch), store, () => NOW);
    expect(service.online).toBe(true);
    expect(await service.startRun('campaign')).toEqual({ ticket, seed: ticket.seed });
    expect(await service.finishRun(ticket, finished)).toEqual({ status: 'ranked', result, localRank: 1 });
    expect(pendingIds(store)).toEqual([]);
  });

  it('retries only runs that can still succeed: kept when offline or limited, dropped when refused', async () => {
    const store = storage();
    const fetch = fakeFetch([
      () => json({ error: 'internal' }, 503),
      () => json({ error: 'rateLimited' }, 429),
      () => json({ error: 'implausible', reason: 'tooFast' }, 422),
    ]);
    const service = new LeaderboardService(new HttpLeaderboard('https://lb', fetch), store, () => NOW);
    for (const n of [1, 2, 3]) service.savePending(ticketNo(n), finished);
    expect(await service.retryPending()).toBe(0);
    expect(pendingIds(store)).toEqual([ticketNo(1).runId, ticketNo(2).runId]);
    expect(logRecords.map((r) => r.event)).toContain('leaderboard.pendingDropped');
  });

  it('keeps a run that is saved while older runs are being retried', async () => {
    const store = storage();
    const result = { accepted: true, name: 'Ace', board: 'campaign', rank: 3, weeklyRank: 1 };
    const fetch = fakeFetch([
      () => {
        service.savePending(ticketNo(2), finished);
        return json(result, 201);
      },
    ]);
    const service = new LeaderboardService(new HttpLeaderboard('https://lb', fetch), store, () => NOW);
    service.savePending(ticketNo(1), finished);
    expect(await service.retryPending()).toBe(1);
    expect(pendingIds(store)).toEqual([ticketNo(2).runId]);
  });

  it('keeps one entry per run and at most the 20 newest', () => {
    const store = storage();
    const service = new LeaderboardService(new OfflineLeaderboard(), store, () => NOW);
    for (let n = 1; n <= 22; n++) service.savePending(ticketNo(n), finished);
    service.savePending(ticketNo(22), { ...finished, score: 301 });
    expect(pendingIds(store)).toHaveLength(20);
    expect(pendingIds(store)[0]).toBe(ticketNo(3).runId);
    expect(new Set(pendingIds(store)).size).toBe(20);
  });

  it('sends nothing on launch without a leaderboard', async () => {
    const store = storage();
    const service = new LeaderboardService(new OfflineLeaderboard(), store, () => NOW);
    service.savePending(ticket, finished);
    expect(await service.retryPending()).toBe(0);
    expect(pendingIds(store)).toEqual([ticket.runId]);
  });

  it('never hides a programming error behind an offline result', async () => {
    const broken: LeaderboardPort = {
      online: true,
      createRun: () => Promise.reject(new RangeError('bug')),
      submit: () => Promise.reject(new RangeError('bug')),
      board: () => Promise.reject(new RangeError('bug')),
    };
    const service = new LeaderboardService(broken, storage(), () => NOW);
    await expect(service.startRun('campaign')).rejects.toThrow(RangeError);
    await expect(service.finishRun(ticket, finished)).rejects.toThrow(RangeError);
    await expect(service.retryPending()).rejects.toThrow(RangeError);
  });
});
