/** Score and combo bookkeeping (spec Section 6). */
import type { World } from '../world/types.ts';

/** Points play pays: none in Santa Adventure, whose score is the number of Presents. */
export const paid = (world: World, points: number): number => (world.run.santa === null ? points : 0);

export function addScore(world: World, delta: number): void {
  if (delta === 0) return;
  const run = world.run;
  run.score += Math.round(delta);
  run.bestScore = Math.max(run.bestScore, run.score);
  world.events.enqueue('score:changed', { score: run.score, delta: Math.round(delta) });
}

/** Register a combo pickup; returns the combo bonus earned. */
export function registerComboPickup(world: World): number {
  const run = world.run;
  const scoring = world.config.rules.scoring;
  run.combo += 1;
  run.comboTimer = world.config.rules.combo.window;
  world.events.enqueue('combo:changed', { combo: run.combo });
  return run.combo >= scoring.comboThreshold ? run.combo * scoring.comboMultiplier : 0;
}

export function breakCombo(world: World): void {
  if (world.run.combo === 0) return;
  world.run.combo = 0;
  world.run.comboTimer = 0;
  world.events.enqueue('combo:changed', { combo: 0 });
}

export function updateCombo(world: World, dt: number): void {
  if (world.run.combo === 0) return;
  world.run.comboTimer -= dt;
  if (world.run.comboTimer <= 0) breakCombo(world);
}

export const levelClearBonus = (world: World, level: number, noHit: boolean): number => {
  const s = world.config.rules.scoring;
  return paid(world, s.levelClearPerLevel * level + (noHit ? s.noHitPerLevel * level : 0));
};
