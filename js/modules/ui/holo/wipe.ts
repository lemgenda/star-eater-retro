/** A finger that wipes sideways, for windows and pages that turn cards. */

/** A wipe goes at least this far, in pixels, and twice as far sideways as up or down. */
const REACH = 50;
const SLOPE = 2;
/** What a finger moves or marks itself. */
const OWN = 'input:not([type="checkbox"], [type="radio"]), textarea, select';

export type Way = 1 | -1;

/** To the next page (1), the one before (-1), or no wipe. */
export function wipe(dx: number, dy: number): Way | null {
  if (Math.abs(dx) < REACH || Math.abs(dx) < SLOPE * Math.abs(dy)) return null;
  return dx < 0 ? 1 : -1;
}

/** Calls `turn` for each wipe of one finger over `area`. */
export function onWipe(area: HTMLElement, turn: (by: Way) => void): void {
  let from: Touch | null = null;
  area.addEventListener('touchstart', ({ target, touches }) => {
    const own = target instanceof Element && target.closest(OWN) !== null;
    from = touches.length === 1 && !own ? touches[0] ?? null : null;
  }, { passive: true });
  area.addEventListener('touchend', ({ changedTouches }) => {
    const [to] = changedTouches;
    if (from === null || to === undefined) return;
    const by = wipe(to.clientX - from.clientX, to.clientY - from.clientY);
    from = null;
    if (by !== null) turn(by);
  }, { passive: true });
}
