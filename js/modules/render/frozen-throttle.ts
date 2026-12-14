/**
 * Redraw pacing while the arena is frozen (title, paused, game over,
 * dialogs): nothing moves, so the frame is drawn when it freezes and then
 * at most every `FROZEN_REDRAW_MS`, which still picks up art that finishes
 * loading and a changed ship colour. A resized canvas is drawn at once.
 * While playing, every frame is drawn (Stage 12: no idle work).
 */
export const FROZEN_REDRAW_MS = 250;

export class FrozenThrottle {
  #last = Number.NEGATIVE_INFINITY;
  #wasFrozen = false;

  /** Whether to draw this frame, at `now` ms. `dirty` forces a draw (the canvas was cleared). */
  due(now: number, frozen: boolean, dirty: boolean): boolean {
    const entering = frozen && !this.#wasFrozen;
    this.#wasFrozen = frozen;
    if (!frozen || entering || dirty || now - this.#last >= FROZEN_REDRAW_MS) {
      this.#last = now;
      return true;
    }
    return false;
  }
}
