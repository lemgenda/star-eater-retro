/**
 * One Endless run per player (spec 20.2): the stored run, what a run
 * starts with, what it keeps, and how the session resumes it.
 */
import { describe, expect, it, vi } from 'vitest';
import { GameSession, type SessionHooks } from '../../js/modules/app/game-session.ts';
import {
  adoptRunUpgrades,
  hangarForRun,
  hangarForLentShip,
  hasEndlessRun,
  keepRunProgress,
  loadEndlessRun,
  resetEndlessRun,
  saveEndlessRun,
} from '../../js/modules/endless/endless-run.ts';
import { OfflineLeaderboard } from '../../js/modules/leaderboard/http-leaderboard.ts';
import { LeaderboardService } from '../../js/modules/leaderboard/leaderboard-service.ts';
import { EMPTY_HANGAR, recordUse } from '../../js/modules/mastery/mastery-tracker.ts';
import { loadHighScores, recordHighScore } from '../../js/modules/persistence/high-scores.ts';
import { loadMeta, updateMeta } from '../../js/modules/persistence/meta-progress.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { fullyUpgraded } from '../../js/modules/profile/elite-ace.ts';
import { ELITE_BADGE } from '../../shared/pilot-rank.ts';
import { noComponents, raiseComponent } from '../../js/modules/endless/components.ts';
import { defaultProfile, loadProfile } from '../../js/modules/profile/hangar-profile.ts';
import { MASTERY_COUNTERS } from '../../shared/progress-contract.ts';
import { COMPONENT_IDS } from '../../js/modules/config/endless-schema.ts';
import { localProgress } from '../../js/modules/accounts/cloud-sync.ts';
import { fitShieldMastery } from '../../js/modules/endless/ship-mastery.ts';
import { blasterStats } from '../../js/modules/weapons/weapon-stats.ts';
import { stepWorld } from '../../js/modules/simulation/simulation.ts';
import { atCheckpoint, captureRun, restoreRun } from '../../js/modules/saves/run-snapshot.ts';
import { NO_INPUT, type World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const store = (): VersionedStorage => new VersionedStorage(new MemoryStore());

/** A device whose player finished the campaign, so a new run opens with the bonus perk. */
const campaignFinished = (): VersionedStorage => {
  const storage = store();
  updateMeta(storage, { level: 75, bosses: 5, endless: true });
  return storage;
};

/** A device whose hangar holds progress from before one-run Endless. */
function legacyDevice(): VersionedStorage {
  const s = store();
  s.write(STORAGE_KEYS.hangar, {
    ...defaultProfile(),
    counters: { ...defaultProfile().counters, blasterShots: 900 },
    badges: ['Sharpshooter'],
    magazineCapacity: 80,
    energyCapacity: 150,
    ship: { shieldMax: 40, shieldRegen: 2, hullMax: 60 },
  });
  return s;
}

const endlessSnapshot = (score = 1234) => {
  const world = newWorld({ mode: 'endless', seed: 5 });
  world.run.score = score;
  world.run.bestScore = score;
  return captureRun(world);
};

const hooks: SessionHooks = {
  attach: () => () => undefined,
  gameOver: () => undefined,
  victory: () => undefined,
  perkOffer: () => undefined,
};

const session = (storage: VersionedStorage): GameSession =>
  new GameSession(config(), new LeaderboardService(new OfflineLeaderboard(), storage), storage, hooks);

/** Play until the opening perk choice, take the first perk, and return the session's world. */
function pastOpeningPerk(s: GameSession): void {
  for (let i = 0; i < 10 && s.state !== 'choosing'; i++) s.step(NO_INPUT, 1 / 60);
  const offer = s.world?.run.perkOffer;
  if (offer === null || offer === undefined) throw new Error('expected a perk offer');
  s.choosePerk(offer[0] ?? 'salvager');
}

describe('stored Endless run', () => {
  it('has no run until an Endless run is kept, and keeps only runs started in Endless', () => {
    const s = store();
    expect(hasEndlessRun(s)).toBe(false);
    saveEndlessRun(s, captureRun(newWorld({ mode: 'campaign' })));
    expect(hasEndlessRun(s)).toBe(false);
    saveEndlessRun(s, endlessSnapshot());
    expect(loadEndlessRun(s)?.score).toBe(1234);
  });

  it('keeps one run only: a later level start replaces the stored one', () => {
    const s = store();
    saveEndlessRun(s, endlessSnapshot(100));
    saveEndlessRun(s, endlessSnapshot(200));
    expect(loadEndlessRun(s)?.score).toBe(200);
  });

  it('reads damaged stored data as no run', () => {
    const s = store();
    s.write(STORAGE_KEYS.endlessRun, { format: 1, snapshot: { level: 'x' } });
    expect(loadEndlessRun(s)).toBeNull();
  });

  it('confirming a new run drops the run and keeps badges, achievements, statistics and scores', () => {
    const s = legacyDevice();
    saveEndlessRun(s, endlessSnapshot());
    recordHighScore(s, { name: 'Ace', score: 5000, level: 80, mode: 'endless', assist: false, continues: 0, date: 1 });
    updateMeta(s, { level: 80, bosses: 5, endless: true });
    const before = { profile: loadProfile(s), scores: loadHighScores(s), meta: loadMeta(s) };
    resetEndlessRun(s);
    expect(hasEndlessRun(s)).toBe(false);
    expect({ profile: loadProfile(s), scores: loadHighScores(s), meta: loadMeta(s) }).toEqual(before);
  });
});

describe('what a run starts with', () => {
  it('keeps the upgrades for every run, also after a confirmed new one', () => {
    const s = legacyDevice();
    resetEndlessRun(s);
    expect(hangarForRun(s)).toMatchObject({ badges: ['Sharpshooter'], magazineCapacity: 80, ship: { shieldMax: 40, shieldRegen: 2, hullMax: 60 } });
    expect(hangarForRun(s).counters.blasterShots).toBe(900);
  });

  it('brings only badges to Santa Adventure, adds real mastery uses once, and never copies lent ship parts', () => {
    const s = legacyDevice();
    expect(hangarForLentShip(s)).toEqual({ ...EMPTY_HANGAR, badges: ['Sharpshooter'] });
    const world = newWorld({ mode: 'endless' });
    world.run.santa = { skill: 10 } as World['run']['santa'];
    world.run.arsenal.capacity = 1000;
    world.run.arsenal.alienLaser = true;
    const saved = { ...EMPTY_HANGAR.counters };
    recordUse(world, 'blasterShots', 200);
    keepRunProgress(s, world, saved);
    // Calling save again without new uses must not double-count.
    keepRunProgress(s, world, saved);
    recordUse(world, 'blasterShots', 50);
    keepRunProgress(s, world, saved);
    expect(loadProfile(s).counters.blasterShots).toBe(900 + 250);
    expect(loadProfile(s).magazineCapacity).toBe(80);
    expect(loadProfile(s).alienLaser).toBe(false);
    // Without a baseline map, only badges are saved (legacy fallback).
    world.run.mastery.badges.add('SantaTest');
    keepRunProgress(s, world);
    expect(loadProfile(s).badges).toContain('SantaTest');
    expect(loadProfile(s).counters.blasterShots).toBe(1150);
  });

  it('adds up what the campaign and Survival gain, and gives it to the ship of Survival', () => {
    const s = store();
    const campaign = newWorld({ mode: 'campaign', hangar: hangarForRun(s) });
    recordUse(campaign, 'blasterShots', 300);
    keepRunProgress(s, campaign);
    const survival = newWorld({ mode: 'endless', hangar: hangarForRun(s) });
    recordUse(survival, 'blasterShots', 200);
    for (const id of COMPONENT_IDS) raiseComponent(survival, id);
    survival.run.arsenal.alienLaser = true;
    keepRunProgress(s, survival);
    expect(hangarForRun(s).counters.blasterShots).toBe(500);

    const next = newWorld({ mode: 'endless', hangar: hangarForRun(s) });
    expect(next.run.components).toEqual(survival.run.components);
    expect(next.run.arsenal).toMatchObject({ alienLaser: true, capacity: survival.run.arsenal.capacity, energyCapacity: survival.run.arsenal.energyCapacity });
    expect(next.player.health?.hullMax).toBe(survival.player.health?.hullMax);
    expect(blasterStats(next).range).toBeGreaterThan(blasterStats(newWorld({ mode: 'endless' })).range);
    // The campaign counts the uses but flies the ship everybody has.
    const again = newWorld({ mode: 'campaign', hangar: hangarForRun(s) });
    // It carries the level of the magazine only to count on from it.
    expect(again.run.components).toEqual({ ...noComponents(), ammoMagazine: survival.run.components.ammoMagazine });
    expect(again.run.arsenal.capacity).toBe(0);
    expect(again.run.arsenal.alienLaser).toBe(false);
    expect(blasterStats(again).range).toBe(blasterStats(newWorld({ mode: 'campaign' })).range);
  });

  it('keeps the Elite Ace badge once every upgrade is at its maximum', () => {
    const s = store();
    const world = newWorld({ mode: 'endless' });
    for (const id of COMPONENT_IDS) world.run.components[id] = world.config.endless.components[id].steps;
    for (const counter of MASTERY_COUNTERS) world.run.mastery.counters[counter] = 50_000;
    world.run.mastery.counters.thrustSeconds = 0;
    keepRunProgress(s, world);
    expect(loadProfile(s).badges).not.toContain(ELITE_BADGE);
    world.run.mastery.counters.thrustSeconds = 50_000;
    world.run.components.energyCell -= 1;
    expect(fullyUpgraded(world)).toBe(false);
    world.run.components.energyCell += 1;
    keepRunProgress(s, world);
    keepRunProgress(s, world);
    expect(loadProfile(s).badges.filter((b) => b === ELITE_BADGE)).toHaveLength(1);
  });

  it('moves the upgrades of a run stored by an older version into the hangar, once and for good', () => {
    const s = legacyDevice();
    const world = newWorld({ mode: 'endless' });
    recordUse(world, 'ionPulses', 7.6);
    for (let i = 0; i < 4; i++) raiseComponent(world, 'armourPlating');
    saveEndlessRun(s, captureRun(world));
    adoptRunUpgrades(s, config());
    adoptRunUpgrades(s, config());
    resetEndlessRun(s);
    const hangar = hangarForRun(s);
    expect(hangar.counters).toMatchObject({ blasterShots: 900, ionPulses: 7 });
    expect(hangar.components.armourPlating).toBe(4);
  });

  it('fits a save from before the upgrades with the ship of today', () => {
    const s = store();
    const world = newWorld({ mode: 'endless' });
    const old = captureRun(world);
    raiseComponent(world, 'structuralIntegrity');
    recordUse(world, 'blasterShots', 40);
    keepRunProgress(s, world);
    const restored = restoreRun(config(), old, { seed: 3, options: { disableInversion: false }, hangar: hangarForRun(s) });
    expect(restored.run.components.structuralIntegrity).toBe(1);
    expect(restored.run.mastery.counters.blasterShots).toBe(40);
    expect(restored.player.health?.hullMax).toBe(world.player.health?.hullMax);
  });

  it('stays inside the limits of the account with everything at its maximum', () => {
    const s = store();
    const world = newWorld({ mode: 'endless' });
    for (const counter of MASTERY_COUNTERS) recordUse(world, counter, 1_000_000);
    for (const id of COMPONENT_IDS) while (raiseComponent(world, id));
    for (let i = 0; i < 5; i++) stepWorld(world, NO_INPUT, 1 / 60);
    if (world.player.health !== null) fitShieldMastery(world, world.player.health);
    keepRunProgress(s, world);
    expect(() => localProgress(s)).not.toThrow();
  });
});

describe('going back to the latest checkpoint', () => {
  const FULL_SHIP = {
    ...EMPTY_HANGAR,
    alienLaser: true,
    magazineCapacity: 1000,
    energyCapacity: 5000,
    ship: { shieldMax: 500, shieldRegen: 20, hullMax: 1000 },
    components: Object.fromEntries(COMPONENT_IDS.map((id) => [id, config().endless.components[id].steps])) as World['run']['components'],
  };
  const options = { disableInversion: false };

  /** A run on level 94 that lost most of its ship after the checkpoint at level 91. */
  function pastCheckpoint(): World {
    const w = newWorld({ mode: 'endless', startLevel: 94 });
    w.run.checkpoint = { level: 91, score: 5000 };
    Object.assign(w.run, { score: 7000, bestScore: 7000, perks: { magnet: 1 } });
    Object.assign(w.run.arsenal, { bullets: 0, energy: 0 });
    if (w.player.health !== null) Object.assign(w.player.health, { hull: 1, shield: 0 });
    return w;
  }

  it('starts that level again with its score, a full ship and the perks', () => {
    const w = restoreRun(config(), atCheckpoint(config(), captureRun(pastCheckpoint())), { seed: 1, options, hangar: EMPTY_HANGAR });
    expect(w.run).toMatchObject({ level: 91, maxLevel: 94, score: 5000, bestScore: 7000, continues: 1, perks: { magnet: 1 } });
    expect(w.player.health).toMatchObject({ hull: 100, shield: 50 });
    expect(w.run.arsenal).toMatchObject({ bullets: 50, capacity: 50, energy: 50, energyCapacity: 50 });
  });

  it('keeps every upgrade made since, also a full ship of today', () => {
    const w = restoreRun(config(), atCheckpoint(config(), captureRun(pastCheckpoint())), { seed: 1, options, hangar: FULL_SHIP });
    expect(w.run.components).toEqual(FULL_SHIP.components);
    expect(w.player.health).toMatchObject({ hull: 1000, hullMax: 1000, shield: 500, shieldMax: 500, shieldRegen: 20 });
    expect(w.run.arsenal).toMatchObject({ bullets: 1000, capacity: 1000, energy: 5000, energyCapacity: 5000, alienLaser: true });
  });

  it('loads an old save without setting back the shield, the hull or a capacity', () => {
    const old = captureRun(newWorld({ mode: 'endless' }));
    const w = restoreRun(config(), old, { seed: 1, options, hangar: FULL_SHIP });
    expect(w.player.health).toMatchObject({ hullMax: 1000, shieldMax: 500, shieldRegen: 20 });
    expect(w.run.arsenal).toMatchObject({ capacity: 1000, energyCapacity: 5000, alienLaser: true });
  });
});

describe('session and the Endless run', () => {
  it('keeps an offline Endless run at its level start and resumes it as a continue', async () => {
    const s = campaignFinished();
    const first = session(s);
    await first.start({ mode: 'endless', assist: false, name: 'Tester', options: { disableInversion: false } });
    pastOpeningPerk(first);
    const stored = loadEndlessRun(s);
    expect(stored?.level).toBe(config().progression.endless.startLevel);
    expect(Object.keys(stored?.perks ?? {})).toHaveLength(1);
    first.quitToTitle();
    if (stored === null) throw new Error('expected a stored run');
    const again = session(s);
    await again.start({ mode: 'endless', assist: false, name: 'Tester', options: { disableInversion: false }, resume: { ...stored, score: 4321 } });
    expect(again.world?.run.score).toBe(4321);
    expect(again.world?.run.perks).toEqual(stored.perks);
    expect(again.world?.run.continues).toBe(stored.continues + 1);
  });

  it('keeps the upgrades of an unfinished level when the run is left, lost or paused', async () => {
    for (const end of ['left', 'lost', 'paused'] as const) {
      const s = campaignFinished();
      const run = session(s);
      await run.start({ mode: 'endless', assist: false, name: 'Tester', options: { disableInversion: false } });
      pastOpeningPerk(run);
      const { world } = run;
      const start = loadEndlessRun(s);
      if (world === null || start === null) throw new Error('expected a stored run');
      recordUse(world, 'blasterShots', 25);
      for (const id of COMPONENT_IDS) raiseComponent(world, id);
      if (end === 'left') run.quitToTitle();
      else if (end === 'paused') run.pause();
      else {
        world.events.enqueue('game:over', { score: 0, level: world.run.level, canContinue: false });
        run.step(NO_INPUT, 1 / 60);
      }
      expect(hangarForRun(s).counters.blasterShots, end).toBe(25);
      expect(Object.values(hangarForRun(s).components), end).toEqual(COMPONENT_IDS.map(() => 1));
      // The level itself starts over.
      expect(loadEndlessRun(s), end).toEqual(start);
    }
  });

  it('tells the account after a cleared level and a lost run, never after practice', async () => {
    for (const invincible of [false, true]) {
      const kept = vi.fn();
      const s = campaignFinished();
      const run = new GameSession(config(), new LeaderboardService(new OfflineLeaderboard(), s), s, { ...hooks, progressKept: kept });
      await run.start({ mode: 'endless', assist: false, name: 'Tester', options: { disableInversion: false, invincible } });
      pastOpeningPerk(run);
      const { world } = run;
      if (world === null) throw new Error('expected a world');
      recordUse(world, 'blasterShots', 25);
      world.events.enqueue('game:over', { score: 0, level: world.run.level, canContinue: false });
      run.step(NO_INPUT, 1 / 60);
      expect(kept).toHaveBeenCalledTimes(invincible ? 0 : 1);
      expect(hangarForRun(s).counters.blasterShots).toBe(invincible ? 0 : 25);
    }
  });

  it('tells the account after a boss level too, once its last boss falls', async () => {
    const kept = vi.fn();
    const s = campaignFinished();
    const run = new GameSession(config(), new LeaderboardService(new OfflineLeaderboard(), s), s, { ...hooks, progressKept: kept });
    await run.start({ mode: 'endless', assist: false, name: 'Tester', options: { disableInversion: false } });
    pastOpeningPerk(run);
    const { world } = run;
    if (world === null) throw new Error('expected a world');
    for (const last of [false, true]) {
      world.events.enqueue('boss:defeated', { boss: 'theMachine', skill: 'laserGrid', reward: null, score: 0, pos: { x: 0, y: 0 }, size: 1, last });
      run.step(NO_INPUT, 1 / 60);
      expect(kept).toHaveBeenCalledTimes(last ? 1 : 0);
    }
  });

  it('never stores a campaign run or a practice run as the Endless run', async () => {
    const s = campaignFinished();
    const campaign = session(s);
    await campaign.start({ mode: 'campaign', assist: false, name: 'Tester', options: { disableInversion: false } });
    campaign.step(NO_INPUT, 1 / 60);
    expect(hasEndlessRun(s)).toBe(false);
    const practice = session(s);
    await practice.start({ mode: 'endless', assist: false, name: 'Tester', options: { disableInversion: false, invincible: true } });
    pastOpeningPerk(practice);
    expect(hasEndlessRun(s)).toBe(false);
  });
});
