import { describe, expect, it, vi } from 'vitest';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { isEligible } from '../../js/modules/collectables/spawn-table.ts';
import { killEnemy } from '../../js/modules/combat/damage.ts';
import { createEnemy } from '../../js/modules/enemies/enemy-factory.ts';
import { recordUse } from '../../js/modules/mastery/mastery-tracker.ts';
import { grantReward } from '../../js/modules/powerups/powerup-system.ts';
import { campaignEnd } from '../../js/modules/progression/level-planner.ts';
import { addEnergy, runReactor } from '../../js/modules/weapons/energy-cell.ts';
import { beamSegments, hasNoseBeam, noseBeamSystem } from '../../js/modules/weapons/nose-beam.ts';
import { beamStats } from '../../js/modules/weapons/weapon-stats.ts';
import { NO_INPUT, type EnemyState, type World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const beamRules = config().arsenal.noseBeam;
const ENDLESS_START = campaignEnd(config()) + 1;

/** An Endless world in play with the Alien Laser collected, so the beam is unlocked. */
function endlessWorld(): World {
  const w = newWorld({ mode: 'endless', startLevel: ENDLESS_START });
  w.run.components.alienLaser = 1;
  w.flow.phase = 'active';
  w.enemies = [];
  return w;
}

const hold = (w: World, held: boolean): void => {
  w.input = { ...NO_INPUT, beamHeld: held };
};

/** An enemy straight ahead of the ship's nose. */
function enemyAhead(w: World, distance: number): EnemyState {
  const def = w.config.enemiesByIndex[0];
  if (def === undefined) throw new Error('no enemies');
  const p = w.player;
  const pos = { x: p.pos.x + Math.cos(p.facing) * distance, y: p.pos.y + Math.sin(p.facing) * distance };
  const enemy = createEnemy(w, def, pos, w.run.plan.scaling, false);
  enemy.spawning = 0;
  return enemy;
}

describe('energy cell (design Sections 2.2 and 3.1)', () => {
  it('comes with the Cosmic Horror as a full cell of 50', () => {
    const w = newWorld({ startLevel: 75 });
    expect(w.run.arsenal.energyCapacity).toBe(0);
    grantReward(w, 'energyStorage');
    expect(w.run.arsenal).toMatchObject({ energy: 50, energyCapacity: 50 });
  });

  it('starts every Endless run full; the beam is armed once the Alien Laser is collected, never in the campaign', () => {
    expect(endlessWorld().run.arsenal).toMatchObject({ energy: 50, energyCapacity: 50 });
    expect(hasNoseBeam(endlessWorld())).toBe(true);
    expect(hasNoseBeam(newWorld({ mode: 'endless', startLevel: ENDLESS_START }))).toBe(false);
    expect(hasNoseBeam(newWorld({ startLevel: 70 }))).toBe(false);
  });

  it('regenerates 2 energy per second from the reactor, up to the capacity', () => {
    const w = endlessWorld();
    w.run.arsenal.energy = 0;
    runReactor(w, 3);
    expect(w.run.arsenal.energy).toBeCloseTo(6);
    runReactor(w, 100);
    expect(w.run.arsenal.energy).toBe(50);
  });

  it('fills from Battery Packs and grows with BatteryBanks', () => {
    const w = endlessWorld();
    w.run.arsenal.energy = 0;
    collect(w, spawnCollectable(w, 'batteryPack', { x: 100, y: 100 }));
    expect(w.run.arsenal.energy).toBe(50);
    collect(w, spawnCollectable(w, 'batteryBank', { x: 100, y: 100 }));
    expect(w.run.arsenal.energyCapacity).toBe(100);
  });

  it('offers a Battery Pack only while the cell has room', () => {
    const w = endlessWorld();
    w.run.spawnTable.clocks.batteryPack = { sinceSpawn: 1e6, misses: 0 };
    expect(isEligible(w, 'batteryPack')).toBe(false);
    w.run.arsenal.energy = 10;
    expect(isEligible(w, 'batteryPack')).toBe(true);
  });

  it('drops 5 energy scrap from kills', () => {
    const w = endlessWorld();
    w.run.arsenal.energy = 0;
    vi.spyOn(w.rng, 'chance').mockReturnValue(true);
    killEnemy(w, enemyAhead(w, 100), 'noseBeam');
    expect(w.run.arsenal.energy).toBe(5);
  });
});

describe('Nose Beam (design Section 4.2)', () => {
  it('starts at the base stats', () => {
    expect(beamStats(endlessWorld())).toMatchObject({ range: 300, width: 6, energyUse: 10, duration: 2, cooldown: 8, damagePerSecond: 30 });
  });

  it('fires while held, burns enemies in its path and draws energy', () => {
    const w = endlessWorld();
    const near = enemyAhead(w, 150);
    const far = enemyAhead(w, 500);
    const hp = near.hp;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    expect(w.run.arsenal.beam.status).toBe('firing');
    // Fully grown: 0.5 s at 600 px/s reaches the 300 px range.
    w.run.arsenal.beam.timer = 0.5;
    noseBeamSystem.update(w, 0.1);
    expect(near.hp).toBeCloseTo(hp - 3);
    expect(far.hp).toBe(hp);
    expect(w.run.arsenal.energy).toBeCloseTo(49);
    expect(w.run.mastery.counters.beamEnergy).toBeCloseTo(1);
  });

  it('grows from the nose at its reach speed up to its range (spec 20.6)', () => {
    const w = endlessWorld();
    hold(w, true);
    noseBeamSystem.update(w, 0);
    const length = (): number => {
      const s = beamSegments(w)[0];
      if (s === undefined) throw new Error('no beam');
      return Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y);
    };
    expect(length()).toBe(0);
    noseBeamSystem.update(w, 0.25);
    expect(length()).toBeCloseTo(beamStats(w).reachSpeed * 0.25);
    noseBeamSystem.update(w, 1);
    expect(length()).toBeCloseTo(beamStats(w).range);
  });

  it('cools down after release, or after the full sweep', () => {
    const w = endlessWorld();
    vi.spyOn(w.rng, 'chance').mockReturnValue(false);
    hold(w, true);
    noseBeamSystem.update(w, 0);
    hold(w, false);
    noseBeamSystem.update(w, 0.1);
    expect(w.run.arsenal.beam).toMatchObject({ status: 'cooldown', timer: 8 });
    noseBeamSystem.update(w, 8);
    expect(w.run.arsenal.beam.status).toBe('ready');
    hold(w, true);
    for (let i = 0; i < 25; i++) noseBeamSystem.update(w, 0.1);
    expect(w.run.arsenal.beam.status).toBe('cooldown');
  });

  it('locks for three cooldowns after an overheat', () => {
    const w = endlessWorld();
    vi.spyOn(w.rng, 'chance').mockReturnValue(true);
    hold(w, true);
    noseBeamSystem.update(w, 0);
    hold(w, false);
    noseBeamSystem.update(w, 0.1);
    expect(w.run.arsenal.beam).toMatchObject({ status: 'locked', timer: 8 * beamRules.overheatLock });
  });

  it('stops when the energy runs out and never fires in the campaign', () => {
    const w = endlessWorld();
    w.run.arsenal.energy = 0.5;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.1);
    noseBeamSystem.update(w, 0.1);
    expect(w.run.arsenal.beam.status).not.toBe('firing');
    const c = newWorld({ startLevel: 75 });
    c.flow.phase = 'active';
    grantReward(c, 'energyStorage');
    hold(c, true);
    noseBeamSystem.update(c, 0.1);
    expect(c.run.arsenal.beam.status).toBe('ready');
  });

  it('adds two wing beams with the Dual Laser badge', () => {
    const w = endlessWorld();
    recordUse(w, 'beamEnergy', (beamRules.stats.damagePerSecond.milestone * beamRules.dualLaser.rank) / 10);
    expect(w.run.mastery.badges.has('DualLaser')).toBe(true);
    addEnergy(w, 50);
    hold(w, true);
    noseBeamSystem.update(w, 0);
    const beams = beamSegments(w);
    expect(beams).toHaveLength(3);
    expect(beams[1]?.width).toBe(beamRules.stats.width.best);
  });
});

