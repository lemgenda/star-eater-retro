import { describe, expect, it } from 'vitest';
import { masteryFraction, masteryValue } from '../../js/modules/mastery/mastery-curve.ts';
import { masteryTracks } from '../../js/modules/mastery/mastery-tracks.ts';
import { noComponents } from '../../js/modules/endless/components.ts';
import { EMPTY_HANGAR, recordUse } from '../../js/modules/mastery/mastery-tracker.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { defaultProfile, loadProfile, recordRun, toSnapshot } from '../../js/modules/profile/hangar-profile.ts';
import { enterEndless } from '../../js/modules/progression/level-flow.ts';
import { startRun } from '../../js/modules/simulation/simulation.ts';
import { blasterStats } from '../../js/modules/weapons/weapon-stats.ts';
import type { GameMode, HangarSnapshot } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const hangarWith = (shots: number, magazine = 0, badges: string[] = []): HangarSnapshot => ({
  ...EMPTY_HANGAR,
  counters: { ...EMPTY_HANGAR.counters, blasterShots: shots },
  badges,
  magazineCapacity: magazine,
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

  it('lists every track by counter, in each weapon goal order (spec 20.5) and the ship components', () => {
    expect(masteryTracks(config()).map((r) => `${r.counter}:${r.id}`)).toEqual([
      'blasterShots:starBlaster.fireInterval',
      'blasterShots:starBlaster.range',
      'blasterShots:starBlaster.bulletSpeed',
      'blasterShots:starBlaster.damage',
      'beamEnergy:noseBeam.width',
      'beamEnergy:noseBeam.range',
      'beamEnergy:noseBeam.reachSpeed',
      'beamEnergy:noseBeam.energyUse',
      'beamEnergy:noseBeam.cooldown',
      'beamEnergy:noseBeam.damagePerSecond',
      'beamEnergy:noseBeam.overheatChance',
      'beamEnergy:noseBeam.duration',
      'ionPulses:ionPulse.radius',
      'ionPulses:ionPulse.expandTime',
      'ionPulses:ionPulse.damage',
      'ionPulses:ionPulse.push',
      'ionPulses:ionPulse.cooldown',
      'starPowerSeconds:starPower.damagePerSecond',
      'starPowerSeconds:starPower.auraRadius',
      'shieldSeconds:shieldCapacitor.capacity',
      'shieldRegenerated:shieldRegulator.regen',
      'thrustSeconds:rearJets.speed',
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

  it('restores the stored magazine in Endless, never in the campaign', () => {
    expect(runWith('endless', hangarWith(0, 300)).run.arsenal).toMatchObject({ capacity: 300, bullets: 300 });
    expect(runWith('campaign', hangarWith(0, 300)).run.arsenal.capacity).toBe(0);
    const w = startRun(config(), { seed: 3, mode: 'campaign', assist: false, startLevel: 75, hangar: hangarWith(0, 140) });
    enterEndless(w);
    expect(w.run.arsenal).toMatchObject({ capacity: 140, bullets: 140, blaster: true });
  });
});

describe('hangar profile (design Section 7)', () => {
  const storage = () => new VersionedStorage(new MemoryStore());

  it('starts empty and merges runs without ever going down', () => {
    const store = storage();
    expect(loadProfile(store)).toEqual(defaultProfile());
    const w = runWith('endless', hangarWith(0));
    recordUse(w, 'blasterShots', 10_000);
    w.run.arsenal.capacity = 60;
    recordRun(store, w);
    const later = runWith('endless', hangarWith(0));
    recordUse(later, 'blasterShots', 5);
    recordRun(store, later);
    expect(loadProfile(store)).toMatchObject({ version: 3, counters: { blasterShots: 10_000 }, badges: ['FullBurst'], magazineCapacity: 60 });
  });

  it('keeps Hull Plates and Shield Upgrades for the next Endless run (design Section 7)', () => {
    const store = storage();
    const w = runWith('endless', hangarWith(0));
    const pool = w.player.health;
    if (pool === null) throw new Error('no health pool');
    pool.hullMax = 150;
    pool.shieldMax = 120;
    pool.shieldRegen = 6;
    recordRun(store, w);
    recordRun(store, runWith('endless', hangarWith(0)));
    expect(loadProfile(store).ship).toEqual({ shieldMax: 120, shieldRegen: 6, hullMax: 150 });
    const next = runWith('endless', toSnapshot(loadProfile(store)));
    expect(next.player.health).toMatchObject({ shield: 120, hull: 150, hullMax: 150 });
  });

  it('stores fractional beam energy as whole uses, so the profile still loads', () => {
    const store = storage();
    const w = runWith('endless', hangarWith(0));
    recordUse(w, 'beamEnergy', 9.28);
    recordRun(store, w);
    expect(loadProfile(store).counters.beamEnergy).toBe(9);
  });

  it('keeps the largest energy cell and starts the next Endless run with it, full', () => {
    const store = storage();
    const w = runWith('endless', hangarWith(0));
    w.run.arsenal.energyCapacity = 300;
    recordRun(store, w);
    expect(loadProfile(store).energyCapacity).toBe(300);
    const next = runWith('endless', toSnapshot(loadProfile(store)));
    expect(next.run.arsenal).toMatchObject({ energy: 300, energyCapacity: 300 });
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
      counters: { blasterShots: 0, beamEnergy: 0, ionPulses: 0, starPowerSeconds: 0, shieldSeconds: 0, shieldRegenerated: 0, thrustSeconds: 0 },
      badges: ['FullBurst'],
      magazineCapacity: 20,
      energyCapacity: 0,
      ship: { shieldMax: 0, shieldRegen: 0, hullMax: 0 },
      components: noComponents(),
      alienLaser: false,
    });
  });
});
