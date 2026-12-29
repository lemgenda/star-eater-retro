/** The ship level of beta testers in Survival: the choice, the ship, the run that counts for nothing, and its statistics. */
import { describe, expect, it, vi } from 'vitest';
import { OWN_SHIP, TEST_SHIP_MAX, TEST_SHIPS, testShipKey } from '../../shared/test-ships.ts';
import { statRate, statsReportSchema, type StatsReport } from '../../shared/stats-contract.ts';
import { GameSession } from '../../js/modules/app/game-session.ts';
import { TestShip } from '../../js/modules/app/test-ship.ts';
import { COMPONENT_IDS } from '../../js/modules/config/endless-schema.ts';
import { hangarForRun, loadEndlessRun, saveEndlessRun } from '../../js/modules/endless/endless-run.ts';
import { OfflineLeaderboard } from '../../js/modules/leaderboard/http-leaderboard.ts';
import { LeaderboardService } from '../../js/modules/leaderboard/leaderboard-service.ts';
import { recordUse } from '../../js/modules/mastery/mastery-tracker.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { captureRun } from '../../js/modules/saves/run-snapshot.ts';
import { startRun } from '../../js/modules/simulation/simulation.ts';
import { StatTracker } from '../../js/modules/stats/stat-tracker.ts';
import { blasterStats } from '../../js/modules/weapons/weapon-stats.ts';
import { NO_INPUT, type World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const fly = (testShip: number): World =>
  startRun(config(), { seed: 7, mode: 'endless', assist: false, bonusPerk: false, options: { disableInversion: false }, testShip });

describe('the choice', () => {
  it('goes from the own ship to level 1 and stops at both ends', () => {
    const ship = new TestShip(() => true);
    expect(ship.level).toBeNull();
    ship.step(1);
    expect(ship.level).toBe(1);
    ship.step(-1);
    expect(ship.level).toBe(1);
    for (let i = 0; i < 20; i++) ship.step(1);
    expect(ship.level).toBe(TEST_SHIP_MAX);
    ship.own();
    expect(ship.level).toBeNull();
  });

  it('counts for nobody but testers', () => {
    let tester = true;
    const ship = new TestShip(() => tester);
    ship.step(1);
    tester = false;
    expect(ship.level).toBeNull();
  });
});

describe('the ship', () => {
  it('has every part and weapon at its level, filled up', () => {
    const { components } = config().endless;
    for (const level of [1, 5, TEST_SHIP_MAX]) {
      const world = fly(level);
      for (const id of COMPONENT_IDS) expect(world.run.components[id], id).toBe(Math.round((components[id].steps * level) / TEST_SHIP_MAX));
      expect(world.player.health?.hull).toBe(world.player.health?.hullMax);
      expect(world.run.arsenal.bullets).toBe(world.run.arsenal.capacity);
    }
    expect(blasterStats(fly(TEST_SHIP_MAX)).damage).toBe(config().arsenal.starBlaster.stats.damage.best);
    expect(blasterStats(fly(1)).damage).toBeLessThan(blasterStats(fly(5)).damage);
  });
});

describe('the run', () => {
  it('is a practice run that leaves the own run and the hangar as they are', async () => {
    const storage = new VersionedStorage(new MemoryStore());
    const own = captureRun(newWorld({ mode: 'endless' }));
    saveEndlessRun(storage, own);
    const hangar = hangarForRun(storage);
    const session = new GameSession(config(), new LeaderboardService(new OfflineLeaderboard(), storage), storage, {
      attach: () => () => undefined,
      gameOver: () => undefined,
      victory: () => undefined,
      perkOffer: () => undefined,
      bonusPerk: () => false,
    });
    await session.start({ mode: 'endless', assist: false, name: 'Tess', options: { disableInversion: false }, testShip: 6 });
    const { world } = session;
    if (world === null) throw new Error('expected a world');
    expect([session.practice, world.run.testShip, session.savePoint]).toEqual([true, 6, null]);
    recordUse(world, 'blasterShots', 500);
    world.events.enqueue('level:cleared', { level: world.run.level, noHit: true, bonus: 0 });
    session.step(NO_INPUT, 1 / 60);
    session.pause();
    session.quitToTitle();
    expect(loadEndlessRun(storage)).toEqual(own);
    expect(hangarForRun(storage)).toEqual(hangar);
  });
});

describe('the statistics', () => {
  const report = (world: World, tester: boolean): StatsReport => {
    const tracker = new StatTracker({ enabled: () => true, tester: () => tester, send: () => Promise.resolve([]), earned: vi.fn() }, crypto.randomUUID());
    const detach = tracker.attach(world);
    world.run.playTime += 90;
    world.events.emit('level:cleared', { level: world.run.level, noHit: true, bonus: 0 });
    world.events.emit('game:over', { score: 0, level: world.run.level, canContinue: false });
    const sent = tracker.takeReport();
    detach();
    if (sent === null) throw new Error('expected a report');
    return statsReportSchema.parse(sent);
  };

  it('count a test ship by its level and keep it out of the numbers of the player', () => {
    expect(report(fly(5), true)).toMatchObject({ activeS: 90, deltas: { 'testShip.5.runs': 1, 'testShip.5.playedS': 90, 'testShip.5.levels': 1, 'testShip.5.losses': 1 } });
    expect(Object.keys(report(fly(5), true).deltas).every((key) => key.startsWith('testShip.5.'))).toBe(true);
  });

  it('count the own ship of a tester in Survival beside the usual numbers, and nothing for others or in the campaign', () => {
    expect(report(newWorld({ mode: 'endless' }), true).deltas).toMatchObject({ [testShipKey(OWN_SHIP, 'levels')]: 1, 'sectors.cleared': 1 });
    for (const deltas of [report(newWorld({ mode: 'endless' }), false).deltas, report(newWorld(), true).deltas]) {
      expect(Object.keys(deltas).some((key) => key.startsWith('testShip'))).toBe(false);
    }
  });

  it('are accepted for every ship and no other', () => {
    for (const level of TEST_SHIPS) expect(statRate(testShipKey(level, 'levels'))).toBe(1);
    expect(statRate(testShipKey(TEST_SHIP_MAX + 1, 'levels'))).toBeNull();
  });
});
