/**
 * Loads the recorded effects listed in data/sounds.json in the first format of
 * the ladder (Opus, AAC, MP3) the browser can play, and decodes them for Web
 * Audio. A sound that is still loading or failed to load has no buffer, so the
 * caller falls back to its synthesised patch.
 */
import soundsJson from '../../../../data/sounds.json' with { type: 'json' };
import { ConfigError } from '../../config/game-config.ts';
import { soundsFileSchema, type SoundId, type SoundsFile } from '../../config/schemas.ts';
import { errorContext, logger } from '../../core/logger.ts';

/** Maximum simultaneous asset requests; avoid a burst against the cPanel origin. */
const MAX_CONCURRENT_LOADS = 4;

/** Every encoded recording, bundled by Vite; keys are paths relative to this module. */
const FILES: Readonly<Record<string, string>> = import.meta.glob('../../../../assets/audio/design/*.{opus,m4a,mp3}', {
  query: '?url',
  import: 'default',
  eager: true,
});

const fileUrl = (name: string, ext: string): string | undefined => FILES[`../../../../assets/audio/design/${name}.${ext}`];

/** Validates data/sounds.json and checks every file exists in every format of the ladder. */
export function compileSounds(raw: unknown, files: (name: string, ext: string) => string | undefined = fileUrl): SoundsFile {
  const parsed = soundsFileSchema.safeParse(raw);
  if (!parsed.success) throw new ConfigError('sounds', parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
  const data = parsed.data;
  const names = [...Object.values(data.samples).map((s) => s.file), data.thrust.file];
  const missing = names.flatMap((name) => data.ladder.filter((f) => files(name, f.ext) === undefined).map((f) => `${name}.${f.ext}`));
  if (missing.length > 0) throw new ConfigError('sounds', missing.map((m) => `missing file ${m}`));
  return data;
}

let cached: SoundsFile | null = null;

/** The game's sound map, validated once. */
export function gameSounds(): SoundsFile {
  cached ??= compileSounds(soundsJson);
  return cached;
}

export type Fetcher = (url: string) => Promise<ArrayBuffer>;

const fetchBytes: Fetcher = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${String(response.status)} for ${url}`);
  return response.arrayBuffer();
};

/** Picks the first ladder rung the browser reports it can play. */
export function pickExtension(sounds: SoundsFile, canPlay: (mime: string) => boolean): string | null {
  return sounds.ladder.find((f) => canPlay(f.mime))?.ext ?? null;
}

export class SampleBank {
  readonly #ctx: BaseAudioContext;
  readonly #sounds: SoundsFile;
  readonly #buffers = new Map<string, AudioBuffer>();

  constructor(ctx: BaseAudioContext, sounds: SoundsFile) {
    this.#ctx = ctx;
    this.#sounds = sounds;
  }

  /** Decoded buffer of a recording file, or null while it loads or after it failed. */
  buffer(file: string): AudioBuffer | null {
    return this.#buffers.get(file) ?? null;
  }

  sample(id: SoundId): { buffer: AudioBuffer; gain: number; maxSeconds?: number; maxVoices: number } | null {
    const def = this.#sounds.samples[id];
    if (def === undefined) return null;
    const buffer = this.buffer(def.file);
    if (buffer === null) return null;
    return { buffer, gain: def.gain, ...(def.maxSeconds === undefined ? {} : { maxSeconds: def.maxSeconds }), maxVoices: def.maxVoices ?? 1 };
  }

  /** Loads recordings with bounded concurrency; resolves when every attempt has settled. */
  async load(ext: string, fetcher: Fetcher = fetchBytes, files: (name: string, ext: string) => string | undefined = fileUrl): Promise<number> {
    const names = [...new Set([...Object.values(this.#sounds.samples).map((s) => s.file), this.#sounds.thrust.file])];
    const results: PromiseSettledResult<void>[] = new Array(names.length);
    let next = 0;
    const worker = async (): Promise<void> => {
      while (next < names.length) {
        const index = next++;
        const name = names[index];
        if (name === undefined) continue;
        try {
          const url = files(name, ext);
          if (url === undefined) throw new Error(`no ${ext} file for ${name}`);
          const bytes = await fetcher(url);
          this.#buffers.set(name, await this.#ctx.decodeAudioData(bytes));
          results[index] = { status: 'fulfilled', value: undefined };
        } catch (reason) {
          results[index] = { status: 'rejected', reason };
        }
      }
    };
    const workers = Math.min(MAX_CONCURRENT_LOADS, names.length);
    await Promise.all(Array.from({ length: workers }, () => worker()));
    let loaded = 0;
    results.forEach((result, i) => {
      if (result?.status === 'fulfilled') loaded += 1;
      else if (result?.status === 'rejected') logger.warning('audio.sampleFailed', { file: names[i], ext, ...errorContext(result.reason) });
    });
    return loaded;
  }
}
