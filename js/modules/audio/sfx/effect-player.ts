/**
 * Plays original procedural sound effects. Every cue is synthesized from
 * oscillators and filtered noise; no external recordings are loaded.
 */
import type { SoundId } from '../../config/schemas.ts';
import { PATCHES, type Patch } from './patches.ts';

const MAX_VOICES = 32;
const MIN_RETRIGGER_S = 0.03;

const CHIP_WAVE: Readonly<Record<OscillatorType, OscillatorType>> = {
  square: 'square',
  triangle: 'triangle',
  sine: 'triangle',
  sawtooth: 'square',
  custom: 'square',
};

export interface PlayOptions {
  readonly rate?: number;
  readonly volume?: number;
}

export class EffectPlayer {
  readonly #ctx: BaseAudioContext;
  readonly #out: AudioNode;
  #noise: AudioBuffer | null = null;
  #voices = 0;
  chip = false;
  readonly #lastStart = new Map<SoundId, number>();

  constructor(ctx: BaseAudioContext, out: AudioNode) {
    this.#ctx = ctx;
    this.#out = out;
  }

  get voices(): number {
    return this.#voices;
  }

  play(id: SoundId, opts: PlayOptions = {}): void {
    const now = this.#ctx.currentTime;
    const last = this.#lastStart.get(id);
    if (last !== undefined && now - last < MIN_RETRIGGER_S) return;
    if (this.#voices >= MAX_VOICES) return;
    this.#lastStart.set(id, now);
    const rate = opts.rate ?? 1;
    const volume = opts.volume ?? 1;
    let at = now;
    for (const patch of PATCHES[id]) {
      this.#playPatch(patch, rate, volume, at);
      at += patch.duration * 0.6;
    }
  }

  #track(source: AudioScheduledSourceNode, gain: GainNode): void {
    this.#voices += 1;
    source.addEventListener('ended', () => {
      this.#voices -= 1;
      gain.disconnect();
    });
  }

  #noiseBuffer(): AudioBuffer {
    if (this.#noise === null) {
      const ctx = this.#ctx;
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.#noise = buffer;
    }
    return this.#noise;
  }

  #playPatch(patch: Patch, rate: number, volume: number, at: number): void {
    if (this.#voices >= MAX_VOICES) return;
    const ctx = this.#ctx;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(patch.gain * volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + patch.duration);
    const filterType = patch.filter;
    const filter = filterType === undefined ? null : ctx.createBiquadFilter();
    if (filter !== null && filterType !== undefined) {
      filter.type = filterType;
      filter.frequency.setValueAtTime(patch.filterHz ?? 1000, at);
      filter.connect(gain);
    }
    gain.connect(this.#out);
    let source: AudioScheduledSourceNode;
    if (patch.wave === 'noise') {
      const node = ctx.createBufferSource();
      node.buffer = this.#noiseBuffer();
      node.playbackRate.value = rate;
      source = node;
    } else {
      const osc = ctx.createOscillator();
      osc.type = this.chip ? CHIP_WAVE[patch.wave] : patch.wave;
      osc.frequency.setValueAtTime(Math.max(20, patch.from * rate), at);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, patch.to * rate), at + patch.duration);
      if (patch.detune !== undefined) osc.detune.setValueAtTime(patch.detune, at);
      source = osc;
    }
    source.connect(filter ?? gain);
    this.#track(source, gain);
    source.start(at);
    source.stop(at + patch.duration + 0.02);
  }
}
