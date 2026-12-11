/**
 * Toggle mode for hold-to-fire inputs (design Section 11): with the setting
 * on, each press starts or stops firing, for players who cannot hold a
 * button. With it off the held state passes through unchanged.
 */
export class HoldToggle {
  #prev = false;
  #on = false;

  /** The effective held state for this tick. */
  update(held: boolean, toggleMode: boolean): boolean {
    const pressed = held && !this.#prev;
    this.#prev = held;
    if (!toggleMode) {
      this.#on = false;
      return held;
    }
    if (pressed) this.#on = !this.#on;
    return this.#on;
  }

  /** Stop firing, for example when a new run starts. */
  reset(): void {
    this.#prev = false;
    this.#on = false;
  }
}
