/**
 * The end of a won level. A level with a goal raises `level:cleared`; a boss
 * level ends with its last boss and raises only `boss:defeated`.
 */
import type { EventBus } from '../core/event-bus.ts';
import type { GameEvents } from '../world/events.ts';

/** Calls `listener` once for every level won; returns the way to stop. */
export function onLevelWon(events: EventBus<GameEvents>, listener: () => void): () => void {
  const offs = [
    events.on('level:cleared', listener),
    events.on('boss:defeated', (e) => {
      if (e.last) listener();
    }),
  ];
  return () => {
    for (const off of offs) off();
  };
}
