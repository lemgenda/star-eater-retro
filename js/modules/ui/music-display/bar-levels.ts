/** Movement of the bars: they rise at once and fall slowly, with a cap that falls slower still. */

/** Full heights per second. */
const FALL = 2.6;
const CAP_FALL = 0.7;

export class BarLevels {
  readonly bars: number[];
  readonly caps: number[];

  constructor(count: number) {
    this.bars = Array.from({ length: count }, () => 0);
    this.caps = Array.from({ length: count }, () => 0);
  }

  /** `scale` lowers all bars, for the pause. */
  step(bands: readonly number[], seconds: number, scale = 1): void {
    for (let i = 0; i < this.bars.length; i += 1) {
      const bar = Math.max((bands[i] ?? 0) * scale, (this.bars[i] ?? 0) - FALL * seconds);
      this.bars[i] = bar;
      this.caps[i] = Math.max(bar, (this.caps[i] ?? 0) - CAP_FALL * seconds);
    }
  }

  /** All bars at one height, for a display that must not move. */
  hold(level: number): void {
    this.bars.fill(level);
    this.caps.fill(level);
  }
}
