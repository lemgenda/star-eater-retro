/**
 * Computes a sound the way an early sound chip made it: pulse waves, a
 * triangle in 16 steps and a noise register, each with a level in 16 steps.
 * Pure and always the same, so a sound is computed once and then only played
 * back, and tests can measure it.
 */
import type { ChipVoice, EffectDef, LoopDef } from '../../config/schemas.ts';

/** Samples a second of a computed sound; the browser converts them for the device. */
export const SOUND_RATE = 32_000;
/** Computed at twice the rate and halved: a pulse has fewer false tones. */
const OVERSAMPLE = 2;
const LEVELS = 15;
/** Pitch, level and dullness are worked out once in this many samples. */
const CONTROL = 32;
/** Seconds in which the end of a loop turns into its beginning. */
const LOOP_FADE = 0.04;
/** A step of the level is smoothed over this many seconds, or it clicks. */
const DECLICK = 0.001;

const quantise = (value: number): number => Math.round(value * LEVELS) / LEVELS;

/** The noise register: 15 bits, or 7 for the metallic sound. */
class NoiseRegister {
  #bits = 1;
  readonly #tap: number;

  constructor(metal: boolean) {
    this.#tap = metal ? 6 : 1;
  }

  next(): number {
    const bit = (this.#bits ^ (this.#bits >> this.#tap)) & 1;
    this.#bits = (this.#bits >> 1) | (bit << 14);
    return (this.#bits & 1) * 2 - 1;
  }
}

/** Level of a voice `t` seconds after its start. */
function envelope(voice: ChipVoice, t: number): number {
  if (t < voice.attack) return t / voice.attack;
  const from = Math.max(voice.attack, voice.hold * voice.length);
  if (t < from || voice.fade === 0) return 1;
  return Math.max(0, 1 - (t - from) / Math.max(DECLICK, voice.length - from)) ** voice.fade;
}

function pitch(voice: ChipVoice, t: number): number {
  const note = voice.hz[Math.min(voice.hz.length - 1, Math.floor(t / voice.step))] ?? 0;
  const slid = note * voice.slide ** (t / voice.length);
  if (voice.vibrato === undefined) return slid;
  const [speed, depth] = voice.vibrato;
  return slid * 2 ** ((Math.sin(2 * Math.PI * speed * t) * depth) / 12);
}

function addVoice(out: Float32Array, voice: ChipVoice, rate: number): void {
  const start = Math.round(voice.at * rate);
  const count = Math.min(out.length - start, Math.round(voice.length * rate));
  const noise = voice.wave === 'noise' || voice.wave === 'metal' ? new NoiseRegister(voice.wave === 'metal') : null;
  const pulse = voice.wave === 'pulse';
  const smooth = 1 - Math.exp(-1 / (DECLICK * rate));
  const cutTo = voice.cutTo ?? voice.cut;
  let phase = 0;
  let random = noise?.next() ?? 0;
  let level = 0;
  let dull = 0;
  let advance = 0;
  let target = 0;
  let open = 0;
  for (let i = 0; i < count; i++) {
    if (i % CONTROL === 0) {
      const t = i / rate;
      advance = pitch(voice, t) / rate;
      target = quantise(envelope(voice, t)) * voice.level;
      const cut = voice.cut * (cutTo / voice.cut) ** (t / voice.length);
      open = 1 - Math.exp((-2 * Math.PI * cut) / rate);
    }
    phase += advance;
    if (phase >= 1) {
      phase -= Math.floor(phase);
      if (noise !== null) random = noise.next();
    }
    let value = random;
    if (pulse) value = phase < voice.duty ? 1 : -1;
    else if (noise === null) value = quantise(Math.abs(phase * 2 - 1)) * 2 - 1;
    level += (target - level) * smooth;
    dull += (value * level - dull) * open;
    const at = start + i;
    out[at] = (out[at] ?? 0) + dull;
  }
}

/** Mixes the voices, halves the rate and brings the highest swing to `peak`. */
function mix(voices: readonly ChipVoice[], seconds: number, peak: number): Float32Array<ArrayBuffer> {
  const fine = new Float32Array(Math.ceil(seconds * SOUND_RATE) * OVERSAMPLE);
  for (const voice of voices) addVoice(fine, voice, SOUND_RATE * OVERSAMPLE);
  const out = new Float32Array(fine.length / OVERSAMPLE);
  let highest = 0;
  // A pulse that is not even has an offset, which would click at both ends.
  let previous = 0;
  let level = 0;
  for (let i = 0; i < out.length; i++) {
    const value = ((fine[i * 2] ?? 0) + (fine[i * 2 + 1] ?? 0)) / 2;
    level = 0.997 * (level + value - previous);
    previous = value;
    out[i] = level;
    highest = Math.max(highest, Math.abs(level));
  }
  const gain = highest === 0 ? 0 : peak / highest;
  return out.map((value) => value * gain);
}

export const effectSeconds = (def: EffectDef): number => Math.max(...def.voices.map((v) => v.at + v.length)) + 0.01;

export function renderEffect(def: EffectDef): Float32Array<ArrayBuffer> {
  const out = mix(def.voices, effectSeconds(def), def.peak);
  const fade = Math.min(out.length, Math.round(0.005 * SOUND_RATE));
  for (let i = 0; i < fade; i++) {
    const at = out.length - 1 - i;
    out[at] = ((out[at] ?? 0) * i) / fade;
  }
  return out;
}

/** One round without a seam: what follows its end is blended into its beginning. */
export function renderLoop(def: LoopDef): Float32Array<ArrayBuffer> {
  const length = Math.round(def.length * SOUND_RATE);
  const fade = Math.min(length, Math.round(LOOP_FADE * SOUND_RATE));
  const long = mix(def.voices, def.length + LOOP_FADE, def.peak);
  const out = long.slice(0, length);
  for (let i = 0; i < fade; i++) {
    const share = i / fade;
    out[i] = (long[i] ?? 0) * share + (long[length + i] ?? 0) * (1 - share);
  }
  return out;
}
