/**
 * Look-ahead step sequencer: a coarse timer schedules notes slightly ahead
 * on the AudioContext clock, so loops stay sample-accurate even when the
 * main thread is busy. Owns which variant plays, its intensity and pausing.
 */
import type { MusicId } from '../../config/schemas.ts';
import type { NoteSink, VoiceHandle } from './chip-voices.ts';
import { eventsAt, type CompiledVariant, type Score } from './score.ts';

const TICK_MS = 25;
const LOOKAHEAD_S = 0.12;
const START_DELAY_S = 0.05;
/** If the clock ran ahead of the schedule (tab throttled), resync instead of bursting. */
const MAX_LAG_S = 0.25;
const GATE = 0.92;

export class MusicPlayer {
  readonly #ctx: { readonly currentTime: number };
  readonly #voices: NoteSink;
  readonly #score: Score;
  #variant: CompiledVariant | null = null;
  #step = 0;
  #nextTime = 0;
  #intensity = 0;
  #paused = false;
  #timer: ReturnType<typeof setInterval> | null = null;
  readonly #live = new Set<{ handle: VoiceHandle; end: number }>();

  constructor(ctx: { readonly currentTime: number }, voices: NoteSink, score: Score) {
    this.#ctx = ctx;
    this.#voices = voices;
    this.#score = score;
  }

  get playing(): MusicId | null {
    return this.#variant?.id ?? null;
  }

  get intensity(): number {
    return this.#intensity;
  }

  play(id: MusicId | null): void {
    if (this.#variant?.id === id) return;
    this.#cutAll();
    this.#variant = id === null ? null : this.#score[id];
    this.#intensity = 0;
    this.#step = 0;
    this.#restart();
  }

  setIntensity(level: number): void {
    const max = (this.#variant?.layerCount ?? 1) - 1;
    this.#intensity = Math.max(0, Math.min(max, Math.trunc(level)));
  }

  setPaused(paused: boolean): void {
    if (this.#paused === paused) return;
    this.#paused = paused;
    if (paused) this.#cutAll();
    this.#restart();
  }

  #restart(): void {
    if (this.#timer !== null) clearInterval(this.#timer);
    this.#timer = null;
    if (this.#variant === null || this.#paused) return;
    this.#nextTime = this.#ctx.currentTime + START_DELAY_S;
    this.#tick();
    this.#timer = setInterval(() => {
      this.#tick();
    }, TICK_MS);
  }

  #tick(): void {
    const variant = this.#variant;
    if (variant === null) return;
    const now = this.#ctx.currentTime;
    if (this.#nextTime < now - MAX_LAG_S) this.#nextTime = now + START_DELAY_S;
    for (const v of this.#live) if (v.end < now) this.#live.delete(v);
    while (this.#nextTime < now + LOOKAHEAD_S) {
      for (const e of eventsAt(variant, this.#step, this.#intensity)) {
        const gate = e.steps * variant.stepSeconds * GATE;
        const handle = this.#voices.play(e.instrument, e.hz, this.#nextTime, gate, e.velocity);
        const end = this.#nextTime + Math.max(gate, e.instrument.attack + e.instrument.decay) + e.instrument.release;
        this.#live.add({ handle, end });
      }
      this.#nextTime += variant.stepSeconds;
      this.#step = (this.#step + 1) % variant.loopSteps;
    }
  }

  #cutAll(): void {
    const now = this.#ctx.currentTime;
    for (const v of this.#live) v.handle.cut(now);
    this.#live.clear();
  }

  dispose(): void {
    this.play(null);
  }
}
