/**
 * Plays one sound effect: the recording when its buffer is ready, otherwise
 * the synthesised patch. With `chip` set (the Retro style) it always plays
 * the patch, on the chip waves only: square, triangle and noise. Caps total voices and, per recording, how many copies
 * overlap (the oldest copy fades out) and how long a long recording may ring.
 */
import type { SoundId } from '../../config/schemas.ts';
import { PATCHES, type Patch } from './patches.ts';
import type { SampleBank } from './sample-bank.ts';

const MAX_VOICES = 32;

/** The waves of an early sound chip; a patch's other waves map to the nearest of them. */
const CHIP_WAVE: Readonly<Record<OscillatorType, OscillatorType>> = {
  square: 'square',
  triangle: 'triangle',
  sine: 'triangle',
  sawtooth: 'square',
  custom: 'square',
};
/** Shortest gap between two starts of the same sound; denser triggers are dropped. */
const MIN_RETRIGGER_S = 0.03;

interface Voice {
  readonly source: AudioScheduledSourceNode;
  readonly gain: GainNode;
}

export interface PlayOptions {
  readonly rate?: number;
  readonly volume?: number;
}

export class EffectPlayer {
  readonly #ctx: BaseAudioContext;
  readonly #out: AudioNode;
  readonly #bank: SampleBank | null;
  readonly #fadeOut: number;
  #noise: AudioBuffer | null = null;
  #voices = 0;
  /** Chip sounds: patches only, on chip waves (Stage 9). */
  chip = false;
  readonly #copies = new Map<SoundId, Voice[]>();
  readonly #lastStart = new Map<SoundId, number>();

  constructor(ctx: BaseAudioContext, out: AudioNode, bank: SampleBank | null, fadeOut: number) {
    this.#ctx = ctx;
    this.#out = out;
    this.#bank = bank;
    this.#fadeOut = fadeOut;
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
    const sample = this.chip ? null : (this.#bank?.sample(id) ?? null);
    if (sample !== null) {
      this.#playSample(id, sample, rate, volume, now);
      return;
    }
    let at = now;
    for (const patch of PATCHES[id]) {
      this.#playPatch(patch, rate, volume, at);
      at += patch.duration * 0.6;
    }
  }

  #track(source: AudioScheduledSourceNode, gain: GainNode, onEnd?: () => void): void {
    this.#voices += 1;
    source.addEventListener('ended', () => {
      this.#voices -= 1;
      gain.disconnect();
      onEnd?.();
    });
  }

  #playSample(
    id: SoundId,
    sample: { buffer: AudioBuffer; gain: number; maxSeconds?: number; maxVoices: number },
    rate: number,
    volume: number,
    at: number,
  ): void {
    const copies = this.#copies.get(id) ?? [];
    while (copies.length >= sample.maxVoices) {
      const oldest = copies.shift();
      if (oldest !== undefined) this.#fade(oldest, at);
    }
    const ctx = this.#ctx;
    const source = ctx.createBufferSource();
    source.buffer = sample.buffer;
    source.playbackRate.value = rate;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(sample.gain * volume, at);
    source.connect(gain);
    gain.connect(this.#out);
    const voice: Voice = { source, gain };
    copies.push(voice);
    this.#copies.set(id, copies);
    this.#track(source, gain, () => {
      const list = this.#copies.get(id);
      const i = list?.indexOf(voice) ?? -1;
      if (list !== undefined && i >= 0) list.splice(i, 1);
    });
    source.start(at);
    const length = sample.buffer.duration / rate;
    if (sample.maxSeconds !== undefined && sample.maxSeconds < length) {
      const end = at + sample.maxSeconds;
      gain.gain.setValueAtTime(sample.gain * volume, end - this.#fadeOut);
      gain.gain.linearRampToValueAtTime(0, end);
      source.stop(end + 0.01);
    }
  }

  #fade(voice: Voice, at: number): void {
    voice.gain.gain.cancelScheduledValues(at);
    voice.gain.gain.setValueAtTime(voice.gain.gain.value, at);
    voice.gain.gain.linearRampToValueAtTime(0, at + this.#fadeOut);
    voice.source.stop(at + this.#fadeOut + 0.01);
  }

  #noiseBuffer(): AudioBuffer {
    if (this.#noise === null) {
      const ctx = this.#ctx;
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      // Audio texture only: never feeds game state, so it need not be seeded.
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.#noise = buffer;
    }
    return this.#noise;
  }

  #playPatch(patch: Patch, rate: number, volume: number, at: number): void {
    const ctx = this.#ctx;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(patch.gain * volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + patch.duration);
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
      osc.frequency.setValueAtTime(patch.from * rate, at);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, patch.to * rate), at + patch.duration);
      source = osc;
    }
    source.connect(gain);
    this.#track(source, gain);
    source.start(at);
    source.stop(at + patch.duration + 0.02);
  }
}
