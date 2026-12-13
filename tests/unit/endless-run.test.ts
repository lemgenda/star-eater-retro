/**
 * The one Endless run per player (spec 20.2, decisions D-02 and D-03):
 * the run store, the legacy move of the hangar's values, the mastery data
 * switch, and the session's start, level-start mirror and resume.
 */
import { describe, expect, it } from 'vitest';
import { GameSession } from '../../js/modules/app/game-session.ts';
import { EndlessRun } from '../../js/modules/endless/endless-run.ts';
import { OfflineLeaderboard } from '../../js/modules/leaderboard/http-leaderboard.ts';
import { EMPTY_HANGAR } from '../../js/modules/mastery/mastery-tracker.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { defaultProfile, loadProfile, PROFILE_VERSION } from '../../js/modules/profile/hangar-profile.ts';
import { advanceLevel } from '../../js/modules/progression/level-flow.ts';
import { LeaderboardService } from '../../js/modules/leaderboard/leaderboard-service.ts';
import { captureRun } from '../../js/modules/saves/run-snapshot.ts';
import { NO_INPUT, type HangarSnapshot } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const cfg = config();
const OPTIONS = { disableInversion: false };

/** A hangar from before the one-run change: upgrades, capacities and mastery. */
const LEGACY: HangarSnapshot = {
  counters: { blasterShots: 5_000, beamEnergy: 0, ionPulses: 0, starPowerSeconds: 0, shieldSeconds: 0, shieldRegained: 0, thrustSeconds: 0 },
  badges: ['FullBurst'],
  magazineCapacity: 40,
  energyCapacity: 150,
  ship: { shieldMax: 200, shieldRegen: 6, hullMax: 180 },
};

const storage = (): VersionedStorage => new VersionedStorage(new MemoryStore());

function storeLegacy(store: VersionedStorage): void {
  store.write(STORAGE_KEYS.hangar, { version: PROFILE_VERSION, ...LEGACY, ship: { ...LEGACY.ship } });
}

function session(store: VersionedStorage): GameSession {
  return new GameSession(cfg, new LeaderboardService(new OfflineLeaderboard(), store), store, {
    attach: () => () => undefined,
    gameOver: () => undefined,
    victory: () => undefined,
    perkOffer: () => undefined,
  });
}

/** An Endless run opens with a perk choice; the level start is kept once it is made. */
function choosePerk(s: GameSession): void {
  s.step(NO_INPUT, 1 / 60);
  const perk = s.world?.run.perkOffer?.[0];
  if (perk !== undefined) s.choosePerk(perk);
}

describe('Endless run store', () => {
  it('starts with no run and keeps only Endless snapshots', () => {
    const run = new EndlessRun(storage(), cfg.endless.run);
    expect(run.snapshot).toBeNull();
    run.keep(captureRun(newWorld()));
    expect(run.snapshot).toBeNull();
    const endless = newWorld({ mode: 'endless' });
    run.keep(captureRun(endless));
    expect(run.snapshot?.level).toBe(endless.run.level);
  });

  it('moves the hangar\'s legacy values into the first run only', () => {
    const run = new EndlessRun(storage(), cfg.endless.run);
    expect(run.hangarFor(LEGACY)).toEqual(LEGACY);
    expect(run.begin(LEGACY)).toEqual(LEGACY);
    const next = run.hangarFor(LEGACY);
    expect(next).toEqual({ ...EMPTY_HANGAR, badges: ['FullBurst'] });
  });

  it('keeps mastery across runs when the data switch says so (decision D-03 reverted)', () => {
    const run = new EndlessRun(storage(), { resetMastery: false });
    run.forget();
    expect(run.hangarFor(LEGACY)).toEqual({ ...EMPTY_HANGAR, badges: ['FullBurst'], counters: LEGACY.counters });
  });

  it('shows the run\'s own mastery, capacities and upgrades in the hangar', () => {
    const run = new EndlessRun(storage(), cfg.endless.run);
    const profile = { ...defaultProfile(), badges: ['FullBurst'] };
    run.forget();
    expect(run.hangarView(profile)).toMatchObject({ counters: { blasterShots: 0 }, magazineCapacity: 0, badges: ['FullBurst'] });
    const w = newWorld({ mode: 'endless' });
    w.run.mastery.counters.blasterShots = 12.7;
    w.run.mastery.badges.add('LongRange');
    w.run.arsenal.capacity = 30;
    if (w.player.health !== null) w.player.health.hullMax = 160;
    run.keep(captureRun(w));
    expect(run.hangarView(profile)).toMatchObject({
      counters: { blasterShots: 12 },
      badges: ['FullBurst', 'LongRange'],
      magazineCapacity: 30,
      ship: { hullMax: 160 },
    });
  });
});

