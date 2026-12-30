/**
 * Weapon mastery tracks, ranks and milestones, the ship components that
 * grow with use, and the Alien Laser (spec 20.3 and 20.5,
 * Stage 6).
 */
import { describe, expect, it } from 'vitest';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { capacitorValue, jetsMultiplier } from '../../js/modules/endless/ship-mastery.ts';
import { survivalSystem } from '../../js/modules/endless/survival.ts';
import { masteryRank, masteryValue, usesForRank } from '../../js/modules/mastery/mastery-curve.ts';
import { hasMilestone, recordUse } from '../../js/modules/mastery/mastery-tracker.ts';
import { tracksFor } from '../../js/modules/mastery/mastery-tracks.ts';
import { playerSystem } from '../../js/modules/player/player-system.ts';
import { ionPulseStats } from '../../js/modules/powerups/power-stats.ts';
import { powerupSystem } from '../../js/modules/powerups/powerup-system.ts';
import { campaignEnd } from '../../js/modules/progression/level-planner.ts';
import { createEnemy } from '../../js/modules/enemies/enemy-factory.ts';
import { equipBlaster } from '../../js/modules/weapons/magazine.ts';
import { starBlasterSystem } from '../../js/modules/weapons/star-blaster.ts';
import { NO_INPUT, type World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const arsenal = config().arsenal;
const RANKS = arsenal.masteryRanks;
const RANK_EXP = arsenal.masteryRankExponent;
const ENDLESS_START = campaignEnd(config()) + 1;

function endlessWorld(): World {
  const w = newWorld({ mode: 'endless', startLevel: ENDLESS_START });
  w.flow.phase = 'active';
  w.enemies = [];
  return w;
}

/** Fire the Ion Pulse and run the power-ups for `seconds`, in 10 ms steps. */
function pulse(w: World, seconds: number): void {
  w.powers.ionPulse.status = 'ready';
  w.input = { ...NO_INPUT, ionPressed: true };
  powerupSystem.update(w, 0.01);
  w.input = NO_INPUT;
  for (let t = 0; t < seconds; t += 0.01) powerupSystem.update(w, 0.01);
}

describe('ranks and values (spec 20.5)', () => {
  const track = arsenal.starBlaster.stats.damage;
  const n = track.milestone;

  it('shows quadratic rank curve (early ranks fast, late ranks progressively longer)', () => {
    expect([0, n * 0.0099, n * 0.01, n * 0.04, n * 0.09, n * 0.25, n * 0.64, n * 0.999, n, n * 3].map((u) => masteryRank(track, u, RANKS, RANK_EXP))).toEqual([0, 0, 1, 2, 3, 5, 8, 9, 10, 10]);
  });

  it('keeps the value continuous between ranks', () => {
    const exponent = arsenal.masteryExponent;
    const a = masteryValue(track, n * 0.04, exponent);
    const b = masteryValue(track, n * 0.06, exponent);
    expect(b).toBeGreaterThan(a);
    expect(masteryRank(track, n * 0.06, RANKS, RANK_EXP)).toBe(masteryRank(track, n * 0.04, RANKS, RANK_EXP));
  });

  it('moves every track of a weapon at once, each against its own goal', () => {
    const w = endlessWorld();
    recordUse(w, 'blasterShots', 5000);
    const ranks = tracksFor(w.config, 'blasterShots').map((ref) => [ref.stat, masteryRank(ref.track, 5000, RANKS, RANK_EXP)]);
    expect(ranks).toEqual([
      ['fireInterval', 7],
      ['range', 5],
      ['bulletSpeed', 5],
      ['damage', 4],
    ]);
  });
});

describe('real use only (spec 20.5)', () => {
  it('counts a shot that leaves, never a trigger pull on an empty magazine', () => {
    const w = endlessWorld();
    w.run.arsenal.blaster = true;
    w.run.arsenal.bullets = 0;
    w.input = { ...NO_INPUT, fireHeld: true };
    starBlasterSystem.update(w, 0.1);
    expect(w.run.mastery.counters.blasterShots).toBe(0);
    w.run.arsenal.bullets = 1;
    starBlasterSystem.update(w, 0.1);
    expect(w.run.mastery.counters.blasterShots).toBe(1);
  });

  it('counts nothing for pickups', () => {
    const w = endlessWorld();
    const before = { ...w.run.mastery.counters };
    for (const kind of ['bullet', 'bulletPack', 'batteryPack', 'starEnergy', 'alienLaser'] as const) {
      collect(w, spawnCollectable(w, kind, { x: 100, y: 100 }));
    }
    expect(w.run.mastery.counters).toEqual(before);
  });
});

describe('rank milestones (spec 20.5)', () => {
  it('adds the inner-wing blasters at projectile damage rank 3 and the third nose blaster at rank 10', () => {
    const w = endlessWorld();
    const goal = arsenal.starBlaster.stats.damage.milestone;
    const rank3 = usesForRank(arsenal.starBlaster.stats.damage, 3, RANKS, RANK_EXP);
    recordUse(w, 'blasterShots', rank3 - 1);
    expect(hasMilestone(w, 'blasterShots', 'innerWingBlasters')).toBe(false);
    recordUse(w, 'blasterShots', 1);
    expect(hasMilestone(w, 'blasterShots', 'innerWingBlasters')).toBe(true);
    expect(hasMilestone(w, 'blasterShots', 'thirdNoseBlaster')).toBe(false);
    recordUse(w, 'blasterShots', goal);
    expect(hasMilestone(w, 'blasterShots', 'thirdNoseBlaster')).toBe(true);
  });

  it('awards the Dual Laser badge at beam damage rank 8 and keeps an earned badge', () => {
    const w = endlessWorld();
    const badges: string[] = [];
    w.events.on('mastery:badge', (e) => badges.push(e.badge));
    recordUse(w, 'beamEnergy', usesForRank(arsenal.noseBeam.stats.damagePerSecond, 8, RANKS, RANK_EXP));
    w.events.flush();
    expect(badges).toContain('DualLaser');
    const veteran = endlessWorld();
    veteran.run.mastery.badges.add('DualLaser');
    expect(hasMilestone(veteran, 'beamEnergy', 'dualLaser')).toBe(true);
  });
});

describe('Ion Pulse tracks (spec 20.5, P-13)', () => {
  it('starts at the extended campaign values and grows each track', () => {
    const w = endlessWorld();
    expect(ionPulseStats(w)).toEqual({ radius: 300, damage: 20, cooldown: 20, expandTime: 0.75, push: 0, secondary: false });
    recordUse(w, 'ionPulses', arsenal.ionPulse.stats.cooldown.milestone);
    const best = ionPulseStats(w);
    expect(best.radius).toBe(576 + arsenal.ionPulse.reachBonus);
    expect(best.expandTime).toBeCloseTo(0.3);
    expect(best.damage).toBe(100);
    expect(best.push).toBe(120);
    // Coolant Plasma halves the cooldown; the Ionizer's rank 10 adds 15 % (11.5 s).
    expect(best.cooldown).toBeCloseTo(10 * arsenal.ionPulse.secondary.cooldownFactor);
    expect(best.secondary).toBe(true);
  });

  it('adds the 64 px reach at Frequency Modulator rank 10', () => {
    const w = endlessWorld();
    recordUse(w, 'ionPulses', arsenal.ionPulse.stats.expandTime.milestone - 1);
    const before = ionPulseStats(w).radius;
    recordUse(w, 'ionPulses', 1);
    expect(ionPulseStats(w).radius - before).toBeCloseTo(arsenal.ionPulse.reachBonus, 0);
  });

  it('pushes a regular enemy outward by the push value', () => {
    const w = endlessWorld();
    recordUse(w, 'ionPulses', arsenal.ionPulse.stats.push.milestone);
    const def = w.config.enemiesByIndex[0];
    if (def === undefined) throw new Error('no enemies');
    const enemy = createEnemy(w, def, { x: w.player.pos.x + 100, y: w.player.pos.y }, w.run.plan.scaling, false);
    enemy.spawning = 0;
    enemy.hp = 1e6;
    w.enemies = [enemy];
    pulse(w, 0.2);
    expect(enemy.pos.x - w.player.pos.x).toBeCloseTo(100 + 120, 0);
  });

  it('fires a half-strength secondary pulse after the first fades, which never counts', () => {
    const w = endlessWorld();
    recordUse(w, 'ionPulses', arsenal.ionPulse.stats.damage.milestone);
    const counted = w.run.mastery.counters.ionPulses;
    const fired: boolean[] = [];
    w.events.on('ion:fired', (e) => fired.push(e.secondary));
    const stats = ionPulseStats(w);
    pulse(w, stats.expandTime + arsenal.ionPulse.secondary.delay + 0.05);
    w.events.flush();
    expect(fired).toEqual([false, true]);
    expect(w.powers.ring?.secondary).toBe(true);
    expect(w.powers.ring?.damage).toBe(stats.damage * arsenal.ionPulse.secondary.share);
    expect(w.powers.ring?.maxRadius).toBe(stats.radius);
    expect(w.run.mastery.counters.ionPulses).toBe(counted + 1);
  });

  it('keeps the campaign pulse fixed, with no push and no secondary pulse', () => {
    const w = newWorld({ startLevel: 70 });
    recordUse(w, 'ionPulses', 1e6);
    expect(ionPulseStats(w)).toMatchObject({ push: 0, secondary: false });
  });
});

describe('ship components from use (spec 20.3)', () => {
  it('counts active shield seconds and regenerated HP, and grows the pool without filling it', () => {
    const w = endlessWorld();
    const pool = w.player.health;
    if (pool === null) throw new Error('no pool');
    w.powers.shield.status = 'ready';
    survivalSystem.update(w, 1);
    expect(w.run.mastery.counters.shieldSeconds).toBe(0);
    w.powers.shield.status = 'active';
    survivalSystem.update(w, 2);
    expect(w.run.mastery.counters.shieldSeconds).toBe(2);
    pool.shield = 10;
    w.powers.shield.status = 'cooldown';
    survivalSystem.update(w, 1);
    expect(w.run.mastery.counters.shieldRegenerated).toBeCloseTo(pool.shieldRegen, 1);
    recordUse(w, 'shieldSeconds', arsenal.shieldCapacitor.stats.capacity.milestone);
    const shield = pool.shield;
    survivalSystem.update(w, 0.01);
    expect(pool.shieldMax).toBe(capacitorValue(w));
    expect(pool.shieldMax).toBe(500);
    expect(pool.shield).toBeLessThan(shield + 1);
  });

  it('speeds the ship up to 2x with the Rear Jets in Endless only', () => {
    const w = endlessWorld();
    expect(jetsMultiplier(w)).toBe(1);
    w.input = { ...NO_INPUT, moveX: 1 };
    playerSystem.update(w, 0.5);
    expect(w.run.mastery.counters.thrustSeconds).toBeCloseTo(0.5);
    recordUse(w, 'thrustSeconds', arsenal.rearJets.stats.speed.milestone);
    expect(jetsMultiplier(w)).toBe(2);
    const campaign = newWorld({ startLevel: 70 });
    campaign.flow.phase = 'active';
    recordUse(campaign, 'thrustSeconds', 1e6);
    expect(jetsMultiplier(campaign)).toBe(1);
  });

  it('counts thrust and shield time of the campaign too', () => {
    const w = newWorld({ startLevel: 70 });
    w.flow.phase = 'active';
    w.input = { ...NO_INPUT, moveX: 1 };
    playerSystem.update(w, 0.5);
    expect(w.run.mastery.counters.thrustSeconds).toBeCloseTo(0.5);
    w.powers.shield.status = 'active';
    survivalSystem.update(w, 2);
    expect(w.run.mastery.counters).toMatchObject({ shieldSeconds: 2, shieldRegenerated: 0 });
    w.flow.phase = 'intro';
    survivalSystem.update(w, 2);
    playerSystem.update(w, 0.5);
    expect(w.run.mastery.counters).toMatchObject({ shieldSeconds: 2 });
    expect(w.run.mastery.counters.thrustSeconds).toBeCloseTo(0.5);
  });

  it('counts shots and Ion Pulses of the campaign too', () => {
    const w = newWorld({ startLevel: 62 });
    w.flow.phase = 'active';
    equipBlaster(w);
    w.powers.ionPulse.status = 'ready';
    w.input = { ...NO_INPUT, fireHeld: true, ionPressed: true };
    starBlasterSystem.update(w, 1 / 60);
    powerupSystem.update(w, 1 / 60);
    expect(w.run.mastery.counters).toMatchObject({ blasterShots: 1, ionPulses: 1 });
  });
});

describe('run reset (spec 20.2)', () => {
  it('starts a new Endless run with no mastery, no Alien Laser and the base shield', () => {
    const w = endlessWorld();
    expect(Object.values(w.run.mastery.counters).every((n) => n === 0)).toBe(true);
    expect(w.run.arsenal.alienLaser).toBe(false);
    expect(w.player.health).toMatchObject({ shieldMax: 50, shieldRegen: 1 });
  });
});