describe('wing-tip lasers and the rear sweep (owner, Stage 7)', () => {
  const tip = beamRules.dualLaser.tip;
  const sweep = beamRules.rearSweep;

  function beamAtRank(rank: number): World {
    const w = endlessWorld();
    w.player.facing = 0;
    recordUse(w, 'beamEnergy', (beamRules.stats.damagePerSecond.milestone * rank) / 10);
    addEnergy(w, 5000);
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.2);
    return w;
  }

  const angleOf = (s: { from: { x: number; y: number }; to: { x: number; y: number } }): number =>
    (Math.atan2(s.to.y - s.from.y, s.to.x - s.from.x) * 180) / Math.PI;

  it('fires the Dual Laser beams from the wing tips', () => {
    const w = beamAtRank(beamRules.dualLaser.rank);
    const size = w.config.rules.player.size;
    const [, left, right] = beamSegments(w);
    expect(left?.from.x).toBeCloseTo(w.player.pos.x + tip.forward * size, 6);
    expect(left?.from.y).toBeCloseTo(w.player.pos.y - tip.side * size, 6);
    expect(right?.from.y).toBeCloseTo(w.player.pos.y + tip.side * size, 6);
  });

  it('ends a sweep without a rear sweep below its rank', () => {
    const w = beamAtRank(beamRules.dualLaser.rank);
    hold(w, false);
    noseBeamSystem.update(w, 0.01);
    expect(w.run.arsenal.beam.fade).toBe(0);
    expect(beamSegments(w)).toEqual([]);
  });

  it('swings the wing beams outward and back through the sweep angle as they power down, drawing no energy', () => {
    const w = beamAtRank(sweep.rank);
    hold(w, false);
    noseBeamSystem.update(w, 0.01);
    expect(w.run.arsenal.beam.fade).toBeCloseTo(sweep.time, 6);
    const energy = w.run.arsenal.energy;
    noseBeamSystem.update(w, sweep.time / 2);
    const [left, right] = beamSegments(w);
    expect(beamSegments(w)).toHaveLength(2);
    const half = sweep.angle / 2;
    expect(angleOf(right ?? { from: { x: 0, y: 0 }, to: { x: 0, y: 0 } })).toBeCloseTo(half, 0);
    expect(angleOf(left ?? { from: { x: 0, y: 0 }, to: { x: 0, y: 0 } })).toBeCloseTo(-half, 0);
    expect(right?.damagePerSecond).toBeCloseTo(beamRules.stats.damagePerSecond.best / 2, 0);
    // Only the reactor's regeneration: the sweep draws nothing.
    expect(w.run.arsenal.energy).toBeCloseTo(energy + beamRules.energy.reactorRegen * (sweep.time / 2), 6);
    noseBeamSystem.update(w, sweep.time);
    expect(w.run.arsenal.beam).toMatchObject({ fade: 0, dual: false });
    expect(beamSegments(w)).toEqual([]);
  });

  it('burns an enemy the sweep passes over', () => {
    const w = beamAtRank(sweep.rank);
    hold(w, false);
    noseBeamSystem.update(w, 0.01);
    const size = w.config.rules.player.size;
    const enemy = enemyAhead(w, 40);
    enemy.pos = { x: w.player.pos.x + tip.forward * size, y: w.player.pos.y + tip.side * size + 40 };
    w.enemies.push(enemy);
    const hp = enemy.hp;
    for (let i = 0; i < 60; i += 1) noseBeamSystem.update(w, sweep.time / 60);
    expect(enemy.hp < hp || enemy.dead).toBe(true);
  });
});
