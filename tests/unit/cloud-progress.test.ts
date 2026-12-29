import { describe, expect, it } from 'vitest';
import type { Me } from '../../shared/accounts-contract.ts';
import type { RunTicket } from '../../shared/leaderboard-contract.ts';
import { emptyProgress, mergeProgress, type Progress } from '../../shared/progress-contract.ts';
import { CloudSync, hasLocalProgress, localProgress } from '../../js/modules/accounts/cloud-sync.ts';
import type { ProgressApi } from '../../js/modules/accounts/progress-api.ts';
import { GameSession } from '../../js/modules/app/game-session.ts';
import { OfflineLeaderboard } from '../../js/modules/leaderboard/http-leaderboard.ts';
import { LeaderboardService } from '../../js/modules/leaderboard/leaderboard-service.ts';
import { loadMeta } from '../../js/modules/persistence/meta-progress.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { advanceLevel } from '../../js/modules/progression/level-flow.ts';
import { campaignEnd, isEndlessBossLevel } from '../../js/modules/progression/level-planner.ts';
import { loadEndlessRun, saveEndlessRun } from '../../js/modules/endless/endless-run.ts';
import { recordRun } from '../../js/modules/profile/hangar-profile.ts';
import { captureRun, restoreRun, runSnapshotSchema, type RunSnapshot } from '../../js/modules/saves/run-snapshot.ts';
import { NO_INPUT, type World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const cfg = config();
const NO_HANGAR = emptyProgress().hangar;
const TICKET: RunTicket = { runId: '00000000-0000-4000-8000-000000000001', seed: 99, mode: 'campaign', issuedAt: 0, expiresAt: 1 };

const roundTrip = (snap: RunSnapshot): RunSnapshot => runSnapshotSchema.parse(JSON.parse(JSON.stringify(snap)));

describe('run snapshots', () => {
  it('restores the carried state at the same level as a new run', () => {
    const w = newWorld({ mode: 'endless' });
    w.run.score = 12_345;
    w.run.bestScore = 12_345;
    w.run.playTime = 321.5;
    w.run.perks = { magnet: 2 };
    w.run.arsenal.bullets = 3;
    w.run.mastery.badges.add('blaster-1');
    if (w.player.health !== null) w.player.health.hull = 42;
    const restored = restoreRun(cfg, roundTrip(captureRun(w)), { seed: 7, options: { disableInversion: false }, hangar: NO_HANGAR });
    expect(restored.run).toMatchObject({ level: w.run.level, score: 12_345, playTime: 321.5, perks: { magnet: 2 }, continues: 1 });
    expect(restored.run.arsenal.bullets).toBe(3);
    expect(restored.run.mastery.badges.has('blaster-1')).toBe(true);
    expect(restored.player.health?.hull).toBe(42);
    expect(restored.run.unlocks).toEqual(w.run.unlocks);
  });

  it('keeps a campaign run that went on into Endless', () => {
    const w = newWorld();
    w.run.mode = 'endless';
    w.run.level = campaignEnd(cfg) + 1;
    const restored = restoreRun(cfg, roundTrip(captureRun(w)), { seed: 7, options: { disableInversion: false }, hangar: NO_HANGAR });
    expect(restored.run.startMode).toBe('campaign');
    expect(restored.run.mode).toBe('endless');
  });
});

function sessionWith(saves: RunSnapshot[]): GameSession {
  const storage = new VersionedStorage(new MemoryStore());
  const s = new GameSession(cfg, new LeaderboardService(new OfflineLeaderboard(), storage), storage, {
    attach: () => () => undefined,
    gameOver: () => undefined,
    victory: () => undefined,
    perkOffer: () => undefined,
    autosave: (point) => saves.push(point.snapshot),
  });
  return s;
}

function resumeAt(s: GameSession, mode: 'campaign' | 'endless', level: number): World {
  const base = newWorld({ mode });
  base.run.level = level;
  s.resumeFrom({ name: 'Ace', options: { disableInversion: false }, ticket: { ...TICKET, mode }, snapshot: captureRun(base) });
  const w = s.world;
  if (w === null) throw new Error('no world');
  s.step(NO_INPUT, 1 / 60);
  return w;
}

describe('autosave moments', () => {
  it('saves when the level after a boss level starts, not after a normal level', () => {
    const saves: RunSnapshot[] = [];
    const s = sessionWith(saves);
    const w = resumeAt(s, 'campaign', 14);
    advanceLevel(w);
    s.step(NO_INPUT, 1 / 60);
    expect(saves).toHaveLength(0);
    advanceLevel(w);
    s.step(NO_INPUT, 1 / 60);
    expect(saves).toHaveLength(1);
    expect(saves[0]?.level).toBe(16);
  });

  it('waits for the perk choice after an Endless big boss', () => {
    const saves: RunSnapshot[] = [];
    const s = sessionWith(saves);
    let bossLevel = campaignEnd(cfg) + 1;
    while (!isEndlessBossLevel(cfg, bossLevel)) bossLevel++;
    const w = resumeAt(s, 'endless', bossLevel);
    advanceLevel(w);
    s.step(NO_INPUT, 1 / 60);
    expect(s.state).toBe('choosing');
    expect(saves).toHaveLength(0);
    const perk = w.run.perkOffer?.[0];
    if (perk === undefined) throw new Error('no perk offered');
    s.choosePerk(perk);
    expect(saves).toHaveLength(1);
  });
});

const ME: Me = { nickname: 'Pilot', role: 'player', tier: 'pilot', rights: ['playCampaign', 'cloudProgress', 'campaignAutosave'], locale: 'en', givenRank: null, testerNotice: false, testShips: false, uploads: null };

function fakeApi(cloud: { value: Progress }): ProgressApi {
  return {
    merge: (p: Progress) => {
      cloud.value = mergeProgress(cloud.value, p);
      return Promise.resolve(cloud.value);
    },
  } as unknown as ProgressApi;
}

describe('cloud sync', () => {
  it('asks once on a device with progress and merges after a yes', async () => {
    const storage = new VersionedStorage(new MemoryStore());
    storage.write(STORAGE_KEYS.meta, { endlessUnlocked: false, bestLevel: 9, bossesDefeated: 0 });
    const cloud = { value: emptyProgress() };
    cloud.value.meta.endlessUnlocked = true;
    let asked = 0;
    const sync = new CloudSync({ api: fakeApi(cloud), storage, askImport: () => Promise.resolve(++asked > 0), onMerged: () => undefined });
    expect(hasLocalProgress(storage)).toBe(true);
    await sync.signedIn(ME);
    await sync.signedIn(ME);
    expect(asked).toBe(1);
    expect(cloud.value.meta.bestLevel).toBe(9);
    expect(loadMeta(storage)).toMatchObject({ endlessUnlocked: true, bestLevel: 9 });
  });

  it('keeps the device separate after a no', async () => {
    const storage = new VersionedStorage(new MemoryStore());
    storage.write(STORAGE_KEYS.meta, { endlessUnlocked: false, bestLevel: 9, bossesDefeated: 0 });
    const cloud = { value: emptyProgress() };
    const sync = new CloudSync({ api: fakeApi(cloud), storage, askImport: () => Promise.resolve(false), onMerged: () => undefined });
    await sync.signedIn(ME);
    await sync.push();
    expect(cloud.value.meta.bestLevel).toBe(0);
    expect(localProgress(storage).meta.bestLevel).toBe(9);
  });

  it('keeps two players on one device apart and gives each their own back', async () => {
    const storage = new VersionedStorage(new MemoryStore());
    const clouds: Record<string, { value: Progress }> = { a: { value: emptyProgress() }, b: { value: emptyProgress() } };
    const signIn = async (id: string): Promise<void> => {
      const cloud = clouds[id];
      if (cloud === undefined) throw new Error('unknown player');
      await new CloudSync({ api: fakeApi(cloud), storage, askImport: () => Promise.resolve(true), onMerged: () => undefined }).signedIn({ ...ME, id, nickname: `Pilot ${id}` });
    };
    const shots = (): number => localProgress(storage).hangar.counters.blasterShots;
    await signIn('a');
    const world = newWorld({ mode: 'endless' });
    world.run.mastery.counters.blasterShots = 70;
    recordRun(storage, world);
    saveEndlessRun(storage, captureRun(world));
    await signIn('b');
    expect([shots(), clouds['b']?.value.hangar.counters.blasterShots, loadEndlessRun(storage)]).toEqual([0, 0, null]);
    await signIn('a');
    expect([shots(), clouds['a']?.value.hangar.counters.blasterShots]).toEqual([70, 70]);
    expect(loadEndlessRun(storage)?.level).toBe(world.run.level);
  });

  it('loses nothing that play gains while the account answers', async () => {
    const storage = new VersionedStorage(new MemoryStore());
    const world = newWorld({ mode: 'endless' });
    const api = { merge: (p: Progress) => {
      world.run.mastery.counters.blasterShots = 12;
      recordRun(storage, world);
      return Promise.resolve(p);
    } } as unknown as ProgressApi;
    await new CloudSync({ api, storage, askImport: () => Promise.resolve(true), onMerged: () => undefined }).signedIn(ME);
    expect(localProgress(storage).hangar.counters.blasterShots).toBe(12);
  });

  it('syncs a device with no progress without asking', async () => {
    const storage = new VersionedStorage(new MemoryStore());
    const cloud = { value: emptyProgress() };
    cloud.value.hangar.counters.blasterShots = 40;
    const sync = new CloudSync({ api: fakeApi(cloud), storage, askImport: () => Promise.reject(new Error('asked')), onMerged: () => undefined });
    await sync.signedIn(ME);
    expect(localProgress(storage).hangar.counters.blasterShots).toBe(40);
  });
});
