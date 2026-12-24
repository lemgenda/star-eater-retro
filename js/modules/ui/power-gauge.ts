/**
 * How full a power's round gauge is, from 0 to 1. The gauge fills while the
 * power cools down and stays full while it is ready. An active Shield empties
 * it as its time runs out; an Ion Pulse empties it at once.
 */
import { ionPulseStats } from '../powerups/power-stats.ts';
import { shieldStats } from '../powerups/powerup-system.ts';
import type { World } from '../world/types.ts';

const share = (part: number, whole: number): number => Math.min(1, Math.max(0, part / whole));

export function powerCharge(world: World, id: 'shield' | 'ionPulse'): number {
  const { status, remaining } = world.powers[id];
  switch (status) {
    case 'locked':
      return 0;
    case 'ready':
      return 1;
    case 'active':
      return id === 'shield' ? share(remaining, shieldStats(world).duration) : 0;
    case 'cooldown':
      return 1 - share(remaining, (id === 'shield' ? shieldStats(world) : ionPulseStats(world)).cooldown);
  }
}
