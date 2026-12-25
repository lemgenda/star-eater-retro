/**
 * One Endless run per player (spec 20.2): the stored run, what a run
 * starts with, what it keeps, and how the session resumes it.
 */
import { describe, expect, it } from 'vitest';
import { GameSession, type SessionHooks } from '../../js/modules/app/game-session.ts';
import type { EndlessRules } from '../../js/modules/config/endless-schema.ts';
import {
  hangarForRun,
  hangarLevels,
  hangarView,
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
import { noComponents } from '../../js/modules/endless/components.ts';
import { defaultProfile, loadProfile } from '../../js/modules/profile/hangar-profile.ts';
import { MASTERY_COUNTERS } from '../../shared/progress-contract.ts';
import { COMPONENT_IDS } from '../../js/modules/config/endless-schema.ts';
import { captureRun } from '../../js/modules/saves/run-snapshot.ts';
import { NO_INPUT } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const store = (): VersionedStorage => new VersionedStorage(new MemoryStore());

/** A device whose player finished the campaign, so a new run opens with the bonus perk. */
const campaignFinished = (): VersionedStorage => {
  const storage = store();
  updateMeta(storage, { level: 75, bosses: 5, endless: true });
  return storage;
};
const rules = (resetMastery: boolean): EndlessRules => ({ ...config().endless, run: { resetMastery } });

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
  it('carries older hangar progress into the first Endless run on a device', () => {
    const s = legacyDevice();
    const first = hangarForRun(s, rules(true), 'newEndless');
    expect(first.counters.blasterShots).toBe(900);
    expect(first.magazineCapacity).toBe(80);
    expect(first.ship).toEqual({ shieldMax: 40, shieldRegen: 2, hullMax: 60 });
  });

  it('starts every later new run, the campaign and a resume from nothing but badges', () => {
    const s = legacyDevice();
    resetEndlessRun(s);
    const empty = { ...EMPTY_HANGAR, badges: ['Sharpshooter'] };
    expect(hangarForRun(s, rules(true), 'newEndless')).toEqual(empty);
    expect(hangarForRun(legacyDevice(), rules(true), 'campaign')).toEqual(empty);
    expect(hangarForRun(legacyDevice(), rules(true), 'resume')).toEqual(empty);
  });

  it('keeps the hangar for every run when the data switch is off (D-03 reverted)', () => {
    const s = legacyDevice();
    resetEndlessRun(s);
    expect(hangarForRun(s, rules(false), 'newEndless').counters.blasterShots).toBe(900);
    expect(hangarForRun(s, rules(false), 'campaign').magazineCapacity).toBe(80);
  });

  it('keeps only badges from a run while mastery belongs to the run', () => {
    const s = legacyDevice();
    const world = newWorld({ mode: 'endless' });
    recordUse(world, 'blasterShots', 50_000);
    keepRunProgress(s, world);
    const profile = loadProfile(s);
    expect(profile.counters.blasterShots).toBe(900);
    expect(profile.badges.length).toBeGreaterThan(1);
  });

  it('keeps the Elite Ace badge once every upgrade of a run is at its maximum', () => {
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
    resetEndlessRun(s);
    expect(loadProfile(s).badges).toContain(ELITE_BADGE);
  });

  it('shows the Endless run in the Hangar, or nothing but badges without one', () => {
    const s = legacyDevice();
    expect(hangarView(s, rules(true))).toEqual({ ...EMPTY_HANGAR, badges: ['Sharpshooter'] });
    const snap = endlessSnapshot();
    saveEndlessRun(s, { ...snap, mastery: { counters: { ...snap.mastery.counters, ionPulses: 7.6 }, badges: ['Ion'] } });
    const view = hangarView(s, rules(true));
    expect(view.counters.ionPulses).toBe(7);
    expect(view.badges).toEqual(['Sharpshooter', 'Ion']);
    expect(hangarView(s, rules(false)).counters.blasterShots).toBe(900);
  });

  it('shows the component levels of the run in the Hangar, also of a save from before components', () => {
    const s = store();
    expect(hangarLevels(s, config())).toEqual(noComponents());
    const old = endlessSnapshot();
    delete old.components;
    saveEndlessRun(s, { ...old, components: { ...noComponents(), armourPlating: 4 } });
    expect(hangarLevels(s, config()).armourPlating).toBe(4);
    saveEndlessRun(s, { ...old, arsenal: { ...old.arsenal, capacity: config().endless.components.ammoMagazine.max } });
    expect(hangarLevels(s, config()).ammoMagazine).toBe(config().endless.components.ammoMagazine.steps);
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
