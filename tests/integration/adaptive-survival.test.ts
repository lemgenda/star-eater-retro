import { describe, expect, it } from 'vitest';
import type { GameConfig } from '../../js/modules/config/game-config.ts';
import { enemyDef } from '../../js/modules/config/game-config.ts';
import { killEnemy } from '../../js/modules/combat/damage.ts';
import { threatPoints } from '../../js/modules/endless/kill-points.ts';
import { groupThreat } from '../../js/modules/endless/threat-budget.ts';
import { continueFromCheckpoint } from '../../js/modules/progression/level-flow.ts';
import { captureRun, restoreRun } from '../../js/modules/saves/run-snapshot.ts';
import { startRun, stepWorld } from '../../js/modules/simulation/simulation.ts';
import { NO_INPUT, type GameMode, type World } from '../../js/modules/world/types.ts';
import { botInput } from '../../tooling/bot-pilot.ts';
import { config, run, runUntil } from '../helpers/world.ts';

const active: GameConfig = { ...config(), difficulty: { ...config().difficulty, active: true } };
const off: GameConfig = { ...active, difficulty: { ...active.difficulty, active: false } };
const start = (level: number, seed = 5, cfg = active, mode: GameMode = 'endless'): World =>
  startRun(cfg, { seed, mode, assist: false, startLevel: level, options: { disableInversion: false, invincible: true, warp: false, killerRam: false } });
const planned = (w: World): number =>
  groupThreat(active, w.run.plan.population.flatMap((p) => Array.from({ length: p.count }, () => enemyDef(active, p.type))));
const alive = (w: World): number => w.enemies.filter((e) => !e.dead).length;

/** A "Kill 'em all" level with a full field and three quarters of its kills done. */
function nearlyWon(level: number): World {
  const w = Array.from({ length: 40 }, (_, seed) => start(level, seed)).find((x) => x.run.plan.mission?.id === 'killAll');
  if (w === undefined) throw new Error('No seed draws the mission');
  const goal = w.run.plan.mission?.goal ?? 0;
  runUntil(w, (x) => x.flow.phase === 'active' && x.director.queue.length === 0, 20);
  w.run.progress = Math.ceil(goal * 0.75);
  return w;
}

describe('Survival that follows the player', () => {
  it('is switched on for players', () => {
    expect(config().difficulty.active).toBe(true);
  });

  it('fits the first level of a run, and the level of a loaded one', () => {
    const w = start(76);
    expect(planned(w)).toBeLessThan(20);
    expect(planned(start(76, 5, off))).toBeGreaterThan(20);
    const weak = restoreRun(active, { ...captureRun(w), form: 0 }, { seed: 8, options: w.options, hangar: w.run.hangar });
    const strong = restoreRun(active, { ...captureRun(w), form: 1 }, { seed: 8, options: w.options, hangar: w.run.hangar });
    expect(planned(strong)).toBeGreaterThan(planned(weak));
  });

  it('begins easier for a player who has not finished the campaign', () => {
    const first = (bonusPerk: boolean, mode: GameMode = 'endless'): World =>
      startRun(active, { seed: 5, mode, assist: false, bonusPerk, options: { disableInversion: false, invincible: false, warp: false, killerRam: false } });
    const { start: usual, newcomerStart } = active.difficulty.pilot;
    expect(first(true).run.pilot.form).toBe(usual);
    expect(first(false).run.pilot.form).toBe(newcomerStart);
    expect(first(false).run.level).toBe(76);
    expect(planned(first(false))).toBeLessThan(planned(first(true)));
    // Who plays the campaign now enters Survival by finishing it.
    expect(first(false, 'campaign').run.pilot.form).toBe(usual);
  });

  it('leaves the campaign as it is', () => {
    expect(start(20, 3, active, 'campaign').run.plan).toEqual(start(20, 3, off, 'campaign').run.plan);
  });

  it('counts a lost level at once, so that the next try is planned with it', () => {
    const w = start(76);
    w.run.checkpoint = { level: 76, score: 0 };
    w.run.pilot.form = 0.8;
    w.run.pilot.log.hullLost = 1;
    w.flow.phase = 'gameOver';
    continueFromCheckpoint(w);
    expect(w.run.pilot.form).toBeLessThan(0.8);
    expect(w.run.pilot.log.hullLost).toBe(0);
  });

  it('pays for a kill by its threat', () => {
    const table = Object.fromEntries(active.enemiesByIndex.map((e) => [e.id, threatPoints(active, e)]));
    // Approved by the owner on 2026-12-28; beamShooter silver/pink updated with shorter beams (2026-12-30).
    expect(table).toEqual({
      'rammer.teal': 20, 'rammer.silver': 25, 'rammer.blue': 35, 'rammer.pink': 45,
      'shooter.teal': 20, 'shooter.silver': 30, 'shooter.blue': 40, 'shooter.pink': 60,
      'beamShooter.teal': 30, 'beamShooter.silver': 35, 'beamShooter.blue': 45, 'beamShooter.pink': 50,
      'destroyer.teal': 35, 'destroyer.silver': 40, 'destroyer.blue': 50, 'destroyer.pink': 60,
    });
  });

  it('sends reinforcements to a fast player; they do not return', () => {
    const w = nearlyWon(76);
    const calls: number[] = [];
    w.events.on('reinforcements:called', (e) => { calls.push(e.count); });
    const before = alive(w);
    run(w, 4);
    expect(calls).toHaveLength(1);
    expect(alive(w)).toBeGreaterThan(before);
    const extra = w.enemies.find((e) => !e.returns);
    if (extra === undefined) throw new Error('No extra ship on the field');
    w.director.queue.length = 0;
    killEnemy(w, extra, 'starBlaster');
    expect(w.director.queue).toEqual([]);
  });

  it('never has more ships on the field than the cap', () => {
    const w = nearlyWon(131);
    let called = false;
    w.events.on('reinforcements:called', () => { called = true; });
    for (let i = 0; i < 60 * 15; i++) {
      stepWorld(w, i < 120 ? NO_INPUT : botInput(w), 1 / 60);
      expect(alive(w)).toBeLessThanOrEqual(active.progression.endless.populationCap);
    }
    expect(called).toBe(true);
  });

  it('brings the escorts of a late boss into the fight, and counts the bosses only', () => {
    const w = start(180);
    expect(w.run.plan.bosses.length).toBeGreaterThan(0);
    runUntil(w, (x) => x.flow.phase === 'bossFight', 20);
    run(w, 5);
    expect(w.enemies.some((e) => !e.dead && !e.summoned)).toBe(true);
    expect(w.run.plan.mission).toEqual({ id: 'bosses', goal: w.run.plan.bosses.length });
  });
});
