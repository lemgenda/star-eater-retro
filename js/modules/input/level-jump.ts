/**
 * Typed level numbers for the admin level jump: digits collect into a
 * buffer; Enter, or a short pause after the last digit, commits it. Pure
 * state, so the keyboard wiring stays in the orchestrator.
 */
export const LEVEL_JUMP_PAUSE_MS = 1200;
const MAX_DIGITS = 4;

export class LevelJumpInput {
  #digits = '';
  #lastAt = 0;

  /** Feed one key; returns the level when Enter commits a number. */
  key(key: string, now: number): number | null {
    if (/^\d$/.test(key)) {
      this.#digits = (this.#digits + key).slice(-MAX_DIGITS);
      this.#lastAt = now;
      return null;
    }
    if (key === 'Enter') return this.#take();
    if (key === 'Escape' || key === 'Backspace') this.#digits = '';
    return null;
  }

  /** Commit after a pause; returns the level once, then clears. */
  tick(now: number): number | null {
    return this.#digits !== '' && now - this.#lastAt >= LEVEL_JUMP_PAUSE_MS ? this.#take() : null;
  }

  get pending(): string {
    return this.#digits;
  }

  #take(): number | null {
    const level = this.#digits === '' ? null : Number(this.#digits);
    this.#digits = '';
    return level;
  }
}
