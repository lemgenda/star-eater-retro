import { describe, expect, it } from 'vitest';
import { STEP } from '../../js/modules/core/game-loop.ts';
import { spawnCollectable, collect } from '../../js/modules/collectables/collectable-effects.ts';
import { isEligible } from '../../js/modules/collectables/spawn-table.ts';
import { spawnItem } from '../../js/modules/collectables/spawn-item.ts';
import { killEnemy } from '../../js/modules/combat/damage.ts';
import { COMPONENT_IDS } from '../../js/modules/config/endless-schema.ts';
import { takeDamage } from '../../js/modules/endless/endless-damage.ts';
import { applySantaSeason } from '../../js/modules/santa/santa-ship.ts';
import type { SantaEntry } from '../../js/modules/santa/santa-season.ts';
import { captureRun, restoreRun, runSnapshotSchema } from '../../js/modules/saves/run-snapshot.ts';
import { startRun, stepWorld } from '../../js/modules/simulation/simulation.ts';
import { blasterStats } from '../../js/modules/weapons/weapon-stats.ts';
import { hasNoseBeam } from '../../js/modules/weapons/nose-beam.ts';
import { NO_INPUT, type World } from '../../js/modules/world/types.ts';
import { EMPTY_HANGAR } from '../../js/modules/mastery/mastery-tracker.ts';
import { config, newWorld, run, runUntil } from '../helpers/world.ts';

const entry = (over: Partial<SantaEntry> = {}): SantaEntry => ({ skill: 5, presentRarity: 2, nickTokenRarity: 7, lives: 3, presents: 0, ...over });

const santaRun = (over: Partial<SantaEntry> = {}): World =>
  startRun(config(), { seed: 7, mode: 'endless', assist: false, bonusPerk: false, santa: entry(over) });

const active = (world: World): World => {
  runUntil(world, (w) => w.flow.phase === 'active', 10);
  return world;
};

const pick = (world: World, kind: Parameters<typeof spawnCollectable>[1]): void => {
  collect(world, spawnCollectable(world, kind, world.player.pos));
  world.events.flush();
};

describe('the Santa ship', () => {
  it('has every part at its maximum on a level 10 day and a tenth of it on a level 1 day', () => {
    const parts = config().endless.components;
    const full = santaRun({ skill: 10 });
    const low = santaRun({ skill: 1 });
    for (const id of COMPONENT_IDS) {
      expect(full.run.components[id], id).toBe(parts[id].steps);
      expect(low.run.components[id], id).toBe(Math.round(parts[id].steps / 10));
    }
    expect(full.player.health?.hull).toBe(1000);
    expect(full.player.health?.shield).toBe(full.player.health?.shieldMax);
    expect(blasterStats(full).damage).toBe(config().arsenal.starBlaster.stats.damage.best);
    expect(blasterStats(low).damage).toBeLessThan(blasterStats(full).damage);
  });

  it('flies at most half as fast again as a new ship, whatever the skill of the day', () => {
    const top = (world: World): number => {
      let fastest = 0;
      run(world, 1, () => {
        fastest = Math.max(fastest, Math.hypot(world.player.vel.x, world.player.vel.y));
        return { ...NO_INPUT, moveX: 1 };
      });
      return fastest;
    };
    const { maxSpeed } = config().rules.player;
    for (const skill of [5, 10]) {
      const world = active(santaRun({ skill }));
      world.player.pos = { x: 100, y: 360 };
      const speed = top(world);
      expect(speed).toBeGreaterThan(maxSpeed);
      expect(speed).toBeLessThanOrEqual(maxSpeed * 1.5 + 1e-6);
    }
  });

  it('carries the Nose Beam from the skill level that unlocks it in Survival', () => {
    expect(hasNoseBeam(santaRun({ skill: 4 }))).toBe(false);
    expect(hasNoseBeam(santaRun({ skill: 5 }))).toBe(true);
  });

  it('counts only real use toward badges', () => {
    const world = active(santaRun({ skill: 10 }));
    run(world, 1, () => ({ ...NO_INPUT, fireHeld: true }));
    expect(world.run.arsenal.shotsFired).toBeGreaterThan(0);
    expect(world.run.mastery.counters.blasterShots).toBe(world.run.arsenal.shotsFired);
    expect([...world.run.mastery.badges]).toEqual([]);
  });

  it('never runs out of bullets', () => {
    const world = active(santaRun());
    run(world, 2, () => ({ ...NO_INPUT, fireHeld: true }));
    expect(world.run.arsenal.shotsFired).toBeGreaterThan(1);
    expect(world.run.arsenal.bullets).toBe(world.run.arsenal.capacity);
  });

  it('is refitted when the skill of the day changes, and left alone otherwise', () => {
    const world = active(santaRun({ skill: 5 }));
    const pool = world.player.health;
    if (pool === null) throw new Error('no hull');
    pool.hull = 10;
    applySantaSeason(world, { skill: 5, presentRarity: 1, nickTokenRarity: null });
    expect(world.player.health?.hull).toBe(10);
    expect(spawnItem(world, 'present')?.rarity).toBe(1);
    applySantaSeason(world, { skill: 6, presentRarity: 1, nickTokenRarity: null });
    expect(world.player.health?.hullMax).toBe(640);
    expect(world.player.health?.hull).toBe(640);
  });
});

