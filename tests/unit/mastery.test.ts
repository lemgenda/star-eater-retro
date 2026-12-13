import { describe, expect, it } from 'vitest';
import { masteryFraction, masteryValue } from '../../js/modules/mastery/mastery-curve.ts';
import { masteryTracks } from '../../js/modules/mastery/mastery-tracks.ts';
import { recordUse } from '../../js/modules/mastery/mastery-tracker.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { defaultProfile, loadProfile, recordRun, toSnapshot } from '../../js/modules/profile/hangar-profile.ts';
import { enterEndless } from '../../js/modules/progression/level-flow.ts';
import { startRun } from '../../js/modules/simulation/simulation.ts';
import { blasterStats } from '../../js/modules/weapons/weapon-stats.ts';
import type { GameMode, HangarSnapshot } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const hangarWith = (shots: number, magazine = 0, badges: string[] = []): HangarSnapshot => ({
  counters: { blasterShots: shots, beamEnergy: 0, ionPulses: 0, starPowerSeconds: 0, shieldSeconds: 0, shieldRegained: 0, thrustSeconds: 0 },
  badges,
  magazineCapacity: magazine,
  energyCapacity: 0,
  ship: { shieldMax: 0, shieldRegen: 0, hullMax: 0 },
});

const runWith = (mode: GameMode, hangar: HangarSnapshot) =>
  startRun(config(), { seed: 3, mode, assist: false, hangar, ...(mode === 'campaign' ? { startLevel: 62 } : {}) });

describe('mastery curve (design Section 6)', () => {
  const range = config().arsenal.starBlaster.stats.range;
  const exponent = config().arsenal.masteryExponent;

  it('front-loads growth: 10 percent of the uses gives about 25 percent of the gain', () => {
    expect(masteryFraction(range, range.milestone / 10, exponent)).toBeCloseTo(0.1 ** 0.6, 10);
    expect(masteryFraction(range, range.milestone / 10, exponent)).toBeGreaterThan(0.25);
  });

  it('runs from start to best and stops at the milestone', () => {
    expect(masteryValue(range, 0, exponent)).toBe(range.start);
    expect(masteryValue(range, range.milestone, exponent)).toBe(range.best);
    expect(masteryValue(range, range.milestone * 3, exponent)).toBe(range.best);
  });

  it('also falls toward a lower best, as for the time between shots', () => {
    const interval = config().arsenal.starBlaster.stats.fireInterval;
    const mid = masteryValue(interval, interval.milestone / 2, exponent);
    expect(mid).toBeLessThan(interval.start);
    expect(mid).toBeGreaterThan(interval.best);
  });

  it('lists every track by counter: weapons, Star Power and the ship components', () => {
    expect(masteryTracks(config()).map((r) => `${r.counter}:${r.id}`)).toEqual([
      'blasterShots:starBlaster.range',
      'blasterShots:starBlaster.fireInterval',
      'blasterShots:starBlaster.bulletSpeed',
      'blasterShots:starBlaster.damage',
      'beamEnergy:noseBeam.range',
      'beamEnergy:noseBeam.width',
      'beamEnergy:noseBeam.energyUse',
      'beamEnergy:noseBeam.overheatChance',
      'beamEnergy:noseBeam.duration',
      'beamEnergy:noseBeam.cooldown',
      'beamEnergy:noseBeam.damagePerSecond',
      'beamEnergy:noseBeam.reachSpeed',
      'ionPulses:ionPulse.radius',
      'ionPulses:ionPulse.expansionSpeed',
      'ionPulses:ionPulse.damage',
      'ionPulses:ionPulse.push',
      'ionPulses:ionPulse.cooldown',
      'starPowerSeconds:starPower.damagePerSecond',
      'starPowerSeconds:starPower.auraRadius',
      'shieldSeconds:capacitor.shieldCapacity',
      'shieldRegained:regulator.shieldRegen',
      'thrustSeconds:rearJets.speedFactor',
    ]);
  });
});

describe('mastery in a run', () => {
  it('awards each badge once as its milestone is crossed', () => {
    const w = newWorld({ startLevel: 62 });
    const badges: string[] = [];
    w.events.on('mastery:badge', (e) => badges.push(e.badge));
    recordUse(w, 'blasterShots', 9_999);
    w.events.flush();
    expect(badges).toEqual([]);
    recordUse(w, 'blasterShots', 1);
    recordUse(w, 'blasterShots', 5_000);
    recordUse(w, 'blasterShots', 1);
    w.events.flush();
    expect(badges).toEqual(['FullBurst', 'UltraLongRange']);
    expect([...w.run.mastery.badges]).toEqual(['FullBurst', 'UltraLongRange']);
  });

  it('keeps campaign stats at their start values whatever the mastery', () => {
    const w = runWith('campaign', hangarWith(25_000));
    expect(blasterStats(w)).toEqual({ range: 200, fireInterval: 1, bulletSpeed: 400, damage: 10 });
  });

  it('grows Endless stats with the hangar counter', () => {
    const fresh = runWith('endless', hangarWith(0));
    expect(blasterStats(fresh).range).toBe(200);
    const master = runWith('endless', hangarWith(25_000));
    const best = blasterStats(master);
    expect(best).toMatchObject({ range: 1470, bulletSpeed: 1600, damage: 40 });
    expect(best.fireInterval).toBeCloseTo(0.1, 10);
  });

  it('restores the stored magazine in Endless, rounded up to a whole Ammunition Magazine level, never in the campaign', () => {
    expect(runWith('endless', hangarWith(0, 300)).run.arsenal).toMatchObject({ capacity: 335, bullets: 335 });
    expect(runWith('campaign', hangarWith(0, 300)).run.arsenal.capacity).toBe(0);
    const w = startRun(config(), { seed: 3, mode: 'campaign', assist: false, startLevel: 75, hangar: hangarWith(0, 140) });
    enterEndless(w);
    expect(w.run.arsenal).toMatchObject({ capacity: 145, bullets: 145, blaster: true });
  });
});

