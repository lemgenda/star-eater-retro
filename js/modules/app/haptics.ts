/**
 * Vibration on phones: a strong one for a lost life or a destroyed hull, a
 * short one for damage, a double one when the hull falls to a quarter, and a
 * light one when the Ion Pulse is ready again. Devices without a motor, and
 * iPhones, ignore it.
 */
import type { EventBus } from '../core/event-bus.ts';
import type { GameEvents } from '../world/events.ts';
import type { World } from '../world/types.ts';

/** Milliseconds of vibration and pause, in turn. */
export type Vibrate = (pattern: number[]) => void;

const LOST = [90, 50, 90];
const DAMAGED = [25];
const LOW_HULL = [40, 60, 40];
const READY = [15];
const LOW_HULL_SHARE = 0.25;

export const deviceVibrate: Vibrate = (pattern) => {
  if ('vibrate' in navigator) navigator.vibrate(pattern);
};

export function connectHaptics(events: EventBus<GameEvents>, world: World, vibrate: Vibrate): () => void {
  let cooling = false;
  const offs = [
    events.on('player:hit', () => {
      vibrate(LOST);
    }),
    events.on('player:damaged', (e) => {
      const low = (world.player.health?.hullMax ?? 0) * LOW_HULL_SHARE;
      const crossed = e.hull > 0 && e.hull <= low && e.hull + e.amount > low;
      vibrate(crossed ? LOW_HULL : DAMAGED);
    }),
    events.on('powerup:changed', (e) => {
      if (e.id !== 'ionPulse') return;
      if (e.status === 'ready' && cooling) vibrate(READY);
      cooling = e.status === 'cooldown';
    }),
  ];
  return () => {
    for (const off of offs) off();
  };
}
