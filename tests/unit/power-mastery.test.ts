import { describe, expect, it } from 'vitest';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { resolvePlayerHit } from '../../js/modules/combat/damage.ts';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { createEnemy } from '../../js/modules/enemies/enemy-factory.ts';
import { recordUse } from '../../js/modules/mastery/mastery-tracker.ts';
import { ionPulseStats, ionStats, starPowerStats } from '../../js/modules/powerups/power-stats.ts';
import { powerupSystem } from '../../js/modules/powerups/powerup-system.ts';
import { starPowerAuraSystem } from '../../js/modules/powerups/star-power-aura.ts';
import { campaignEnd } from '../../js/modules/progression/level-planner.ts';
import { NO_INPUT, type EnemyState, type World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const arsenal = config().arsenal;
const ENDLESS_START = campaignEnd(config()) + 1;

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
  enemy.hp = 1000;
  return enemy;
}

describe('Ion Pulse growth (design Section 4.3)', () => {
  it('counts every pulse, in every mode', () => {
    const w = campaignWorld();
    w.run.unlocks.add('ionPulse');
    w.powers.ionPulse.status = 'ready';
    w.input = { ...NO_INPUT, ionPressed: true };
    powerupSystem.update(w, 0.01);
    expect(w.run.mastery.counters.ionPulses).toBe(1);
  });

  it('keeps campaign values in the campaign', () => {
    const w = campaignWorld();
    recordUse(w, 'ionPulses', 400);
    expect(ionPulseStats(w)).toEqual({ ...ionStats(w), expandTime: w.config.rules.powerups.ionPulse.expandTime, push: 0, secondary: false });
  });

  it('grows radius and damage in Endless Mode, never below the campaign value', () => {
    const w = endlessWorld();
    expect(ionPulseStats(w).radius).toBe(ionStats(w).radius);
    recordUse(w, 'ionPulses', arsenal.ionPulse.stats.radius.milestone);
    expect(ionPulseStats(w).radius).toBe(arsenal.ionPulse.stats.radius.best);
    recordUse(w, 'ionPulses', arsenal.ionPulse.stats.damage.milestone);
    expect(ionPulseStats(w).damage).toBe(arsenal.ionPulse.stats.damage.best);
  });
});

describe('Star Power growth (design Section 4.3)', () => {
  it('counts active seconds in every mode', () => {
    const w = campaignWorld();
    w.player.starPower = 5;
    starPowerAuraSystem.update(w, 0.5);
    expect(w.run.mastery.counters.starPowerSeconds).toBeCloseTo(0.5);
  });

  it('starts at 50 per second in a 24 px aura and grows to 200 and 60 px', () => {
    const w = endlessWorld();
    expect(starPowerStats(w)).toEqual({ damagePerSecond: 50, auraRadius: 24 });
    recordUse(w, 'starPowerSeconds', 1200);
    expect(starPowerStats(w)).toEqual({ damagePerSecond: 200, auraRadius: 60 });
  });

  it('burns enemies inside the aura in Endless Mode instead of killing on contact', () => {
    const w = endlessWorld();
    w.player.starPower = 5;
    const near = enemyAt(w, 20);
    const far = enemyAt(w, 300);
    expect(resolvePlayerHit(w, 'contact', near, 25)).toBe('ignored');
    expect(near.dead).toBe(false);
    starPowerAuraSystem.update(w, 0.1);
    expect(near.hp).toBeCloseTo(1000 - 5);
    expect(far.hp).toBe(1000);
  });

  it('still kills on contact in the campaign', () => {
    const w = campaignWorld();
    w.player.starPower = 5;
    expect(resolvePlayerHit(w, 'contact', enemyAt(w, 10), 0)).toBe('killedEnemy');
  });

  it('burns Endless bosses over time and keeps Star Power running', () => {
    const w = endlessWorld();
    const boss = createBoss(w, bossDef(w.config, 'meteorCommander'), true, 0, 1);
    boss.transition = 0;
    boss.move.fade = 0;
    boss.pos = { ...w.player.pos };
    const hp = boss.hp;
    w.player.starPower = 5;
    starPowerAuraSystem.update(w, 1);
    expect(boss.hp).toBeCloseTo(hp - 50);
    expect(w.player.starPower).toBe(5);
  });
});
