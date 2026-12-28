/** The game's sounds: data/sounds.json, checked once, and their computed waves. */
import soundsJson from '../../../../data/sounds.json' with { type: 'json' };
import { ConfigError } from '../../config/game-config.ts';
import { soundsFileSchema, type LoopId, type SoundId, type SoundsFile } from '../../config/schemas.ts';
import { renderEffect, renderLoop, SOUND_RATE } from './chip-synth.ts';

export function compileSounds(raw: unknown): SoundsFile {
  const parsed = soundsFileSchema.safeParse(raw);
  if (!parsed.success) throw new ConfigError('sounds', parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
  return parsed.data;
}

let cached: SoundsFile | null = null;

/** The game's sound map, validated once. */
export function gameSounds(): SoundsFile {
  cached ??= compileSounds(soundsJson);
  return cached;
}

export class SoundLibrary {
  readonly #ctx: BaseAudioContext;
  readonly #sounds: SoundsFile;
  readonly #waves = new Map<SoundId | LoopId, AudioBuffer>();

  constructor(ctx: BaseAudioContext, sounds: SoundsFile) {
    this.#ctx = ctx;
    this.#sounds = sounds;
  }

  effect(id: SoundId): AudioBuffer {
    return this.#waves.get(id) ?? this.add(id, renderEffect(this.#sounds.effects[id]));
  }

  loop(id: LoopId): AudioBuffer {
    return this.#waves.get(id) ?? this.add(id, renderLoop(this.#sounds.loops[id]));
  }

  /** Keeps a computed sound; the first one stays. */
  add(id: SoundId | LoopId, samples: Float32Array<ArrayBuffer>): AudioBuffer {
    const known = this.#waves.get(id);
    if (known !== undefined) return known;
    const buffer = this.#ctx.createBuffer(1, samples.length, SOUND_RATE);
    buffer.copyToChannel(samples, 0);
    this.#waves.set(id, buffer);
    return buffer;
  }
}
