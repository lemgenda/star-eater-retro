import { describe, expect, it } from 'vitest';
import type { Right } from '../../shared/accounts-contract.ts';
import type { RunTicket } from '../../shared/leaderboard-contract.ts';
import { TOKEN_MAX, type SaveList, type SaveSlot, type SaveWrite, type TokenGain } from '../../shared/progress-contract.ts';
import { AccountsError } from '../../js/modules/accounts/api-transport.ts';
import type { ProgressApi } from '../../js/modules/accounts/progress-api.ts';
import { GameSession } from '../../js/modules/app/game-session.ts';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { passesSpawnRules } from '../../js/modules/collectables/spawn-rules.ts';
import { OfflineLeaderboard } from '../../js/modules/leaderboard/http-leaderboard.ts';
import { LeaderboardService } from '../../js/modules/leaderboard/leaderboard-service.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { advanceLevel } from '../../js/modules/progression/level-flow.ts';
import { campaignEnd } from '../../js/modules/progression/level-planner.ts';
import { captureRun } from '../../js/modules/saves/run-snapshot.ts';
import { saveBody, SaveWriter } from '../../js/modules/saves/save-writer.ts';
import { NO_INPUT } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const cfg = config();
const TICKET: RunTicket = { runId: '00000000-0000-4000-8000-000000000001', seed: 1, mode: 'endless', issuedAt: 0, expiresAt: 1 };
const ACE: Right[] = ['playCampaign', 'cloudProgress', 'campaignAutosave', 'endlessAutosave', 'saveTokens'];

describe('token pickups', () => {
  it('drop only while the account may hold more', () => {
    const w = newWorld({ mode: 'endless' });
    w.run.spawnTable.clocks.saveToken = { sinceSpawn: 9999, misses: 0 };
    expect(passesSpawnRules(w, 'saveToken')).toBe(false);
    w.run.tokens = { save: TOKEN_MAX.save - 1, load: TOKEN_MAX.load };
    expect(passesSpawnRules(w, 'saveToken')).toBe(true);
    w.run.tokens = { save: TOKEN_MAX.save };
    expect(passesSpawnRules(w, 'saveToken')).toBe(false);
  });

  it('drop only the kinds that the account may hold', () => {
    const w = newWorld({ mode: 'endless' });
    for (const kind of ['saveToken', 'pilotToken'] as const) w.run.spawnTable.clocks[kind] = { sinceSpawn: 9999, misses: 0 };
    w.run.tokens = { pilot: 0 };
    expect(passesSpawnRules(w, 'saveToken')).toBe(false);
    expect(passesSpawnRules(w, 'pilotToken')).toBe(true);
    collect(w, spawnCollectable(w, 'pilotToken', { x: 100, y: 100 }));
    expect(w.run.tokens).toEqual({ pilot: 1 });
    w.run.spawnTable.clocks.pilotToken = { sinceSpawn: 9999, misses: 0 };
    w.collectables = [];
    expect(passesSpawnRules(w, 'pilotToken')).toBe(false);
  });

  it('count in the run and raise an event', () => {
    const w = newWorld({ mode: 'endless' });
    w.run.tokens = { save: 1, load: 0 };
    const seen: string[] = [];
    w.events.on('token:collected', (e) => seen.push(e.kind));
    collect(w, spawnCollectable(w, 'loadToken', { x: 100, y: 100 }));
    w.events.flush();
    expect(w.run.tokens).toEqual({ save: 1, load: 1 });
    expect(seen).toEqual(['load']);
  });
});

describe('save points', () => {
  it('mark every level start of a ranked run', () => {
    const storage = new VersionedStorage(new MemoryStore());
    const s = new GameSession(cfg, new LeaderboardService(new OfflineLeaderboard(), storage), storage, {
      attach: () => () => undefined,
      gameOver: () => undefined,
      victory: () => undefined,
      perkOffer: () => undefined,
    });
    const base = newWorld({ mode: 'endless' });
    base.run.level = campaignEnd(cfg) + 2;
    s.resumeFrom({ name: 'Ace', options: { disableInversion: false }, ticket: TICKET, snapshot: captureRun(base), tokens: { save: 2, load: 0 } });
    const w = s.world;
    if (w === null) throw new Error('no world');
    expect(w.run.tokens).toEqual({ save: 2, load: 0 });
    s.step(NO_INPUT, 1 / 60);
    expect(s.savePoint?.snapshot.level).toBe(base.run.level);
    advanceLevel(w);
    s.step(NO_INPUT, 1 / 60);
    expect(s.savePoint?.snapshot.level).toBe(base.run.level + 1);
    expect(saveBody({ ticket: TICKET, snapshot: captureRun(w) }).facts.mode).toBe('endless');
  });
});

function fakeApi(state: { list: SaveList; writes: SaveSlot[]; fail?: AccountsError }): ProgressApi {
  return {
    saves: () => Promise.resolve(state.list),
    writeSave: (slot: SaveSlot, save: SaveWrite) => {
      if (state.fail !== undefined) return Promise.reject(state.fail);
      state.writes.push(slot);
      state.list = { ...state.list, tokens: { ...state.list.tokens, save: state.list.tokens.save - 1 } };
      return Promise.resolve(save.revision + 1);
    },
    gainToken: (gain: TokenGain) => {
      state.list = { ...state.list, tokens: { ...state.list.tokens, [gain.kind]: state.list.tokens[gain.kind] + 1 } };
      return Promise.resolve(state.list.tokens);
    },
  } as unknown as ProgressApi;
}

describe('save writer', () => {
  const point = { ticket: TICKET, snapshot: captureRun(newWorld({ mode: 'endless' })) };

  it('spends a Save Token on a manual slot and keeps the server count', async () => {
    const state = { list: { saves: [], tokens: { save: 2, load: 0, pilot: 0 } }, writes: [] as SaveSlot[] };
    const writer = new SaveWriter(fakeApi(state), () => ACE);
    await writer.refresh();
    await writer.saveManual(point, 'manual-3');
    expect(state.writes).toEqual(['manual-3']);
    expect(writer.state.tokens.save).toBe(1);
    await writer.gainToken(point, 'load', 400);
    expect(writer.state.tokens.load).toBe(1);
  });

  it('refuses manual slots below Ace and passes a conflict to the dialog', async () => {
    const state = { list: { saves: [], tokens: { save: 0, load: 0, pilot: 0 } }, writes: [] as SaveSlot[] };
    const pilot = new SaveWriter(fakeApi(state), () => ['playCampaign', 'campaignAutosave']);
    await expect(pilot.saveManual(point, 'manual-1')).rejects.toThrow(RangeError);
    const failing = { ...state, fail: new AccountsError('conflict') };
    const ace = new SaveWriter(fakeApi(failing), () => ACE);
    await expect(ace.saveManual(point, 'manual-1')).rejects.toMatchObject({ code: 'conflict' });
  });
});
