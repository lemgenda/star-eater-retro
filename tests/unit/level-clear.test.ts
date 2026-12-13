/**
 * What a clear does to pickups and the combo (docs/tracking/project-audit.md,
 * findings C-01 to C-04): nothing the player earned is lost to a level
 * change.
 */
import { describe, expect, it } from 'vitest';
import { spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { checkComboReward } from '../../js/modules/collectables/collectable-system.ts';
import type { CollectableKind } from '../../js/modules/config/schemas.ts';
import { STEP } from '../../js/modules/core/game-loop.ts';
import { stepWorld } from '../../js/modules/simulation/simulation.ts';
import { NO_INPUT, type World } from '../../js/modules/world/types.ts';
import { config, newWorld, runUntil } from '../helpers/world.ts';

const goal = config().rules.levelFlow.goal;
const purpleCombo = config().rules.collectables.purple.combo;

/** A world in active play on `level`, with no enemies to interfere. */
function activeWorld(level: number, mode: 'campaign' | 'endless' = 'campaign'): World {
  const w = newWorld({ startLevel: level, mode, invincible: true });
  runUntil(w, (x) => x.flow.phase === 'active' || x.flow.phase === 'bossFight', 10);
  w.enemies.length = 0;
  w.director.queue.length = 0;
  return w;
}

const far = (w: World) => ({ x: w.player.pos.x < 640 ? 1100 : 180, y: 600 });
const alive = (w: World, kind: CollectableKind): number => w.collectables.filter((c) => c.kind === kind && !c.dead).length;
const step = (w: World): void => {
  stepWorld(w, NO_INPUT, STEP);
};

/** Reach the level goal with one Gold Star under the ship; returns once the clear begins. */
function finishLevel(w: World): void {
  w.run.progress = goal - 1;
  spawnCollectable(w, 'goldStar', { ...w.player.pos });
  runUntil(w, (x) => x.flow.phase === 'clear', 1);
}

describe('combo across a level change', () => {
  it('keeps the chain through the clear and the next intro', () => {
    const w = activeWorld(12);
    w.run.combo = 3;
    w.run.comboTimer = 1;
    finishLevel(w);
    expect(w.run.combo).toBe(4);
    runUntil(w, (x) => x.flow.phase === 'active', 10);
    expect(w.run.level).toBe(13);
    expect(w.run.combo).toBe(4);
  });
});

describe('Purple Star earned on the goal', () => {
  it('waits for the next level instead of dying in the clear', () => {
    const w = activeWorld(12);
    w.run.combo = purpleCombo - 1;
    w.run.comboTimer = 1;
    finishLevel(w);
    expect(w.run.purpleDue).toBe(1);
    runUntil(w, (x) => x.flow.phase === 'active', 10);
    step(w);
    expect(alive(w, 'purpleStar')).toBe(1);
    expect(w.run.purpleDue).toBe(0);
  });

  it('still appears at once when the goal is not reached', () => {
    const w = activeWorld(12);
    w.run.combo = purpleCombo;
    checkComboReward(w);
    expect(alive(w, 'purpleStar')).toBe(1);
    expect(w.run.purpleDue).toBe(0);
  });
});

describe('clear sweep', () => {
  it('collects the pickups left on the field and carries a Purple Star', () => {
    const w = activeWorld(13);
    const lives = w.player.lives;
    for (const kind of ['redRocket', 'blueStar', 'purpleStar', 'goldStar'] as const) spawnCollectable(w, kind, far(w));
    const swept: boolean[] = [];
    w.events.on('collectable:collected', (e) => {
      if (e.kind === 'redRocket' || e.kind === 'blueStar') swept.push(e.swept);
    });
    finishLevel(w);
    expect(swept).toEqual([true, true]);
    expect(w.player.lives).toBe(lives + 1);
    expect(w.player.starPower).toBeGreaterThan(0);
    expect(w.run.purpleDue).toBe(1);
    expect(w.collectables.every((c) => c.dead)).toBe(true);
  });

  it('collects an Endless upgrade when a sector clears', () => {
    const w = activeWorld(77, 'endless');
    const hull = w.player.health?.hullMax ?? 0;
    spawnCollectable(w, 'structuralElements', far(w));
    w.run.progress = 10_000;
    runUntil(w, (x) => x.flow.phase === 'clear', 1);
    expect(w.player.health?.hullMax).toBe(hull + config().endless.components.structuralIntegrity.step);
  });
});

describe('boss defeat drop', () => {
  it('leaves the spawn-table Red Rocket clock running and is collected at the end of the defeat', () => {
    const w = activeWorld(15);
    expect(w.flow.phase).toBe('bossFight');
    const clock = w.run.spawnTable.clocks.redRocket;
    if (clock === undefined) throw new Error('no Red Rocket clock');
    clock.sinceSpawn = 200;
    clock.misses = 3;
    const lives = w.player.lives;
    for (const boss of w.bosses) boss.hp = 0;
    step(w);
    expect(w.flow.phase).toBe('bossDefeat');
    expect(alive(w, 'redRocket')).toBe(1);
    expect(clock).toEqual({ sinceSpawn: 200, misses: 3 });
    runUntil(w, (x) => x.flow.phase !== 'bossDefeat', 10);
    expect(w.player.lives).toBe(lives + 1);
  });
});
