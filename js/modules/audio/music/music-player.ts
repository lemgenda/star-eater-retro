/**
 * Look-ahead step sequencer: a coarse timer schedules notes slightly ahead
 * on the AudioContext clock, so loops stay sample-accurate even when the
 * main thread is busy. Owns which variant plays and its intensity. A new
 * variant starts at once while the last one plays on for the length of the
 * crossfade; hiding the page suspends the AudioContext and this clock with it.
 */
import type { MusicId } from '../../config/schemas.ts';
import type { NoteSink, VoiceHandle } from './chip-voices.ts';
import { eventsAt, type CompiledVariant, type Score } from './score.ts';
import { createTicker, type Ticker } from './ticker.ts';

const TICK_MS = 25;
const LOOKAHEAD_S = 0.2;
const START_DELAY_S = 0.05;
/** If the clock ran ahead of the schedule (tab throttled), resync instead of bursting. */
const MAX_LAG_S = 0.25;
const GATE = 0.92;

/** When a piece gives way, and whether the new one goes on where it was left. */
export interface MusicChange {
  readonly at?: 'beat' | 'bar';
  readonly resume?: boolean;
}

/** The change from one piece to the next (MusicDecks). */
export interface Crossfade {
  readonly seconds: number;
  /** Send the notes from now on to a level of their own, and fade the others. */
  change(at?: number): unknown;
}
/** Without a crossfade the last piece is cut. */
const CUT: Crossfade = { seconds: 0, change: () => null };

const BEATS_PER_BAR = 4;
const stepsOf = (variant: CompiledVariant, at: 'beat' | 'bar'): number =>
  at === 'bar' ? variant.barSteps : variant.barSteps / BEATS_PER_BAR;

export class MusicPlayer {
  readonly #ctx: { readonly currentTime: number };
  readonly #voices: NoteSink;
  readonly #score: Score;
  readonly #crossfade: Crossfade;
  #variant: CompiledVariant | null = null;
  #step = 0;
  #nextTime = 0;
  /** The layers that sound; they follow the wanted ones at the next bar. */
  #intensity = 0;
  #wanted = 0;
  #next: { readonly variant: CompiledVariant; readonly at: 'beat' | 'bar'; readonly resume: boolean } | null = null;
  /** The piece before this one, and the bar it was left in. */
  #left: { readonly id: MusicId; readonly step: number } | null = null;
  readonly #ticker: Ticker;
  #running = false;
  readonly #live = new Set<{ handle: VoiceHandle; end: number }>();

  constructor(ctx: { readonly currentTime: number }, voices: NoteSink, score: Score, crossfade: Crossfade = CUT, ticker: Ticker = createTicker(TICK_MS)) {
    this.#ctx = ctx;
    this.#voices = voices;
    this.#score = score;
    this.#crossfade = crossfade;
    this.#ticker = ticker;
  }

  get playing(): MusicId | null {
    return this.#variant?.id ?? null;
  }

  get intensity(): number {
    return this.#wanted;
  }

  /**
   * Start `id`, or stop with null. A piece that plays already gives way at its
   * next beat or bar and fades under the new one.
   */
  play(id: MusicId | null, change: MusicChange = {}): void {
    this.#next = null;
    if (id === null) {
      this.#stop();
      return;
    }
    if (this.#variant?.id === id) return;
    this.#wanted = 0;
    if (this.#variant !== null) {
      this.#next = { variant: this.#score[id], at: change.at ?? 'beat', resume: change.resume ?? false };
      return;
    }
    this.#variant = this.#score[id];
    this.#intensity = 0;
    this.#step = 0;
    this.#start();
  }

  setIntensity(level: number): void {
    const max = ((this.#next?.variant ?? this.#variant)?.layerCount ?? 1) - 1;
    this.#wanted = Math.max(0, Math.min(max, Math.trunc(level)));
  }

  #start(): void {
    this.#nextTime = this.#ctx.currentTime + START_DELAY_S;
    this.#running = true;
    this.#tick();
    this.#ticker.start(() => {
      this.#tick();
    });
  }

  #tick(): void {
    const variant = this.#variant;
    if (variant === null || !this.#running) return;
    const now = this.#ctx.currentTime;
    if (this.#nextTime < now - MAX_LAG_S) this.#nextTime = now + START_DELAY_S;
    for (const v of this.#live) if (v.end < now) this.#live.delete(v);
    const until = now + LOOKAHEAD_S;
    this.#schedule(variant, until);
    if (this.#next !== null && this.#nextTime < until) this.#takeOver(variant, this.#next.variant, until);
  }

  #schedule(variant: CompiledVariant, until: number): void {
    while (this.#nextTime < until) {
      if (this.#next !== null && this.#step % stepsOf(variant, this.#next.at) === 0) return;
      if (this.#step % variant.barSteps === 0) this.#intensity = this.#wanted;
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

  /** `next` comes in while `last` plays on and fades. */
  #takeOver(last: CompiledVariant, next: CompiledVariant, until: number): void {
    const at = this.#nextTime;
    const { seconds } = this.#crossfade;
    const wanted = this.#wanted;
    const start = this.#next?.resume === true && this.#left?.id === next.id ? this.#left.step : 0;
    this.#left = { id: last.id, step: this.#step - (this.#step % last.barSteps) };
    this.#next = null;
    this.#wanted = this.#intensity;
    this.#schedule(last, at + seconds);
    for (const v of this.#live) v.handle.cut(at + seconds);
    this.#live.clear();
    this.#crossfade.change(at);
    this.#variant = next;
    this.#wanted = wanted;
    this.#intensity = wanted;
    this.#step = start;
    this.#nextTime = at;
    this.#schedule(next, until);
  }

  #stop(): void {
    this.#ticker.stop();
    this.#running = false;
    if (this.#variant === null) return;
    const end = this.#ctx.currentTime + this.#crossfade.seconds;
    for (const v of this.#live) v.handle.cut(end);
    this.#live.clear();
    this.#crossfade.change();
    this.#variant = null;
    this.#intensity = 0;
    this.#wanted = 0;
  }

  dispose(): void {
    this.play(null);
  }
}
