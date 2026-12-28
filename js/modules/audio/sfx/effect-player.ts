/**
 * Plays one sound effect from the library. Caps how many sound at once and
 * how many copies of one overlap (the oldest fades out).
 */
import type { SoundId, SoundsFile } from '../../config/schemas.ts';
import type { SoundLibrary } from './sound-library.ts';

const MAX_VOICES = 32;

interface Voice {
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
}

export interface PlayOptions {
  readonly rate?: number;
  readonly volume?: number;
}

export class EffectPlayer {
  readonly #ctx: BaseAudioContext;
  readonly #out: AudioNode;
  readonly #library: Pick<SoundLibrary, 'effect'>;
  readonly #sounds: SoundsFile;
  readonly #copies = new Map<SoundId, Voice[]>();
  readonly #lastStart = new Map<SoundId, number>();
  #voices = 0;

  constructor(ctx: BaseAudioContext, out: AudioNode, library: Pick<SoundLibrary, 'effect'>, sounds: SoundsFile) {
    this.#ctx = ctx;
    this.#out = out;
    this.#library = library;
    this.#sounds = sounds;
  }

  get voices(): number {
    return this.#voices;
  }

  play(id: SoundId, opts: PlayOptions = {}): void {
    const now = this.#ctx.currentTime;
    const { gap, copies } = this.#sounds.effects[id];
    const last = this.#lastStart.get(id);
    if ((last !== undefined && now - last < gap) || this.#voices >= MAX_VOICES) return;
    this.#lastStart.set(id, now);
    const playing = this.#copies.get(id) ?? [];
    this.#copies.set(id, playing);
    while (playing.length >= copies) {
      const oldest = playing.shift();
      if (oldest !== undefined) this.#fade(oldest, now);
    }
    const source = this.#ctx.createBufferSource();
    source.buffer = this.#library.effect(id);
    source.playbackRate.value = opts.rate ?? 1;
    const gain = this.#ctx.createGain();
    gain.gain.setValueAtTime(opts.volume ?? 1, now);
    source.connect(gain);
    gain.connect(this.#out);
    const voice: Voice = { source, gain };
    playing.push(voice);
    this.#voices += 1;
    source.addEventListener('ended', () => {
      this.#voices -= 1;
      gain.disconnect();
      const i = playing.indexOf(voice);
      if (i >= 0) playing.splice(i, 1);
    });
    source.start(now);
  }

  #fade(voice: Voice, at: number): void {
    const { fadeOut } = this.#sounds;
    voice.gain.gain.cancelScheduledValues(at);
    voice.gain.gain.setValueAtTime(voice.gain.gain.value, at);
    voice.gain.gain.linearRampToValueAtTime(0, at + fadeOut);
    voice.source.stop(at + fadeOut + 0.01);
  }
}
