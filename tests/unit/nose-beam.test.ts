import { describe, expect, it, vi } from 'vitest';
import { bossSystem, createBoss } from '../../js/modules/bosses/boss-system.ts';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { isEligible } from '../../js/modules/collectables/spawn-table.ts';
import { killEnemy } from '../../js/modules/combat/damage.ts';
import { spawnHazard, spawnProjectile } from '../../js/modules/combat/spawn.ts';
import { createEnemy } from '../../js/modules/enemies/enemy-factory.ts';
import { recordUse } from '../../js/modules/mastery/mastery-tracker.ts';
import { grantReward } from '../../js/modules/powerups/powerup-system.ts';
import { campaignEnd } from '../../js/modules/progression/level-planner.ts';
import { addEnergy, runReactor } from '../../js/modules/weapons/energy-cell.ts';
import { beamSegments, hasNoseBeam, noseBeamSystem, resetBeam, type BeamSegment } from '../../js/modules/weapons/nose-beam.ts';
import { beamStats } from '../../js/modules/weapons/weapon-stats.ts';
import { shipAppearanceConfig } from '../../shared/ship-appearance.ts';
import { shipMountToArena } from '../../shared/ship-mount-geometry.ts';
import { VISUAL_STYLE_IDS } from '../../shared/visual-styles.ts';
import { NO_INPUT, type EnemyState, type World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const beamRules = config().arsenal.noseBeam;
const ENDLESS_START = campaignEnd(config()) + 1;

/** An Endless world whose Alien Laser is already picked up (spec 20.5). */
function endlessWorld(): World {
  const w = newWorld({ mode: 'endless', startLevel: ENDLESS_START });
  w.flow.phase = 'active';
  w.enemies = [];
  w.run.arsenal.alienLaser = true;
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

/** A boss positioned directly along the ship's current beam axis. */
function bossAhead(w: World, distance: number) {
  const boss = createBoss(w, bossDef(w.config, 'meteorCommander'), false, 0, 1);
  boss.pos = {
    x: w.player.pos.x + Math.cos(w.player.facing) * distance,
    y: w.player.pos.y + Math.sin(w.player.facing) * distance,
  };
  boss.prev = { ...boss.pos };
  return boss;
}

/** Distance from a beam origin to the near edge of an enemy on its centreline. */
function beamEntryDistance(beam: BeamSegment, enemy: EnemyState, angle: number): number {
  const direction = { x: Math.cos(angle), y: Math.sin(angle) };
  const dx = enemy.pos.x - beam.from.x;
  const dy = enemy.pos.y - beam.from.y;
  return Math.max(0, dx * direction.x + dy * direction.y - enemy.def.size * 0.4 - beam.width / 2);
}

/** DPS earned only after the expanding beam front reaches the target. */
function expectedBeamDamage(
  beam: BeamSegment,
  enemy: EnemyState,
  angle: number,
  damagePerSecond: number,
  reachSpeed: number,
  activeDt: number,
): number {
  const timeToReach = beamEntryDistance(beam, enemy, angle) / reachSpeed;
  return damagePerSecond * Math.max(0, activeDt - timeToReach);
}

describe('energy cell (design Sections 2.2 and 3.1)', () => {
  // Beta report of 2026-12-31: "the laser clips to an enemy or vanishes".
  it('keeps its length and spares an enemy that is behind the ship', () => {
    const w = endlessWorld();
    const behind = enemyAhead(w, -150);
    w.enemies = [behind];
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.3);
    const beam = beamSegments(w)[0];
    if (beam === undefined) throw new Error('Expected the active beam segment');
    expect(Math.hypot(beam.to.x - beam.from.x, beam.to.y - beam.from.y)).toBeGreaterThan(100);
    expect(behind.hp).toBe(behind.def.hp);
  });

  it('comes with the Cosmic Horror as a full cell of 50', () => {
    const w = newWorld({ startLevel: 75 });
    expect(w.run.arsenal.energyCapacity).toBe(0);
    grantReward(w, 'energyStorage');
    expect(w.run.arsenal).toMatchObject({ energy: 50, energyCapacity: 50 });
  });

  it('starts every Endless run full and the beam is armed; never in the campaign', () => {
    expect(endlessWorld().run.arsenal).toMatchObject({ energy: 50, energyCapacity: 50 });
    expect(hasNoseBeam(endlessWorld())).toBe(true);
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

  it('fires while held and damages only for the time the extending beam reaches the target', () => {
    const w = endlessWorld();
    const near = enemyAhead(w, 150);
    const far = enemyAhead(w, 500);
    const hp = near.hp;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    expect(w.run.arsenal.beam.status).toBe('firing');
    const startBeam = beamSegments(w)[0];
    if (startBeam === undefined) throw new Error('Missing starter beam');
    const stats = beamStats(w);
    // The reach grows at 600 px/s (P-12); the near target is exposed only
    // during the portion of the tick after the beam front reaches its edge.
    const expected = expectedBeamDamage(startBeam, near, w.player.facing, stats.damagePerSecond, stats.reachSpeed, 0.3);
    noseBeamSystem.update(w, 0.3);
    expect(near.hp).toBeCloseTo(hp - expected);
    expect(far.hp).toBe(hp);
    expect(w.run.arsenal.energy).toBeCloseTo(47);
    expect(w.run.mastery.counters.beamEnergy).toBeCloseTo(3);
  });

  it('grows its reach from the nose at the reach speed, up to its range (P-12)', () => {
    const w = endlessWorld();
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.1);
    const reach = (): number => {
      const s = beamSegments(w)[0];
      if (s === undefined) throw new Error('no beam');
      return Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y);
    };
    expect(reach()).toBeCloseTo(beamStats(w).reachSpeed * 0.1);
    const noseMount = shipAppearanceConfig.mounts.retro.modules.noseEmitter[0];
    if (noseMount === undefined) throw new Error('Configured nose beam mount is missing');
    expect(beamSegments(w)[0]?.from).toEqual(shipMountToArena(
      w.player.pos, w.player.facing, w.config.rules.player.size, noseMount,
    ));
    expect(beamStats(w).reachSpeed).toBeLessThan(beamRules.stats.reachSpeed.start * 1.05);
    noseBeamSystem.update(w, 0.5);
    expect(reach()).toBeCloseTo(beamStats(w).range);
  });

  it('stays unavailable until the Alien Laser is picked up, once a run (spec 20.5)', () => {
    const w = endlessWorld();
    w.run.arsenal.alienLaser = false;
    expect(hasNoseBeam(w)).toBe(false);
    hold(w, true);
    noseBeamSystem.update(w, 0.1);
    expect(w.run.arsenal.beam.status).toBe('ready');
    const unlocked: string[] = [];
    w.events.on('weapon:unlocked', (e) => unlocked.push(e.weapon));
    collect(w, spawnCollectable(w, 'alienLaser', { x: 100, y: 100 }));
    collect(w, spawnCollectable(w, 'alienLaser', { x: 100, y: 100 }));
    w.events.flush();
    expect(unlocked).toEqual(['noseBeam']);
    expect(hasNoseBeam(w)).toBe(true);
  });

  it('offers the Alien Laser only from Structural Integrity level 5, and never twice', () => {
    const w = endlessWorld();
    w.run.arsenal.alienLaser = false;
    w.run.spawnTable.clocks.alienLaser = { sinceSpawn: 1e6, misses: 0 };
    w.run.components.structuralIntegrity = beamRules.unlock.structuralIntegrityLevel - 1;
    expect(isEligible(w, 'alienLaser')).toBe(false);
    w.run.components.structuralIntegrity = beamRules.unlock.structuralIntegrityLevel;
    expect(isEligible(w, 'alienLaser')).toBe(true);
    w.run.arsenal.alienLaser = true;
    expect(isEligible(w, 'alienLaser')).toBe(false);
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

  it('keeps live starter and dual-beam origins aligned with every visual style mount table', () => {
    const starter = endlessWorld();
    starter.player.facing = 0.73;
    hold(starter, true);
    noseBeamSystem.update(starter, 0);
    noseBeamSystem.update(starter, 0.1);
    const starterOrigin = beamSegments(starter)[0]?.from;
    if (starterOrigin === undefined) throw new Error('Expected the live starter nose beam');
    for (const style of VISUAL_STYLE_IDS) {
      const mount = shipAppearanceConfig.mounts[style].modules.noseEmitter[0];
      if (mount === undefined) throw new Error(`Missing ${style} nose emitter mount`);
      expect(starterOrigin).toEqual(shipMountToArena(
        starter.player.pos, starter.player.facing, starter.config.rules.player.size, mount,
      ));
    }

    const dual = endlessWorld();
    dual.player.facing = 1.13;
    recordUse(dual, 'beamEnergy', (beamRules.stats.damagePerSecond.milestone * 8) / 10);
    addEnergy(dual, 50);
    hold(dual, true);
    noseBeamSystem.update(dual, 0);
    const dualOrigins = beamSegments(dual).map((beam) => beam.from);
    expect(dualOrigins).toHaveLength(2);
    for (const style of VISUAL_STYLE_IDS) {
      const mounts = shipAppearanceConfig.mounts[style].modules.wingTipLasers;
      expect(dualOrigins).toEqual(mounts.map((mount) => shipMountToArena(
        dual.player.pos, dual.player.facing, dual.config.rules.player.size, mount,
      )));
    }
  });

  it('replaces the nose beam with two wing beams at Dual Laser', () => {
    const w = endlessWorld();
    recordUse(w, 'beamEnergy', (beamRules.stats.damagePerSecond.milestone * 8) / 10);
    expect(w.run.mastery.badges.has('DualLaser')).toBe(true);
    addEnergy(w, 50);
    hold(w, true);
    noseBeamSystem.update(w, 0);
    const beams = beamSegments(w);
    expect(beams).toHaveLength(2);
    expect(beams[0]?.width).toBe(beamRules.stats.width.best);
    const wingMounts = shipAppearanceConfig.mounts.retro.modules.wingTipLasers;
    expect(beams.map((beam) => beam.from)).toEqual(wingMounts.map((mount) =>
      shipMountToArena(w.player.pos, w.player.facing, w.config.rules.player.size, mount),
    ));
  });

  it('applies each dual wing beam DPS independently and charges energy per emitter', () => {
    const w = endlessWorld();
    recordUse(w, 'beamEnergy', (beamRules.stats.damagePerSecond.milestone * 8) / 10);
    addEnergy(w, 50);
    hold(w, true);
    noseBeamSystem.update(w, 0);
    const beams = beamSegments(w);
    expect(beams).toHaveLength(2);
    const direction = { x: Math.cos(w.player.facing), y: Math.sin(w.player.facing) };
    const targets = beams.map((beam) => {
      const enemy = enemyAhead(w, 120);
      enemy.pos = {
        x: beam.from.x + direction.x * 120,
        y: beam.from.y + direction.y * 120,
      };
      enemy.prev = { ...enemy.pos };
      // It has to survive: a destroyed enemy may give energy back by chance.
      enemy.hp = 1000;
      return enemy;
    });
    const hpBefore = targets.map((enemy) => enemy.hp);
    const expected = targets.map((enemy, index) => {
      const beam = beams[index];
      if (beam === undefined) throw new Error('Missing wing beam');
      return expectedBeamDamage(
        beam,
        enemy,
        w.player.facing,
        beamRules.stats.damagePerSecond.best,
        beamRules.stats.reachSpeed.best,
        0.3,
      );
    });
    const energyBefore = w.run.arsenal.energy;
    const masteryBefore = w.run.mastery.counters.beamEnergy;

    noseBeamSystem.update(w, 0.3);

    for (let i = 0; i < targets.length; i++) {
      expect(targets[i]?.hp).toBeCloseTo((hpBefore[i] ?? 0) - (expected[i] ?? 0));
    }
    // Each best-rank wing emitter draws 4 energy per second.
    expect(energyBefore - w.run.arsenal.energy).toBeCloseTo(2 * 4 * 0.3);
    expect(w.run.mastery.counters.beamEnergy - masteryBefore).toBeCloseTo(2 * 4 * 0.3);
  });

  it('scales both dual wing beams proportionally when the cell cannot fund the full tick', () => {
    const w = endlessWorld();
    recordUse(w, 'beamEnergy', (beamRules.stats.damagePerSecond.milestone * 8) / 10);
    w.run.arsenal.energy = 0.5;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    const beams = beamSegments(w);
    expect(beams).toHaveLength(2);
    const direction = { x: Math.cos(w.player.facing), y: Math.sin(w.player.facing) };
    const targets = beams.map((beam, index) => {
      const distance = index === 0 ? 120 : 250;
      const enemy = enemyAhead(w, distance);
      enemy.pos = {
        x: beam.from.x + direction.x * distance,
        y: beam.from.y + direction.y * distance,
      };
      enemy.prev = { ...enemy.pos };
      return enemy;
    });
    const hpBefore = targets.map((enemy) => enemy.hp);
    // 0.5 energy funds 0.0625 s of two 4-energy/s emitters. The second
    // target lies beyond the distance those funded 62.5 ms can reach.
    const activeDt = 0.5 / (2 * beamRules.stats.energyUse.best);
    const expected = targets.map((enemy, index) => {
      const beam = beams[index];
      if (beam === undefined) throw new Error('Missing wing beam');
      return expectedBeamDamage(
        beam,
        enemy,
        w.player.facing,
        beamRules.stats.damagePerSecond.best,
        beamRules.stats.reachSpeed.best,
        activeDt,
      );
    });

    noseBeamSystem.update(w, 0.3);

    for (let i = 0; i < targets.length; i++) {
      expect(targets[i]?.hp).toBeCloseTo((hpBefore[i] ?? 0) - (expected[i] ?? 0));
    }
    expect(w.run.arsenal.energy).toBe(0);
    expect(w.run.mastery.counters.beamEnergy).toBeCloseTo(
      (beamRules.stats.damagePerSecond.milestone * 8) / 10 + 0.5,
    );
  });

  it('sweeps the two rank-10 wing beams symmetrically rearward after firing stops', () => {
    const w = endlessWorld();
    recordUse(w, 'beamEnergy', beamRules.stats.damagePerSecond.milestone);
    expect(w.run.mastery.badges.has('DualLaser')).toBe(true);
    hold(w, true);
    noseBeamSystem.update(w, 0);
    expect(w.run.arsenal.beam.dual).toBe(true);
    const target = enemyAhead(w, 120);
    const targetHp = target.hp;
    const energyBeforePowerDown = w.run.arsenal.energy;
    hold(w, false);
    noseBeamSystem.update(w, 0.1);
    expect(w.run.arsenal.beam).toMatchObject({ status: 'cooldown', powerDown: 1, dual: true });
    const initial = beamSegments(w);
    expect(initial).toHaveLength(2);
    const initialAngles = initial.map(s => Math.atan2(s.to.y - s.from.y, s.to.x - s.from.x));
    noseBeamSystem.update(w, 0.5);
    expect(target.hp).toBe(targetHp);
    expect(w.run.arsenal.energy).toBeGreaterThanOrEqual(energyBeforePowerDown);
    const halfway = beamSegments(w);
    const halfwayAngles = halfway.map(s => Math.atan2(s.to.y - s.from.y, s.to.x - s.from.x));
    const [initialLeft, initialRight] = initialAngles;
    const [halfwayLeft, halfwayRight] = halfwayAngles;
    if (initialLeft === undefined || initialRight === undefined || halfwayLeft === undefined || halfwayRight === undefined) {
      throw new Error('Expected both wing-beam sweep angles');
    }
    // The beams turn on the wing tips; they never leave them.
    expect(initial.map((s) => s.from)).toEqual(shipAppearanceConfig.mounts.retro.modules.wingTipLasers
      .map((mount) => shipMountToArena(w.player.pos, w.player.facing, w.config.rules.player.size, mount)));
    expect(halfway.map((s) => s.from)).toEqual(initial.map((s) => s.from));
    const delta = 50 * Math.PI / 180;
    expect(halfwayLeft - initialLeft).toBeCloseTo(-delta);
    expect(halfwayRight - initialRight).toBeCloseTo(delta);
    expect(halfway.every(s => s.opacity === 0.5)).toBe(true);
    const reduced = beamSegments(w, true);
    const reducedAngles = reduced.map(s => Math.atan2(s.to.y - s.from.y, s.to.x - s.from.x));
    const [reducedLeft, reducedRight] = reducedAngles;
    if (reducedLeft === undefined || reducedRight === undefined) throw new Error('Expected both reduced-motion wing beams');
    expect(reducedLeft).toBeCloseTo(w.player.facing);
    expect(reducedRight).toBeCloseTo(w.player.facing);
    expect(reduced.every(s => s.opacity === 0.5)).toBe(true);
    noseBeamSystem.update(w, 0.5);
    expect(w.run.arsenal.beam).toMatchObject({ powerDown: 0, dual: false });
    expect(beamSegments(w)).toHaveLength(0);
  });

  it('cancels the post-fire sweep when the beam state is reset', () => {
    const w = endlessWorld();
    recordUse(w, 'beamEnergy', beamRules.stats.damagePerSecond.milestone);
    hold(w, true);
    noseBeamSystem.update(w, 0);
    hold(w, false);
    noseBeamSystem.update(w, 0.1);
    expect(w.run.arsenal.beam.powerDown).toBe(1);
    resetBeam(w.run.arsenal.beam);
    expect(w.run.arsenal.beam).toMatchObject({ status: 'ready', timer: 0, dual: false, powerDown: 0 });
    expect(beamSegments(w)).toHaveLength(0);
  });

  it('does not run the rear sweep before the rank-10 milestone', () => {
    const w = endlessWorld();
    recordUse(w, 'beamEnergy', (beamRules.stats.damagePerSecond.milestone * 8) / 10);
    hold(w, true);
    noseBeamSystem.update(w, 0);
    hold(w, false);
    noseBeamSystem.update(w, 0.1);
    expect(w.run.arsenal.beam.powerDown).toBe(0);
    expect(beamSegments(w)).toHaveLength(0);
  });

  it('stops at the first enemy, then advances after the beam destroys that blocker', () => {
    const w = endlessWorld();
    const near = enemyAhead(w, 90);
    const far = enemyAhead(w, 150);
    near.hp = 0.01;
    const farHp = far.hp;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.3);
    expect(near.dead).toBe(true);
    expect(far.hp).toBe(farHp);
    noseBeamSystem.update(w, 0.1);
    expect(far.hp).toBeLessThan(farHp);
  });

  it('selects the nearest target across enemy and boss types, then advances after enemy destruction', () => {
    const w = endlessWorld();
    const near = enemyAhead(w, 80);
    const boss = bossAhead(w, 145);
    const bossHp = boss.hp;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.3);

    expect(near.hp).toBeLessThan(near.def.hp);
    expect(boss.hp).toBe(bossHp);

    near.dead = true;
    noseBeamSystem.update(w, 0.3);
    expect(boss.hp).toBeLessThan(bossHp);
  });

  it('advances past a boss blocker after the boss death lifecycle marks it dead', () => {
    const w = endlessWorld();
    w.flow.phase = 'bossFight';
    const boss = bossAhead(w, 80);
    const enemy = enemyAhead(w, 170);
    boss.hp = 0.01;
    const enemyHp = enemy.hp;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.3);

    expect(boss.hp).toBe(0);
    expect(boss.dead).toBe(false);
    expect(enemy.hp).toBe(enemyHp);

    bossSystem.update(w, 0);
    expect(boss.dead).toBe(true);
    noseBeamSystem.update(w, 0.1);
    expect(enemy.hp).toBeLessThan(enemyHp);
  });

  it('keeps a live environmental hazard ahead of a boss as the blocker, then applies vulnerable boss damage after removal', () => {
    const baseline = endlessWorld();
    const baselineBoss = bossAhead(baseline, 150);
    hold(baseline, true);
    noseBeamSystem.update(baseline, 0);
    noseBeamSystem.update(baseline, 0.3);
    const hpAfterFirstTick = baselineBoss.hp;
    noseBeamSystem.update(baseline, 0.3);
    const normalDamage = hpAfterFirstTick - baselineBoss.hp;
    expect(normalDamage).toBeGreaterThan(0);

    const blocked = endlessWorld();
    const boss = bossAhead(blocked, 150);
    const originalHp = boss.hp;
    const mount = shipAppearanceConfig.mounts.retro.modules.noseEmitter[0];
    if (mount === undefined) throw new Error('Configured nose beam mount is missing');
    const origin = shipMountToArena(blocked.player.pos, blocked.player.facing, blocked.config.rules.player.size, mount);
    const hazard = spawnHazard(blocked, {
      kind: 'laserLane',
      owner: 0,
      shape: {
        type: 'rect',
        x: origin.x + Math.cos(blocked.player.facing) * 90 - 10,
        y: origin.y + Math.sin(blocked.player.facing) * 90 - 10,
        w: 20,
        h: 20,
      },
      telegraph: 0,
      active: 5,
    });
    hold(blocked, true);
    noseBeamSystem.update(blocked, 0);
    noseBeamSystem.update(blocked, 0.3);
    expect(boss.hp).toBe(originalHp);

    hazard.dead = true;
    boss.vulnerable = 1;
    noseBeamSystem.update(blocked, 0.3);
    const vulnerableDamage = originalHp - boss.hp;
    expect(vulnerableDamage).toBeGreaterThan(normalDamage);
    expect(vulnerableDamage).toBeCloseTo(normalDamage * blocked.config.rules.bossRules.vulnerableMultiplier);
  });

  it('clips at a live environmental hazard shape', () => {
    const w = endlessWorld();
    const target = enemyAhead(w, 150);
    const p = w.player;
    const x = p.pos.x + Math.cos(p.facing) * 90;
    const y = p.pos.y + Math.sin(p.facing) * 90;
    spawnHazard(w, {
      kind: 'laserLane',
      owner: 0,
      shape: { type: 'rect', x: x - 12, y: y - 12, w: 24, h: 24 },
      telegraph: 0,
      active: 5,
    });
    const hp = target.hp;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.3);
    expect(target.hp).toBe(hp);
    const visible = beamSegments(w)[0];
    expect(visible).toBeDefined();
    if (visible === undefined) throw new Error('Expected the active beam segment');
    expect(Math.hypot(visible.to.x - visible.from.x, visible.to.y - visible.from.y)).toBeLessThan(150);
  });

  it('destroys enemy projectiles without allowing them to block targets behind', () => {
    const w = endlessWorld();
    const target = enemyAhead(w, 150);
    const p = w.player;
    const pos = { x: p.pos.x + Math.cos(p.facing) * 80, y: p.pos.y + Math.sin(p.facing) * 80 };
    const projectile = spawnProjectile(w, { kind: 'burst', pos, angle: p.facing, speed: 0, fromBoss: false });
    if (projectile === null) throw new Error('projectile spawn failed');
    const hp = target.hp;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.3);
    expect(projectile.dead).toBe(true);
    expect(target.hp).toBeLessThan(hp);
  });

  it('clips a live circular hazard at the exact beam-width-expanded entry point', () => {
    const w = endlessWorld();
    const target = enemyAhead(w, 150);
    const p = w.player;
    const mount = shipAppearanceConfig.mounts.retro.modules.noseEmitter[0];
    if (mount === undefined) throw new Error('Configured nose beam mount is missing');
    const origin = shipMountToArena(p.pos, p.facing, w.config.rules.player.size, mount);
    const direction = { x: Math.cos(p.facing), y: Math.sin(p.facing) };
    spawnHazard(w, {
      kind: 'blackHole',
      owner: 0,
      shape: {
        type: 'circle',
        x: origin.x + direction.x * 90,
        y: origin.y + direction.y * 90,
        r: 10,
      },
      telegraph: 0,
      active: 5,
    });
    const hp = target.hp;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.3);
    const visible = beamSegments(w)[0];
    if (visible === undefined) throw new Error('Expected the active beam segment');
    const length = Math.hypot(visible.to.x - visible.from.x, visible.to.y - visible.from.y);
    expect(length).toBeCloseTo(90 - 10 - visible.width / 2);
    expect(target.hp).toBe(hp);
  });

  it('clips a band hazard while preserving a target in its safe gap', () => {
    const blocked = endlessWorld();
    const blockedTarget = enemyAhead(blocked, 150);
    const p = blocked.player;
    const mount = shipAppearanceConfig.mounts.retro.modules.noseEmitter[0];
    if (mount === undefined) throw new Error('Configured nose beam mount is missing');
    const origin = shipMountToArena(p.pos, p.facing, blocked.config.rules.player.size, mount);
    spawnHazard(blocked, {
      kind: 'sweep',
      owner: 0,
      shape: { type: 'band', y: origin.y + Math.sin(p.facing) * 90, h: 30, gapX: 0, gapW: 10 },
      telegraph: 0,
      active: 5,
    });
    const blockedHp = blockedTarget.hp;
    hold(blocked, true);
    noseBeamSystem.update(blocked, 0);
    noseBeamSystem.update(blocked, 0.3);
    const clipped = beamSegments(blocked)[0];
    if (clipped === undefined) throw new Error('Expected the active beam segment');
    expect(Math.hypot(clipped.to.x - clipped.from.x, clipped.to.y - clipped.from.y)).toBeLessThan(150);
    expect(blockedTarget.hp).toBe(blockedHp);

    const safe = endlessWorld();
    const safeTarget = enemyAhead(safe, 120);
    const safeMount = shipAppearanceConfig.mounts.retro.modules.noseEmitter[0];
    if (safeMount === undefined) throw new Error('Configured nose beam mount is missing');
    const safeOrigin = shipMountToArena(safe.player.pos, safe.player.facing, safe.config.rules.player.size, safeMount);
    spawnHazard(safe, {
      kind: 'sweep',
      owner: 0,
      shape: {
        type: 'band',
        y: safeOrigin.y + Math.sin(safe.player.facing) * 90,
        h: 30,
        gapX: safeOrigin.x - 200,
        gapW: 400,
      },
      telegraph: 0,
      active: 5,
    });
    const safeHp = safeTarget.hp;
    hold(safe, true);
    noseBeamSystem.update(safe, 0);
    noseBeamSystem.update(safe, 0.3);
    expect(safeTarget.hp).toBeLessThan(safeHp);
  });

  it('ignores a telegraphing hazard, blocks when it becomes live, and resumes after expiry', () => {
    const w = endlessWorld();
    const target = enemyAhead(w, 250);
    const p = w.player;
    const mount = shipAppearanceConfig.mounts.retro.modules.noseEmitter[0];
    if (mount === undefined) throw new Error('Configured nose beam mount is missing');
    const origin = shipMountToArena(p.pos, p.facing, w.config.rules.player.size, mount);
    const hazard = spawnHazard(w, {
      kind: 'blackHole',
      owner: 0,
      shape: {
        type: 'circle',
        x: origin.x + Math.cos(p.facing) * 90,
        y: origin.y + Math.sin(p.facing) * 90,
        r: 10,
      },
      telegraph: 1,
      active: 5,
    });
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.3);
    const fullLength = Math.hypot(
      (beamSegments(w)[0]?.to.x ?? 0) - (beamSegments(w)[0]?.from.x ?? 0),
      (beamSegments(w)[0]?.to.y ?? 0) - (beamSegments(w)[0]?.from.y ?? 0),
    );
    expect(target.hp).toBe(target.def.hp);
    hazard.age = 1;
    noseBeamSystem.update(w, 0.01);
    const blocked = beamSegments(w)[0];
    if (blocked === undefined) throw new Error('Expected the active beam segment');
    const blockedLength = Math.hypot(blocked.to.x - blocked.from.x, blocked.to.y - blocked.from.y);
    expect(blockedLength).toBeLessThan(fullLength);
    const hpWhileBlocked = target.hp;
    hazard.age = 6;
    noseBeamSystem.update(w, 0.21);
    const expired = beamSegments(w)[0];
    if (expired === undefined) throw new Error('Expected the active beam segment');
    const expiredLength = Math.hypot(expired.to.x - expired.from.x, expired.to.y - expired.from.y);
    expect(expiredLength).toBeGreaterThan(blockedLength + 1);
    expect(target.hp).toBeLessThan(hpWhileBlocked);
  });


  it('clips to the nearest of multiple live environmental hazards, then advances when it expires', () => {
    const w = endlessWorld();
    const target = enemyAhead(w, 250);
    const p = w.player;
    const mount = shipAppearanceConfig.mounts.retro.modules.noseEmitter[0];
    if (mount === undefined) throw new Error('Configured nose beam mount is missing');
    const origin = shipMountToArena(p.pos, p.facing, w.config.rules.player.size, mount);
    const dx = Math.cos(p.facing);
    const dy = Math.sin(p.facing);
    const farther = spawnHazard(w, {
      kind: 'blackHole',
      owner: 0,
      shape: { type: 'circle', x: origin.x + dx * 130, y: origin.y + dy * 130, r: 10 },
      telegraph: 0,
      active: 5,
    });
    const nearer = spawnHazard(w, {
      kind: 'laserLane',
      owner: 0,
      shape: { type: 'rect', x: origin.x + dx * 80 - 8, y: origin.y + dy * 80 - 8, w: 16, h: 16 },
      telegraph: 0,
      active: 5,
    });
    const hp = target.hp;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.3);
    const first = beamSegments(w)[0];
    if (first === undefined) throw new Error('Expected the active beam segment');
    const firstLength = Math.hypot(first.to.x - first.from.x, first.to.y - first.from.y);
    expect(firstLength).toBeLessThan(80);
    expect(target.hp).toBe(hp);

    nearer.dead = true;
    noseBeamSystem.update(w, 0.01);
    const second = beamSegments(w)[0];
    if (second === undefined) throw new Error('Expected the active beam segment');
    const secondLength = Math.hypot(second.to.x - second.from.x, second.to.y - second.from.y);
    expect(secondLength).toBeGreaterThan(firstLength + 30);
    expect(secondLength).toBeLessThan(130);
    expect(target.hp).toBe(hp);

    farther.dead = true;
    // The target is deliberately behind the farther blocker; allow the beam
    // to extend to that distance after the final obstruction is removed.
    noseBeamSystem.update(w, 0.3);
    expect(target.hp).toBeLessThan(hp);
  });

  it('recomputes beam occlusion when a live hazard moves away from the beam path', () => {
    const w = endlessWorld();
    const target = enemyAhead(w, 180);
    const p = w.player;
    const mount = shipAppearanceConfig.mounts.retro.modules.noseEmitter[0];
    if (mount === undefined) throw new Error('Configured nose beam mount is missing');
    const origin = shipMountToArena(p.pos, p.facing, w.config.rules.player.size, mount);
    const hazard = spawnHazard(w, {
      kind: 'blackHole',
      owner: 0,
      shape: {
        type: 'circle',
        x: origin.x + Math.cos(p.facing) * 90,
        y: origin.y + Math.sin(p.facing) * 90,
        r: 10,
      },
      telegraph: 0,
      active: 5,
    });
    const hp = target.hp;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.3);
    const blocked = beamSegments(w)[0];
    if (blocked === undefined) throw new Error('Expected the active beam segment');
    const blockedLength = Math.hypot(blocked.to.x - blocked.from.x, blocked.to.y - blocked.from.y);
    expect(target.hp).toBe(hp);

    hazard.shape = {
      type: 'circle',
      x: origin.x - Math.sin(p.facing) * 90,
      y: origin.y + Math.cos(p.facing) * 90,
      r: 10,
    };
    noseBeamSystem.update(w, 0.1);
    const unblocked = beamSegments(w)[0];
    if (unblocked === undefined) throw new Error('Expected the active beam segment');
    const unblockedLength = Math.hypot(unblocked.to.x - unblocked.from.x, unblocked.to.y - unblocked.from.y);
    expect(unblockedLength).toBeGreaterThan(blockedLength + 30);
    expect(target.hp).toBeLessThan(hp);
  });

  it('destroys a fast projectile that crosses the growing beam between ticks', () => {
    const w = endlessWorld();
    w.player.facing = 0;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.1);
    const beam = beamSegments(w)[0];
    if (beam === undefined) throw new Error('Expected the active nose beam');
    const crossing = { x: beam.from.x + 40, y: beam.from.y };
    const projectile = spawnProjectile(w, {
      kind: 'burst',
      pos: { x: crossing.x, y: crossing.y - 10 },
      angle: Math.PI / 2,
      speed: 0,
      fromBoss: false,
    });
    if (projectile === null) throw new Error('projectile spawn failed');
    projectile.prev = { x: crossing.x, y: crossing.y + 10 };
    projectile.pos = { x: crossing.x, y: crossing.y - 10 };
    noseBeamSystem.update(w, 0.1);
    expect(projectile.dead).toBe(true);
  });

  it('does not destroy a projectile that crosses before the extending beam reaches it', () => {
    const w = endlessWorld();
    w.player.facing = 0;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.1);
    const beam = beamSegments(w)[0];
    if (beam === undefined) throw new Error('Expected the active nose beam');
    const crossing = { x: beam.from.x + 110, y: beam.from.y };
    const projectile = spawnProjectile(w, {
      kind: 'burst',
      pos: { x: crossing.x, y: crossing.y - 20 },
      angle: Math.PI / 2,
      speed: 0,
      fromBoss: false,
    });
    if (projectile === null) throw new Error('projectile spawn failed');
    // Cross the beam axis early in the tick, while the extending beam is
    // still well short of this point; then continue far enough away that the
    // later beam growth cannot catch the projectile.
    projectile.prev = { x: crossing.x, y: crossing.y + 10 };
    projectile.pos = { x: crossing.x, y: crossing.y - 190 };
    noseBeamSystem.update(w, 0.1);
    expect(projectile.dead).toBe(false);
  });

  it('limits energy draw and damage to the remaining beam duration', () => {
    const w = endlessWorld();
    const target = enemyAhead(w, 150);
    const beam = w.run.arsenal.beam;
    const duration = beamStats(w).duration;
    const damagePerSecond = beamStats(w).damagePerSecond;
    const energyUse = beamStats(w).energyUse;
    beam.status = 'firing';
    beam.timer = duration - 0.05;
    beam.dual = false;
    beam.previousSegments = [];
    hold(w, true);

    const energyBefore = w.run.arsenal.energy;
    const hpBefore = target.hp;
    noseBeamSystem.update(w, 0.2);

    expect(beam.status).not.toBe('firing');
    expect(energyBefore - w.run.arsenal.energy).toBeCloseTo(energyUse * 0.05);
    expect(hpBefore - target.hp).toBeCloseTo(damagePerSecond * 0.05);
  });

  it('does not clear a projectile that crosses only after the cell is depleted mid-tick', () => {
    const w = endlessWorld();
    w.player.facing = 0;
    w.run.arsenal.energy = 0.5;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    const beam = beamSegments(w)[0];
    if (beam === undefined) throw new Error('Expected the active nose beam');
    const crossing = { x: beam.from.x + 20, y: beam.from.y };
    const projectile = spawnProjectile(w, {
      kind: 'burst',
      pos: { x: crossing.x, y: crossing.y - 10 },
      angle: Math.PI / 2,
      speed: 0,
      fromBoss: false,
    });
    if (projectile === null) throw new Error('projectile spawn failed');
    // 0.5 energy funds only 0.05 s of this 0.3 s tick. The projectile
    // crosses the beam line near the end of the tick, after the beam stops.
    projectile.prev = { x: crossing.x, y: crossing.y + 190 };
    projectile.pos = { x: crossing.x, y: crossing.y - 10 };
    noseBeamSystem.update(w, 0.3);
    expect(w.run.arsenal.energy).toBe(0);
    expect(projectile.dead).toBe(false);
    const fundedBeam = beamSegments(w)[0];
    if (fundedBeam === undefined) throw new Error('Expected the funded beam segment');
    expect(Math.hypot(fundedBeam.to.x - fundedBeam.from.x, fundedBeam.to.y - fundedBeam.from.y)).toBeCloseTo(beamStats(w).reachSpeed * 0.05);
  });

  it('sweeps projectile contact across a rotating and moving beam mount', () => {
    const w = endlessWorld();
    w.player.facing = 0;
    hold(w, true);
    noseBeamSystem.update(w, 0);
    noseBeamSystem.update(w, 0.1);
    const mount = shipAppearanceConfig.mounts.retro.modules.noseEmitter[0];
    if (mount === undefined) throw new Error('Configured nose beam mount is missing');
    const halfwayOrigin = shipMountToArena(w.player.pos, Math.PI / 4, w.config.rules.player.size, mount);
    const projectilePos = {
      x: halfwayOrigin.x + Math.cos(Math.PI / 4) * 25,
      y: halfwayOrigin.y + Math.sin(Math.PI / 4) * 25,
    };
    const projectile = spawnProjectile(w, {
      kind: 'burst',
      pos: projectilePos,
      angle: 0,
      speed: 0,
      fromBoss: false,
    });
    if (projectile === null) throw new Error('projectile spawn failed');
    projectile.prev = { ...projectilePos };
    w.player.pos = { x: w.player.pos.x + 8, y: w.player.pos.y - 5 };
    w.player.facing = Math.PI / 2;
    noseBeamSystem.update(w, 0.1);
    expect(projectile.dead).toBe(true);
  });

});
