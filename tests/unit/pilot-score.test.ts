import { describe, expect, it } from 'vitest';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { collectableSystem } from '../../js/modules/collectables/collectable-system.ts';
import type { CollectableKind } from '../../js/modules/config/schemas.ts';
import { levelForm, pilotScore, recordLevel } from '../../js/modules/endless/pilot-score.ts';
import { takeDamage } from '../../js/modules/endless/endless-damage.ts';
import { captureRun, restoreRun, runSnapshotSchema } from '../../js/modules/saves/run-snapshot.ts';
import { EMPTY_HANGAR } from '../../js/modules/mastery/mastery-tracker.ts';
import type { FlightLog, World } from '../../js/modules/world/types.ts';
import { newFlightLog } from '../../js/modules/world/world.ts';
import { botInput } from '../../tooling/bot-pilot.ts';
import { config, newWorld, run } from '../helpers/world.ts';

const rules = config().difficulty.pilot;
const log = (part: Partial<FlightLog>): FlightLog => ({ ...newFlightLog(), ...part });
const GOOD = log({ shots: 40, hits: 30, kills: 20 });
const BAD = log({ shots: 40, hits: 4, kills: 3, hullLost: 0.9 });

function playLevels(world: World, level: FlightLog, times: number): void {
  for (let i = 0; i < times; i++) {
    world.run.pilot.log = { ...level };
    recordLevel(world);
  }
}

describe('score of the player', () => {
  it('rates a clean level high and a costly one low', () => {
    expect(levelForm(rules, GOOD)).toBeCloseTo(1);
    expect(levelForm(rules, BAD)).toBeLessThan(0.3);
  });

  it('leaves out what a level gave no chance to show', () => {
    expect(levelForm(rules, log({}))).toBe(1);
    expect(levelForm(rules, log({ hullLost: 0.5 }))).toBeLessThan(0.5);
  });

  it('reads the accuracy of a beam from its time on a target', () => {
    const steady = levelForm(rules, log({ beamTime: 10, beamOnTarget: 6, kills: 5 }));
    const wild = levelForm(rules, log({ beamTime: 10, beamOnTarget: 1, kills: 5 }));
    expect(steady).toBeCloseTo(1);
    expect(wild).toBeLessThan(0.8);
  });

  it('starts in the middle and lets the last three levels count most', () => {
    const world = newWorld({ mode: 'endless' });
    expect(world.run.pilot.form).toBe(rules.start);
    playLevels(world, GOOD, 12);
    expect(world.run.pilot.form).toBeGreaterThan(0.95);
    playLevels(world, BAD, 3);
    expect(world.run.pilot.form).toBeLessThan(0.5);
  });

  it('rises with the level reached and with the ship', () => {
    const early = pilotScore(newWorld({ mode: 'endless', startLevel: 76 }));
    const late = newWorld({ mode: 'endless', startLevel: 130 });
    const before = pilotScore(late);
    expect(before).toBeGreaterThan(early);
    late.run.components.armourPlating = config().endless.components.armourPlating.steps;
    expect(pilotScore(late)).toBeGreaterThan(before);
  });

  it('counts hull lost in whole hulls', () => {
    const world = newWorld({ mode: 'endless' });
    takeDamage(world, 'projectile', 25);
    expect(world.run.pilot.log.hullLost).toBeCloseTo(0.25);
  });

  it('counts shots, hits and kills in play, the same for the same seed', () => {
    const [a, b] = [newWorld({ mode: 'endless', invincible: true, seed: 5 }), newWorld({ mode: 'endless', invincible: true, seed: 5 })];
    run(a, 40, botInput);
    run(b, 40, botInput);
    expect(a.run.pilot).toEqual(b.run.pilot);
    expect(a.run.pilot.log.shots + (a.run.pilot.form === rules.start ? 0 : 1)).toBeGreaterThan(0);
    expect(a.run.pilot.log.hits).toBeLessThanOrEqual(a.run.pilot.log.shots);
  });

  it('counts the useful items picked up a little', () => {
    const all = levelForm(rules, { ...GOOD, picked: 4 }) ?? 0;
    const none = levelForm(rules, { ...GOOD, missed: 4 }) ?? 0;
    expect(all).toBeCloseTo(1);
    expect(all - none).toBeGreaterThan(0.1);
    expect(all - none).toBeLessThan(0.2);
  });

  it('judges only items the ship can use', () => {
    const world = newWorld({ mode: 'endless', invincible: true });
    const pickedAndMissed = (kind: CollectableKind): [number, number] => {
      world.run.pilot.log = newFlightLog();
      collect(world, spawnCollectable(world, kind, world.player.pos));
      const picked = world.run.pilot.log.picked;
      spawnCollectable(world, kind, { x: 20, y: 20 }, { life: 0.01 });
      collectableSystem.update(world, 0.02);
      return [picked, world.run.pilot.log.missed];
    };
    world.run.arsenal.bullets = world.run.arsenal.capacity;
    expect(pickedAndMissed('bullet')).toEqual([0, 0]);
    expect(pickedAndMissed('weldingSet')).toEqual([0, 0]);
    expect(pickedAndMissed('azureBomb')).toEqual([0, 0]);
    world.run.arsenal.bullets = 0;
    expect(pickedAndMissed('bullet')).toEqual([1, 1]);
    expect(pickedAndMissed('greenStar')).toEqual([1, 1]);
    world.run.components.armourPlating = config().endless.components.armourPlating.steps;
    expect(pickedAndMissed('armourPlate')).toEqual([0, 0]);
  });

  it('does not count what the end of a level sweeps in', () => {
    const world = newWorld({ mode: 'endless' });
    collect(world, spawnCollectable(world, 'greenStar', world.player.pos), true);
    expect(world.run.pilot.log.picked).toBe(0);
  });

  it('is not judged in the campaign', () => {
    const world = newWorld({ mode: 'campaign' });
    playLevels(world, BAD, 1);
    expect(world.run.pilot.form).toBe(rules.start);
    expect(world.run.pilot.log).toEqual(newFlightLog());
  });

  it('is saved with the run, and an older save starts in the middle', () => {
    const world = newWorld({ mode: 'endless' });
    playLevels(world, GOOD, 5);
    const snap = runSnapshotSchema.parse(captureRun(world));
    const opts = { seed: 1, options: { disableInversion: false, invincible: false, warp: false, killerRam: false }, hangar: EMPTY_HANGAR };
    expect(restoreRun(config(), snap, opts).run.pilot.form).toBeCloseTo(world.run.pilot.form);
    const { form, ...old } = snap;
    expect(form).toBeDefined();
    expect(restoreRun(config(), old, opts).run.pilot.form).toBe(rules.start);
  });
});
