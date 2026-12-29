import { describe, expect, it, vi } from 'vitest';
import type { SantaReport } from '../../shared/santa-contract.ts';
import { SantaApi } from '../../js/modules/accounts/santa-api.ts';
import { FakeBackend } from '../helpers/fake-backend.ts';

const RUN = '11111111-1111-4111-8111-111111111111';
const season = { skill: 5, presentRarity: 2, nickTokenRarity: null };
const report: SantaReport = { runId: RUN, presents: 3, lives: 2, level: 4, save: null };

describe('the client of Santa Adventure', () => {
  it('reports the run and hands on the token found', async () => {
    const backend = new FakeBackend().on('PUT', '/santa/runs', { season, newLives: 3 }).on('POST', '/santa/nick-token', { kept: false });
    const api = new SantaApi(backend.api().transport);
    expect(await api.report(report)).toEqual({ season, newLives: 3 });
    await api.gainNickToken(RUN);
    expect(backend.calls.map((c) => [c.method, c.path, c.body])).toEqual([
      ['PUT', '/santa/runs', report],
      ['POST', '/santa/nick-token', { runId: RUN }],
    ]);
  });

  it('lets a report outlive the page only while it is small', async () => {
    const backend = new FakeBackend().on('PUT', '/santa/runs', { season, newLives: null });
    const { transport } = backend.api();
    const request = vi.spyOn(transport, 'request');
    const api = new SantaApi(transport);
    await api.report(report);
    await api.report({ ...report, save: { format: 1, gameVer: '0.1.0', data: '{}' } });
    expect(request.mock.calls.map((call) => call[4])).toEqual([{ keepalive: true }, { keepalive: false }]);
  });

  it('refuses an answer that does not fit the contract', async () => {
    const backend = new FakeBackend().on('PUT', '/santa/runs', { season: { ...season, skill: 99 }, newLives: null });
    await expect(new SantaApi(backend.api().transport).report(report)).rejects.toThrow();
  });
});
