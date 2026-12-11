/**
 * StarBlaster unlock roll (design Section 3.2). On each normal campaign
 * level of the unlock window, until the gun is collected, one roll decides
 * whether the StarBlaster pickup appears this level; the chance rises
 * linearly from `startChance` to 1 on the window's last level. A pickup
 * that expires uncollected is rolled for again on the next level.
 */
import type { World } from '../world/types.ts';

/** The chance on `level`: 0 outside the unlock window. */
export function unlockChance(world: World, level: number): number {
  const u = world.config.arsenal.starBlaster.unlock;
  if (level < u.fromLevel || level > u.toLevel) return 0;
  return u.startChance + ((1 - u.startChance) * (level - u.fromLevel)) / (u.toLevel - u.fromLevel);
}

const rollsHere = (world: World): boolean =>
  !world.run.arsenal.blaster && world.run.mode === 'campaign' && world.run.plan.kind === 'normal';

/** Advance by `dt` seconds of active play; `spawn` places the pickup when due. */
export function updateBlasterUnlock(world: World, dt: number, spawn: () => void): void {
  if (!rollsHere(world)) return;
  const a = world.run.arsenal;
  const level = world.run.level;
  if (a.unlockRolled !== level) {
    a.unlockRolled = level;
    const [min, max] = world.config.arsenal.starBlaster.unlock.appearAfter;
    const chance = unlockChance(world, level);
    a.unlockTimer = chance > 0 && world.rng.chance(chance) ? world.rng.range(min, max) : null;
  }
  if (a.unlockTimer === null) return;
  a.unlockTimer -= dt;
  if (a.unlockTimer <= 0) {
    a.unlockTimer = null;
    spawn();
  }
}