describe('the session and the one Endless run', () => {
  it('starts the first Endless run from the legacy hangar, then a new run from nothing', async () => {
    const store = storage();
    storeLegacy(store);
    const s = session(store);
    await s.start({ mode: 'endless', assist: false, name: 'Ace', options: OPTIONS });
    expect(s.world?.player.health).toMatchObject({ shieldMax: cfg.arsenal.capacitor.stats.shieldCapacity.start, hullMax: 190 });
    expect(s.world?.run.mastery.counters.blasterShots).toBe(5_000);
    choosePerk(s);
    expect(s.endlessRun.snapshot?.mode).toBe('endless');
    s.quitToTitle();
    await s.start({ mode: 'endless', assist: false, name: 'Ace', options: OPTIONS });
    expect(s.world?.player.health).toMatchObject({ shieldMax: cfg.arsenal.capacitor.stats.shieldCapacity.start, hullMax: cfg.endless.components.structuralIntegrity.base });
    expect(s.world?.run.mastery.counters.blasterShots).toBe(0);
    expect(s.world?.run.mastery.badges.has('FullBurst')).toBe(true);
  });

  it('keeps the run at every level start and resumes it with its state', async () => {
    const store = storage();
    const s = session(store);
    expect(s.resumeLocal({ name: 'Ace', options: OPTIONS })).toBe(false);
    await s.start({ mode: 'endless', assist: false, name: 'Ace', options: OPTIONS });
    const w = s.world;
    const health = w?.player.health;
    if (w === null || health === null || health === undefined) throw new Error('no Endless world');
    w.run.components.structuralIntegrity = 2;
    w.run.components.ammoMagazine = 1;
    w.run.components.armourPlating = 3;
    w.run.perks = { magnet: 1 };
    w.run.perkOffer = null;
    advanceLevel(w);
    s.step(NO_INPUT, 1 / 60);
    const kept = s.endlessRun.snapshot;
    expect(kept?.level).toBe(w.run.level);
    s.quitToTitle();
    expect(s.resumeLocal({ name: 'Ace', options: OPTIONS })).toBe(true);
    const resumed = s.world;
    expect(resumed?.run.level).toBe(kept?.level);
    expect(resumed?.run.components).toMatchObject({ structuralIntegrity: 2, ammoMagazine: 1, armourPlating: 3 });
    expect(resumed?.player.health?.hullMax).toBe(280);
    expect(resumed?.run.arsenal.capacity).toBe(98);
    expect(resumed?.run.perks).toEqual({ magnet: 1 });
  });

  it('never lets a practice run replace the real run', async () => {
    const store = storage();
    const s = session(store);
    await s.start({ mode: 'endless', assist: false, name: 'Ace', options: OPTIONS });
    choosePerk(s);
    const real = s.endlessRun.snapshot;
    expect(real).not.toBeNull();
    s.quitToTitle();
    await s.start({ mode: 'endless', assist: false, name: 'Dev', options: { ...OPTIONS, invincible: true } });
    advanceLevel(s.world ?? newWorld());
    s.step(NO_INPUT, 1 / 60);
    expect(s.endlessRun.snapshot).toEqual(real);
  });

  it('leaves the campaign and the hangar\'s campaign values alone', async () => {
    const store = storage();
    storeLegacy(store);
    const s = session(store);
    await s.start({ mode: 'campaign', assist: false, name: 'Ace', options: OPTIONS });
    expect(s.world?.run.mastery.counters.blasterShots).toBe(5_000);
    s.quitToTitle();
    expect(s.endlessRun.snapshot).toBeNull();
    expect(loadProfile(store)).toMatchObject({ magazineCapacity: 40, ship: LEGACY.ship });
  });
});
