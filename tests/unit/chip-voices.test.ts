import { describe, expect, it } from 'vitest';
import { ChipVoices } from '../../js/modules/audio/music/chip-voices.ts';
import type { InstrumentDef } from '../../js/modules/config/schemas.ts';

/** Records automation like an AudioParam; `value` starts at 1, as a GainNode's does. */
class FakeParam {
  value: number;
  events: { time: number; value: number }[] = [];
  constructor(value: number) {
    this.value = value;
  }
  setValueAtTime(value: number, time: number): void {
    this.events.push({ time, value });
  }
  linearRampToValueAtTime(value: number, time: number): void {
    this.events.push({ time, value });
  }
  exponentialRampToValueAtTime(value: number, time: number): void {
    this.events.push({ time, value });
  }
  setTargetAtTime(value: number, time: number): void {
    this.events.push({ time, value });
  }
  cancelScheduledValues(time: number): void {
    this.events = this.events.filter((e) => e.time < time);
  }
  /** The level just before `time`: the last event before it, else the intrinsic value. */
  levelBefore(time: number): number {
    return this.events.filter((e) => e.time < time).at(-1)?.value ?? this.value;
  }
}

class FakeNode {
  connect(): void {
    /* graph wiring is not modelled */
  }
  disconnect(): void {
    /* graph wiring is not modelled */
  }
  addEventListener(): void {
    /* playback end is not modelled */
  }
}

class FakeSource extends FakeNode {
  type = 'sine';
  readonly frequency = new FakeParam(440);
  readonly detune = new FakeParam(0);
  startAt = Number.NaN;
  stopAt = Number.NaN;
  start(at: number): void {
    this.startAt = at;
  }
  stop(at: number): void {
    this.stopAt = at;
  }
}

class FakeGain extends FakeNode {
  readonly gain = new FakeParam(1);
}

class FakeContext {
  readonly gains: FakeGain[] = [];
  readonly sources: FakeSource[] = [];
  createGain(): FakeGain {
    const node = new FakeGain();
    this.gains.push(node);
    return node;
  }
  createOscillator(): FakeSource {
    const node = new FakeSource();
    this.sources.push(node);
    return node;
  }
}

const PAD: InstrumentDef = { wave: 'triangle', gain: 0.2, attack: 0.05, decay: 0.1, sustain: 0.6, release: 1.2 };

function setup(): { ctx: FakeContext; voices: ChipVoices } {
  const ctx = new FakeContext();
  const voices = new ChipVoices(ctx as unknown as AudioContext, () => new FakeNode() as unknown as AudioNode);
  return { ctx, voices };
}

describe('ChipVoices cut', () => {
  it('drops a queued note silently instead of sounding a full-level blip', () => {
    const { ctx, voices } = setup();
    const at = 10.15;
    voices.play(PAD, 220, at, 1, 1).cut(10);
    const amp = ctx.gains[0];
    if (amp === undefined) throw new Error('expected a gain node');
    expect(amp.gain.levelBefore(at + 0.01)).toBe(0);
    for (const src of ctx.sources) expect(src.stopAt).toBeLessThanOrEqual(src.startAt);
  });

  it('fades a sounding note out quickly', () => {
    const { ctx, voices } = setup();
    voices.play(PAD, 220, 9, 4, 1).cut(10);
    const amp = ctx.gains[0];
    if (amp === undefined) throw new Error('expected a gain node');
    expect(amp.gain.events.at(-1)).toEqual({ time: 10, value: 0 });
    for (const src of ctx.sources) expect(src.stopAt).toBeCloseTo(10.18, 5);
  });
});
