/** What the opening film and the scenes of the game have in common. */

/** A film that has not begun after this long is given up. */
export const START_LIMIT_MS = 2500;

const MODIFIERS: ReadonlySet<string> = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock']);

/** Any key skips a film, but not a shortcut of the browser or the system. */
export const isSkipKey = (event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>): boolean =>
  !MODIFIERS.has(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey;