describe('hangar profile (design Section 7)', () => {
  const storage = () => new VersionedStorage(new MemoryStore());

  it('starts empty and merges campaign runs without ever going down', () => {
    const store = storage();
    expect(loadProfile(store)).toEqual(defaultProfile());
    const w = runWith('campaign', hangarWith(0));
    recordUse(w, 'blasterShots', 10_000);
    w.run.arsenal.capacity = 60;
    recordRun(store, w);
    const later = runWith('campaign', hangarWith(0));
    recordUse(later, 'blasterShots', 5);
    recordRun(store, later);
    expect(loadProfile(store)).toMatchObject({ version: 3, counters: { blasterShots: 10_000 }, badges: ['FullBurst'], magazineCapacity: 60 });
  });

  it('keeps an Endless run\'s upgrades, capacities and mastery to the run: only its badges reach the hangar (spec 20.2)', () => {
    const store = storage();
    const w = runWith('endless', hangarWith(0));
    const pool = w.player.health;
    if (pool === null) throw new Error('no health pool');
    pool.hullMax = 150;
    pool.shieldMax = 120;
    w.run.arsenal.capacity = 60;
    w.run.arsenal.energyCapacity = 300;
    recordUse(w, 'blasterShots', 10_000);
    recordRun(store, w);
    expect(loadProfile(store)).toMatchObject({
      counters: { blasterShots: 0 },
      badges: ['FullBurst'],
      magazineCapacity: 0,
      energyCapacity: 0,
      ship: { shieldMax: 0, shieldRegen: 0, hullMax: 0 },
    });
  });

  it('stores fractional beam energy as whole uses, so the profile still loads', () => {
    const store = storage();
    const w = runWith('campaign', hangarWith(0));
    recordUse(w, 'beamEnergy', 9.28);
    recordRun(store, w);
    expect(loadProfile(store).counters.beamEnergy).toBe(9);
  });

  it('starts an Endless run from a hangar\'s upgrades and energy cell, full, rounded up to component levels (the legacy move)', () => {
    const hangar = { ...hangarWith(0), energyCapacity: 300, ship: { shieldMax: 120, shieldRegen: 0, hullMax: 150 } };
    const next = runWith('endless', hangar);
    expect(next.run.components).toMatchObject({ energyCell: 6, structuralIntegrity: 1 });
    expect(next.run.arsenal).toMatchObject({ energy: 347, energyCapacity: 347 });
    // The shield is the run's Capacitor now: older Shield Upgrades do not carry over.
    const capacitor = config().arsenal.capacitor.stats.shieldCapacity.start;
    expect(next.player.health).toMatchObject({ shield: capacitor, shieldMax: capacitor, hull: 190, hullMax: 190 });
  });

  it('carries counters into the next run through the snapshot', () => {
    const store = storage();
    const w = runWith('campaign', hangarWith(0));
    recordUse(w, 'blasterShots', 42);
    recordRun(store, w);
    const next = runWith('campaign', toSnapshot(loadProfile(store)));
    expect(next.run.mastery.counters.blasterShots).toBe(42);
  });

  it('falls back to an empty profile when the stored one is invalid or newer', () => {
    const store = storage();
    store.write(STORAGE_KEYS.hangar, { version: 3, counters: { blasterShots: -5 }, badges: [], magazineCapacity: 0, energyCapacity: 0, ship: { shieldMax: 0, shieldRegen: 0, hullMax: 0 } });
    expect(loadProfile(store)).toEqual(defaultProfile());
    store.write(STORAGE_KEYS.hangar, { version: 9, counters: {}, badges: [], magazineCapacity: 0 });
    expect(loadProfile(store)).toEqual(defaultProfile());
  });

  it('migrates a version 1 save: missing counters load as 0, no ship upgrades, no energy cell', () => {
    const store = storage();
    store.write(STORAGE_KEYS.hangar, { version: 1, counters: {}, badges: ['FullBurst'], magazineCapacity: 20 });
    expect(loadProfile(store)).toEqual({
      version: 3,
      counters: { blasterShots: 0, beamEnergy: 0, ionPulses: 0, starPowerSeconds: 0, shieldSeconds: 0, shieldRegained: 0, thrustSeconds: 0 },
      badges: ['FullBurst'],
      magazineCapacity: 20,
      energyCapacity: 0,
      ship: { shieldMax: 0, shieldRegen: 0, hullMax: 0 },
    });
  });
});
