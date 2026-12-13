/**
 * Stage 6 of the modular ship prompt pack (spec 20.3, 20.4 and 20.6): ten
 * ranks per track, the agreed weapon tracks, the mastery-driven ship
 * components, the Ion Pulse milestones and the Alien Laser unlock.
 */
import { describe, expect, it } from 'vitest';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { createEnemy } from '../../js/modules/enemies/enemy-factory.ts';
import { survivalSystem } from '../../js/modules/endless/survival.ts';
import { jetFactor, shieldSize } from '../../js/modules/endless/ship-mastery.ts';
import { masteryRank, masteryValue, usesForRank } from '../../js/modules/mastery/mastery-curve.ts';
import { EMPTY_HANGAR, recordUse } from '../../js/modules/mastery/mastery-tracker.ts';
import { milestonesFor } from '../../js/modules/mastery/mastery-tracks.ts';
import { playerSystem } from '../../js/modules/player/player-system.ts';
import { ionPulseStats } from '../../js/modules/powerups/power-stats.ts';
import { powerupSystem } from '../../js/modules/powerups/powerup-system.ts';
import { campaignEnd } from '../../js/modules/progression/level-planner.ts';
import { hasNoseBeam } from '../../js/modules/weapons/nose-beam.ts';
import { NO_INPUT, type EnemyState, type World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const cfg = config();
const arsenal = cfg.arsenal;
const ion = arsenal.ionPulse;
const ENDLESS_START = campaignEnd(cfg) + 1;

function endlessWorld(): World {
  const w = newWorld({ mode: 'endless', startLevel: ENDLESS_START });
  w.flow.phase = 'active';
  w.enemies = [];
  return w;
}

function campaignWorld(): World {
  const w = newWorld({ startLevel: 70 });
  w.flow.phase = 'active';
  w.enemies = [];
  return w;
}

function enemyAt(w: World, dx: number): EnemyState {
  const def = w.config.enemiesByIndex[0];
  if (def === undefined) throw new Error('no enemies');
  const enemy = createEnemy(w, def, { x: w.player.pos.x + dx, y: w.player.pos.y }, w.run.plan.scaling, false);
  enemy.spawning = 0;
  enemy.hp = 10_000;
  w.enemies.push(enemy);
  return enemy;
}

/** Press the Ion Pulse once and run the power-ups for `seconds` in small steps. */
function pulse(w: World, seconds: number): void {
  w.powers.ionPulse.status = 'ready';
  w.input = { ...NO_INPUT, ionPressed: true };
  powerupSystem.update(w, 1 / 60);
  w.input = NO_INPUT;
  for (let t = 0; t < seconds; t += 1 / 60) powerupSystem.update(w, 1 / 60);
}

describe('ranks (spec 20.6)', () => {
  const track = arsenal.starBlaster.stats.fireInterval;

  it('gives one rank per tenth of the goal, capped at 10', () => {
    expect(masteryRank(track, 0)).toBe(0);
    expect(masteryRank(track, usesForRank(track, 1) - 1)).toBe(0);
    expect(masteryRank(track, usesForRank(track, 1))).toBe(1);
    expect(masteryRank(track, usesForRank(track, 7) + 1)).toBe(7);
    expect(masteryRank(track, track.milestone)).toBe(10);
    expect(masteryRank(track, track.milestone * 5)).toBe(10);
  });

  it('keeps the value continuous between ranks', () => {
    const a = masteryValue(track, usesForRank(track, 3), arsenal.masteryExponent);
    const b = masteryValue(track, usesForRank(track, 3) + 1, arsenal.masteryExponent);
    expect(b).toBeLessThan(a);
    expect(a - b).toBeLessThan(0.001);
  });

  it('orders the StarBlaster goals rate, range, speed, damage (D-08)', () => {
    const s = arsenal.starBlaster.stats;
    expect([s.fireInterval, s.range, s.bulletSpeed, s.damage].map((t) => t.milestone)).toEqual([10_000, 15_000, 20_000, 25_000]);
  });

  it('ties the Dual Laser to rank 8 of the beam damage track and keeps its badge id', () => {
    const [dual] = milestonesFor(cfg, 'beamEnergy');
    expect(dual).toEqual({ id: 'noseBeam.DualLaser', badge: 'DualLaser', milestone: arsenal.noseBeam.stats.damagePerSecond.milestone * 0.8 });
  });

  it('progresses every track of a weapon at once from one counter', () => {
    const w = endlessWorld();
    recordUse(w, 'ionPulses', ion.stats.radius.milestone);
    expect(masteryRank(ion.stats.radius, w.run.mastery.counters.ionPulses)).toBe(10);
    expect(masteryRank(ion.stats.cooldown, w.run.mastery.counters.ionPulses)).toBe(2);
  });
});

describe('mastery-driven ship components (spec 20.3 and 20.4)', () => {
  it('starts the shield at the Capacitor and Regulator starts, and grows them with their counters', () => {
    expect(shieldSize(cfg, EMPTY_HANGAR.counters)).toEqual({ max: 50, regen: 1 });
    const full = { ...EMPTY_HANGAR.counters, shieldSeconds: 3600, shieldRegained: 25_000 };
    expect(shieldSize(cfg, full)).toEqual({ max: 500, regen: 10 });
  });

  it('counts seconds with the Shield power-up active, and HP regained while it is off', () => {
    const w = endlessWorld();
    const pool = w.player.health;
    if (pool === null) throw new Error('no pool');
    w.powers.shield.status = 'active';
    survivalSystem.update(w, 0.5);
    expect(w.run.mastery.counters.shieldSeconds).toBeCloseTo(0.5);
    expect(w.run.mastery.counters.shieldRegained).toBe(0);
    pool.shield = 0;
    w.powers.shield.status = 'cooldown';
    survivalSystem.update(w, 2);
    expect(w.run.mastery.counters.shieldSeconds).toBeCloseTo(0.5);
    expect(w.run.mastery.counters.shieldRegained).toBeCloseTo(pool.shield);
    expect(pool.shield).toBeGreaterThan(0);
  });

  it('regains nothing and counts nothing with a full shield', () => {
    const w = endlessWorld();
    w.powers.shield.status = 'cooldown';
    survivalSystem.update(w, 3);
    expect(w.run.mastery.counters.shieldRegained).toBe(0);
  });

  it('grows the shield pool as the Capacitor grows', () => {
    const w = endlessWorld();
    recordUse(w, 'shieldSeconds', 3600);
    survivalSystem.update(w, 0);
    expect(w.player.health).toMatchObject({ shieldMax: 500, shieldRegen: 1 });
  });

  it('counts seconds of thrust in Endless play only, and the Rear Jets reach 3x speed (D-11)', () => {
    const w = endlessWorld();
    w.input = { ...NO_INPUT, moveX: 1 };
    w.player.facing = 0;
    playerSystem.update(w, 0.5);
    expect(w.run.mastery.counters.thrustSeconds).toBeCloseTo(0.5);
    expect(jetFactor(w)).toBeGreaterThan(1);
    recordUse(w, 'thrustSeconds', 7200);
    expect(jetFactor(w)).toBe(3);
    const c = campaignWorld();
    c.input = { ...NO_INPUT, moveX: 1 };
    playerSystem.update(c, 0.5);
    expect(c.run.mastery.counters.thrustSeconds).toBe(0);
    recordUse(c, 'thrustSeconds', 7200);
    expect(jetFactor(c)).toBe(1);
  });

  it('raises top speed by the Rear Jets factor', () => {
    const w = endlessWorld();
    recordUse(w, 'thrustSeconds', 7200);
    w.player.vel = { x: 10_000, y: 0 };
    playerSystem.update(w, 1 / 60);
    expect(Math.hypot(w.player.vel.x, w.player.vel.y)).toBeCloseTo(cfg.rules.player.maxSpeed * 3, 0);
  });
});

describe('Ion Pulse tracks (spec 20.6)', () => {
  it('starts at the campaign pulse it replaces and expands at its expansion speed', () => {
    const s = ionPulseStats(endlessWorld());
    expect(s).toMatchObject({ radius: 300, damage: 20, cooldown: 20, push: 0, secondary: false });
    expect(s.expandTime).toBeCloseTo(300 / 400);
  });

  it('widens the ring by 64 px at Frequency Modulator rank 10', () => {
    const w = endlessWorld();
    recordUse(w, 'ionPulses', usesForRank(ion.stats.expansionSpeed, 10) - 1);
    expect(ionPulseStats(w).radius).toBe(ion.stats.radius.best);
    recordUse(w, 'ionPulses', 1);
    expect(ionPulseStats(w).radius).toBe(ion.stats.radius.best + ion.wideRing.radius);
  });

  it('adds the secondary ring and 15 percent cooldown at Ionizer rank 10', () => {
    const w = endlessWorld();
    recordUse(w, 'ionPulses', usesForRank(ion.stats.damage, 10) - 1);
    const before = ionPulseStats(w);
    expect(before.secondary).toBe(false);
    recordUse(w, 'ionPulses', 1);
    const after = ionPulseStats(w);
    expect(after.secondary).toBe(true);
    expect(after.cooldown / before.cooldown).toBeCloseTo(1 + ion.secondary.cooldownAdd, 2);
  });

  it('fires the secondary ring 0.3 s after the first ends, at half strength, and never counts it', () => {
    const w = endlessWorld();
    recordUse(w, 'ionPulses', ion.stats.cooldown.milestone);
    const counted = w.run.mastery.counters.ionPulses;
    const fired: boolean[] = [];
    w.events.on('ion:fired', (e) => fired.push(e.secondary));
    const enemy = enemyAt(w, 40);
    const hp = enemy.hp;
    const stats = ionPulseStats(w);
    pulse(w, stats.expandTime + 0.05);
    w.events.flush();
    expect(hp - enemy.hp).toBeCloseTo(stats.damage);
    expect(w.powers.secondaryIn).not.toBeNull();
    for (let t = 0; t < ion.secondary.delay + stats.expandTime + 0.1; t += 1 / 60) powerupSystem.update(w, 1 / 60);
    w.events.flush();
    expect(fired).toEqual([false, true]);
    expect(w.run.mastery.counters.ionPulses).toBe(counted + 1);
    expect(hp - enemy.hp).toBeCloseTo(stats.damage * (1 + ion.secondary.share));
  });

  it('pushes enemies outward by the push track', () => {
    const w = endlessWorld();
    recordUse(w, 'ionPulses', ion.stats.push.milestone);
    const enemy = enemyAt(w, 40);
    const x = enemy.pos.x;
    pulse(w, 0.1);
    expect(enemy.pos.x - x).toBeCloseTo(ion.stats.push.best, 0);
  });

  it('counts only pulses the player fires', () => {
    const w = endlessWorld();
    pulse(w, 0.1);
    expect(w.run.mastery.counters.ionPulses).toBe(1);
    w.input = { ...NO_INPUT, ionPressed: true };
    powerupSystem.update(w, 1 / 60);
    expect(w.run.mastery.counters.ionPulses).toBe(1);
  });
});

describe('Alien Laser unlock (spec 20.6)', () => {
  it('keeps the beam locked until the Alien Laser is collected, once per run', () => {
    const w = endlessWorld();
    expect(hasNoseBeam(w)).toBe(false);
    w.run.components.structuralIntegrity = 5;
    collect(w, spawnCollectable(w, 'alienLaser', { x: 100, y: 100 }));
    expect(w.run.components.alienLaser).toBe(1);
    expect(hasNoseBeam(w)).toBe(true);
    collect(w, spawnCollectable(w, 'alienLaser', { x: 100, y: 100 }));
    expect(w.run.components.alienLaser).toBe(1);
  });

  it('starts a new run with the beam locked again', () => {
    const w = endlessWorld();
    w.run.components.alienLaser = 1;
    expect(hasNoseBeam(w)).toBe(true);
    expect(hasNoseBeam(endlessWorld())).toBe(false);
  });
});
