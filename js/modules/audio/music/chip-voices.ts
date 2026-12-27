/**
 * 8-bit style instrument voices on Web Audio: pulse waves with 12.5% and 25%
 * duty, triangle, saw, noise drums, pitch drops, vibrato, unison detune and
 * sweeping filters, all driven by an InstrumentDef from data/music.json.
 */
import type { InstrumentDef, Wave } from '../../config/schemas.ts';

export interface VoiceHandle {
  /** Fade the voice out quickly from `at` (used when music stops). */
  cut(at: number): void;
}

/** Anything that can sound a scheduled note (ChipVoices, or a test double). */
export interface NoteSink {
  play(inst: InstrumentDef, hz: number | null, at: number, gate: number, velocity: number): VoiceHandle;
}

const HARMONICS = 48;
export const CUT_FADE = 0.03;

/** Fourier series of a pulse wave with the given duty cycle. */
export function pulseCoefficients(duty: number, harmonics = HARMONICS): { real: Float32Array; imag: Float32Array } {
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let n = 1; n <= harmonics; n++) {
    real[n] = Math.sin(2 * Math.PI * n * duty) / (Math.PI * n);
    imag[n] = (1 - Math.cos(2 * Math.PI * n * duty)) / (Math.PI * n);
  }
  return { real, imag };
}

const DUTY: Readonly<Partial<Record<Wave, number>>> = { pulse12: 0.125, pulse25: 0.25 };
const NATIVE: Readonly<Partial<Record<Wave, OscillatorType>>> = {
  sine: 'sine',
  triangle: 'triangle',
  square: 'square',
  sawtooth: 'sawtooth',
};

export class ChipVoices implements NoteSink {
  readonly #ctx: BaseAudioContext;
  readonly #out: () => AudioNode;
  readonly #waves = new Map<Wave, PeriodicWave>();
  #noise: AudioBuffer | null = null;

  constructor(ctx: BaseAudioContext, out: () => AudioNode) {
    this.#ctx = ctx;
    this.#out = out;
  }

  #noiseBuffer(): AudioBuffer {
    if (this.#noise === null) {
      const ctx = this.#ctx;
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      // Audio noise only; the simulation's seeded generator is not involved.
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.#noise = buffer;
    }
    return this.#noise;
  }

  #oscillator(wave: Wave): OscillatorNode {
    const osc = this.#ctx.createOscillator();
    const duty = DUTY[wave];
    if (duty === undefined) {
      osc.type = NATIVE[wave] ?? 'sine';
      return osc;
    }
    let periodic = this.#waves.get(wave);
    if (periodic === undefined) {
      const { real, imag } = pulseCoefficients(duty);
      periodic = this.#ctx.createPeriodicWave(real, imag);
      this.#waves.set(wave, periodic);
    }
    osc.setPeriodicWave(periodic);
    return osc;
  }

  /**
   * Play one note. `hz` is null for noise; `gate` is how long the note is held
   * (sustain), in seconds. Returns a handle that can cut the voice short.
   */
  play(inst: InstrumentDef, hz: number | null, at: number, gate: number, velocity: number): VoiceHandle {
    const ctx = this.#ctx;
    const amp = ctx.createGain();
    const peak = inst.gain * velocity;
    const decayEnd = at + inst.attack + inst.decay;
    const holdEnd = Math.max(decayEnd, at + gate);
    const end = holdEnd + inst.release;
    // A GainNode starts at 1: without this, cutting a note that is queued but
    // not yet started (its events cancelled) would sound a full-level blip.
    amp.gain.value = 0;
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(peak, at + inst.attack);
    amp.gain.linearRampToValueAtTime(peak * inst.sustain, decayEnd);
    amp.gain.setValueAtTime(peak * inst.sustain, holdEnd);
    amp.gain.linearRampToValueAtTime(0, end);

    let head: AudioNode = amp;
    if (inst.filter !== undefined) {
      const f = inst.filter;
      const filter = ctx.createBiquadFilter();
      filter.type = f.type;
      filter.Q.value = f.q;
      filter.frequency.setValueAtTime(f.hz, at);
      if (f.toHz !== undefined) filter.frequency.exponentialRampToValueAtTime(f.toHz, at + (f.time ?? inst.decay));
      filter.connect(amp);
      head = filter;
    }
    amp.connect(this.#out());

    const sources: AudioScheduledSourceNode[] = [];
    if (inst.wave === 'noise' || hz === null) {
      const src = ctx.createBufferSource();
      src.buffer = this.#noiseBuffer();
      src.loop = true;
      src.connect(head);
      sources.push(src);
    } else {
      const detunes = inst.unison === undefined ? [0] : [-inst.unison / 2, inst.unison / 2];
      for (const detune of detunes) {
        const osc = this.#oscillator(inst.wave);
        osc.detune.value = detune;
        if (inst.pitchDrop === undefined) {
          osc.frequency.setValueAtTime(hz, at);
        } else {
          osc.frequency.setValueAtTime(hz * inst.pitchDrop.ratio, at);
          osc.frequency.exponentialRampToValueAtTime(hz, at + inst.pitchDrop.time);
        }
        if (inst.vibrato !== undefined) {
          const lfo = ctx.createOscillator();
          const depth = ctx.createGain();
          lfo.frequency.value = inst.vibrato.rate;
          depth.gain.value = inst.vibrato.cents;
          lfo.connect(depth);
          depth.connect(osc.detune);
          sources.push(lfo);
        }
        osc.connect(head);
        sources.push(osc);
      }
    }
    for (const src of sources) {
      src.start(at);
      src.stop(end + 0.02);
    }
    sources[0]?.addEventListener('ended', () => {
      amp.disconnect();
    });
    return {
      cut: (when: number) => {
        amp.gain.cancelScheduledValues(when);
        amp.gain.setTargetAtTime(0, when, CUT_FADE);
        // A note still waiting to start is dropped; a sounding one fades out.
        const stopAt = when <= at ? at : Math.min(end + 0.02, when + CUT_FADE * 6);
        for (const src of sources) src.stop(stopAt);
      },
    };
  }
}