describe('lives', () => {
  it('start the level over with a whole ship while lives are left', () => {
    const world = active(santaRun());
    const hits: number[] = [];
    world.events.on('player:hit', (e) => {
      expect(e.hullDestroyed).toBe(false);
      hits.push(e.livesLeft);
    });
    const { level } = world.run;
    const mission = world.run.plan.mission?.id;
    takeDamage(world, 'projectile', 99_999);
    stepWorld(world, NO_INPUT, STEP);
    expect(hits).toEqual([2]);
    expect(world.player.lives).toBe(2);
    expect(world.run.level).toBe(level);
    expect(world.run.plan.mission?.id).toBe(mission);
    expect(world.flow.phase).toBe('intro');
    expect(world.player.health?.hull).toBe(world.player.health?.hullMax);
  });

  it('go one at a time, also when two shots land together', () => {
    const world = active(santaRun());
    takeDamage(world, 'projectile', 99_999);
    takeDamage(world, 'projectile', 99_999);
    stepWorld(world, NO_INPUT, STEP);
    expect(world.player.lives).toBe(2);
  });

  it('end the run with the last one, with no checkpoint to continue from', () => {
    const world = active(santaRun({ lives: 1 }));
    const over: boolean[] = [];
    world.events.on('game:over', (e) => {
      over.push(e.canContinue);
    });
    takeDamage(world, 'projectile', 99_999);
    stepWorld(world, NO_INPUT, STEP);
    expect(world.player.lives).toBe(0);
    expect(over).toEqual([false]);
  });

  it('grow with a Red Rocket, up to the maximum', () => {
    const world = active(santaRun({ lives: 8 }));
    expect(isEligible(world, 'redRocket')).toBe(true);
    pick(world, 'redRocket');
    expect(world.player.lives).toBe(9);
    expect(isEligible(world, 'redRocket')).toBe(false);
  });
});

describe('Presents', () => {
  it('are the whole score: one point each, nothing for kills', () => {
    const world = active(santaRun({ presents: 4 }));
    const foe = world.enemies[0];
    if (foe === undefined) throw new Error('no enemy');
    killEnemy(world, foe, 'starBlaster');
    pick(world, 'greenStar');
    expect(world.run.score).toBe(4);
    pick(world, 'present');
    expect(world.run.score).toBe(5);
    expect(world.run.bestScore).toBe(5);
  });

  it('take their rarity from the season and stop without one', () => {
    expect(spawnItem(santaRun({ presentRarity: 4.5 }), 'present')?.rarity).toBe(4.5);
    expect(isEligible(active(santaRun({ presentRarity: null })), 'present')).toBe(false);
  });

  it('appear only in Santa Adventure, where upgrades do not', () => {
    const { santa, endless, campaign } = config().spawnTables;
    for (const table of [endless, campaign]) {
      expect(table.kinds).not.toContain('present');
      expect(table.kinds).not.toContain('nickToken');
    }
    const upgrades = ['alienLaser', ...Object.values(config().endless.components).map((c) => c.collectable)];
    for (const kind of upgrades) expect(santa.kinds, kind).not.toContain(kind);
    for (const kind of ['present', 'nickToken', 'redRocket', 'weldingSet', 'saveToken', 'loadToken']) expect(santa.kinds).toContain(kind);
  });

  it('come up in play', () => {
    const world = startRun(config(), {
      seed: 7,
      mode: 'endless',
      assist: false,
      bonusPerk: false,
      options: { disableInversion: false, invincible: true },
      santa: entry({ skill: 10, presentRarity: 1 }),
    });
    let seen = 0;
    world.events.on('collectable:spawned', (e) => {
      if (e.kind === 'present') seen += 1;
    });
    run(world, 180);
    expect(seen).toBeGreaterThan(1);
  });
});

describe('the nickname token', () => {
  it('is found once', () => {
    const world = active(santaRun());
    let told = 0;
    world.events.on('nickToken:collected', () => {
      told += 1;
    });
    expect(isEligible(world, 'nickToken')).toBe(true);
    pick(world, 'nickToken');
    expect(told).toBe(1);
    expect(isEligible(world, 'nickToken')).toBe(false);
  });
});

describe('a stored Santa run', () => {
  it('starts the wait for a Pilot Change Token again, as the server knows only this visit', () => {
    const world = active(santaRun());
    for (const kind of ['pilotToken', 'saveToken'] as const) world.run.spawnTable.clocks[kind] = { sinceSpawn: 400, misses: 0 };
    const back = restoreRun(config(), captureRun(world), { seed: 1, options: { disableInversion: false }, hangar: EMPTY_HANGAR, santa: entry() });
    expect(back.run.spawnTable.clocks.pilotToken?.sinceSpawn).toBe(0);
    expect(back.run.spawnTable.clocks.saveToken?.sinceSpawn).toBe(400);
  });

  it('goes on with the lives and Presents the server keeps', () => {
    const world = active(santaRun({ presents: 2 }));
    world.run.level = 80;
    const snapshot = runSnapshotSchema.parse(structuredClone(captureRun(world)));
    const back = restoreRun(config(), snapshot, {
      seed: 9,
      options: { disableInversion: false },
      hangar: EMPTY_HANGAR,
      santa: entry({ skill: 7, lives: 1, presents: 6 }),
    });
    expect(back.run.level).toBe(80);
    expect(back.player.lives).toBe(1);
    expect(back.run.score).toBe(6);
    expect(back.run.santa?.skill).toBe(7);
    expect(back.player.health?.hullMax).toBe(730);
    expect(back.run.spawnTable.clocks.present).toBeDefined();
  });

  it('leaves every other run without season values', () => {
    expect(newWorld({ mode: 'endless' }).run.santa).toBeNull();
    expect(newWorld().run.santa).toBeNull();
  });
});
