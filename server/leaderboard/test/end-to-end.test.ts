/** Game client against the real Worker router and an in-memory database. */
import { describe, expect, it } from 'vitest';
import { HttpLeaderboard } from '../../../js/modules/leaderboard/http-leaderboard.ts';
import { LeaderboardService } from '../../../js/modules/leaderboard/leaderboard-service.ts';
import { MemoryStore, VersionedStorage } from '../../../js/modules/persistence/storage-port.ts';
import { handle } from '../src/router.ts';
import { freshDb, testDeps } from './helpers/sql-fake.ts';

describe('client to Worker', () => {
  it('plays, submits and reads the shared board', async () => {
    const deps = testDeps(await freshDb());
    const fetch = (input: string, init?: RequestInit): Promise<Response> => {
      const headers = new Headers(init?.headers);
      headers.set('cf-connecting-ip', '192.0.2.1');
      return handle(new Request(input, { ...init, headers }), deps, []);
    };
    const service = new LeaderboardService(
      new HttpLeaderboard('https://lb.example', fetch),
      new VersionedStorage(new MemoryStore()),
      () => deps.clock,
    );
    const started = await service.startRun('campaign');
    expect(started.ticket).not.toBeNull();
    deps.clock += 5 * 60 * 1000;
    const outcome = await service.finishRun(started.ticket, {
      name: 'Nova',
      score: 250,
      level: 4,
      mode: 'campaign',
      bosses: 0,
      durationS: 200,
      assist: false,
      continues: 0,
      victory: false,
    });
    expect(outcome).toMatchObject({ status: 'ranked', result: { rank: 1, name: 'Nova' } });
    const board = await service.board('campaign', 10);
    expect(board.map((e) => [e.name, e.score])).toEqual([['Nova', 250]]);
  });
});
