/**
 * Web Audio implementation of AudioPort. Effects are the 8-bit sounds of
 * data/sounds.json, computed once and played back; music is the chiptune score in data/music.json, played by MusicPlayer. In the pause
 * everything sinks to the pause level of data/sounds.json. Hiding the page on
 * any screen suspends the whole AudioContext, so every sound stops at once and
 * resumes exactly where it was.
 */
import { errorContext, logger } from '../core/logger.ts';
import type { AudioPort, Bus, MusicSource, MusicStatus } from './audio-port.ts';
import type { MusicId, SoundId } from '../config/schemas.ts';
import { ContextKeeper } from './context-keeper.ts';
import { ChipVoices } from './music/chip-voices.ts';
import { PAUSE_THEME } from './menu-music.ts';
import { MusicDecks } from './music/music-decks.ts';
import { MusicMeter } from './music/music-meter.ts';
import { RecordedVoices } from './music/recorded-voices.ts';
import { MusicPlayer, type MusicChange } from './music/music-player.ts';
import { gameCrossfade, gameScore } from './music/score.ts';
import { EffectPlayer } from './sfx/effect-player.ts';
import { LoopPlayer, type LoopLevels } from './sfx/loop-player.ts';
import { gameSounds, SoundLibrary } from './sfx/sound-library.ts';
import { prepareSounds } from './sfx/sound-workshop.ts';
import { detach } from '../core/detach.ts';

/** Headroom for the music mix before the music volume bus. */
const MUSIC_LEVEL = 0.6;

export class SynthAudio implements AudioPort, MusicSource {
  readonly #meter = new MusicMeter();
  #ctx: AudioContext | null = null;
  #master: GainNode | null = null;
  #buses: Partial<Record<Bus, GainNode>> = {};
  /** Silent until the settings are known. */
  #volumes: Record<Bus, number> = { music: 0, sfx: 0 };
  #muted = false;
  #paused = false;
  #hidden = false;
  #keeper: ContextKeeper | null = null;
  #effects: EffectPlayer | null = null;
  #loops: LoopPlayer | null = null;
  #music: MusicPlayer | null = null;
  #musicOut: GainNode | null = null;
  #musicInitScheduled = false;
  #musicIntensity = 0;
  #wanted: MusicId | null = null;

  async unlock(): Promise<void> {
    if (this.#ctx === null) {
      if (typeof AudioContext === 'undefined') {
        logger.warning('audio.unsupported');
        return;
      }
      this.#build(new AudioContext());
    }
    if (this.#ctx === null) return;
    this.#scheduleMusic(this.#ctx);
    if (this.#hidden) return;
    await this.#resume(this.#ctx);
  }

  #build(ctx: AudioContext): void {
    this.#ctx = ctx;
    this.#keeper = new ContextKeeper(ctx, () => this.#hidden, typeof window === 'undefined' ? null : window);
    this.#master = ctx.createGain();
    this.#master.connect(ctx.destination);
    for (const bus of ['music', 'sfx'] as const) {
      const g = ctx.createGain();
      g.gain.value = this.#levelOf(bus);
      g.connect(this.#master);
      this.#buses[bus] = g;
    }
    this.#applyMute();
    const sfx = this.#buses.sfx ?? this.#master;
    const sounds = gameSounds();
    const library = new SoundLibrary(ctx, sounds);
    prepareSounds(library, sounds);
    this.#effects = new EffectPlayer(ctx, sfx, library, sounds);
    this.#loops = new LoopPlayer(ctx, sfx, library);
    const musicIn = ctx.createGain();
    musicIn.gain.value = MUSIC_LEVEL;
    musicIn.connect(this.#buses.music ?? this.#master);
    this.#meter.attach(ctx, musicIn);
    this.#musicOut = musicIn;
  }

  async #resume(ctx: AudioContext): Promise<void> {
    try {
      await ctx.resume();
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      logger.warning('audio.resumeFailed', errorContext(error));
    }
  }

  async #suspend(ctx: AudioContext): Promise<void> {
    try {
      await ctx.suspend();
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      logger.warning('audio.suspendFailed', errorContext(error));
    }
  }

  #scheduleMusic(ctx: AudioContext): void {
    if (this.#wanted === null || this.#music !== null || this.#musicInitScheduled || this.#musicOut === null) return;
    this.#musicInitScheduled = true;
    const initialise = (): void => {
      this.#musicInitScheduled = false;
      const output = this.#musicOut;
      if (this.#ctx !== ctx || this.#music !== null || output === null || this.#wanted === null) return;
      const decks = new MusicDecks(ctx, output, gameCrossfade());
      const deck = (): AudioNode => decks.input;
      this.#music = new MusicPlayer(ctx, new RecordedVoices(ctx, deck, new ChipVoices(ctx, deck)), gameScore(), decks);
      this.#sound(this.#music);
    };
    const host = globalThis as typeof globalThis & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
    };
    if (typeof host.requestIdleCallback === 'function') host.requestIdleCallback(initialise, { timeout: 1000 });
    else setTimeout(initialise, 0);
  }

  #applyMute(): void {
    if (this.#master !== null) this.#master.gain.value = this.#muted ? 0 : 1;
  }

  play(id: SoundId, opts: { rate?: number; volume?: number } = {}): void {
    if (this.#hidden) return;
    this.#effects?.play(id, opts);
  }

  playMusic(id: MusicId | null, at: 'beat' | 'bar' = 'beat'): void {
    if (this.#wanted !== id) this.#musicIntensity = 0;
    this.#wanted = id;
    if (this.#music !== null) this.#sound(this.#music, { at });
    if (id !== null && this.#ctx !== null) this.#scheduleMusic(this.#ctx);
  }

  /** The wanted piece, or the slow one during a pause. */
  get #piece(): MusicId | null {
    return this.#paused && this.#wanted !== null ? PAUSE_THEME : this.#wanted;
  }

  get status(): MusicStatus {
    return { piece: this.#piece, paused: this.#paused, silent: this.#muted || this.#volumes.music === 0 };
  }

  readBands(bands: number[]): void {
    this.#meter.read(bands);
  }

  /** After a pause the wanted piece goes on where it was. */
  #sound(music: MusicPlayer, change: MusicChange = {}): void {
    music.play(this.#piece, change);
    music.setIntensity(this.#musicIntensity);
  }

  get currentMusic(): MusicId | null {
    return this.#wanted;
  }

  setMusicIntensity(level: number): void {
    this.#musicIntensity = level;
    if (!this.#paused) this.#music?.setIntensity(level);
  }

  setLoops(levels: LoopLevels): void {
    if (!this.#hidden) this.#loops?.set(levels);
  }

  setPaused(paused: boolean): void {
    if (this.#paused === paused) return;
    this.#paused = paused;
    if (this.#music !== null) this.#sound(this.#music, { resume: !paused });
    for (const bus of ['music', 'sfx'] as const) this.#settle(bus);
  }

  setHidden(hidden: boolean): void {
    if (this.#hidden === hidden) return;
    this.#hidden = hidden;
    const ctx = this.#ctx;
    if (ctx === null) return;
    if (hidden) detach(this.#suspend(ctx), 'audio.suspendRejected');
    else this.#keeper?.revive();
  }

  /** What the player chose, but never above the pause level while paused. */
  #levelOf(bus: Bus): number {
    const chosen = this.#volumes[bus];
    return this.#paused ? Math.min(chosen, gameSounds().mix.pause) : chosen;
  }

  /** Glide to the level of now, after `hold` seconds at the chosen one. */
  #settle(bus: Bus, hold = 0): void {
    const gain = this.#buses[bus]?.gain;
    if (gain === undefined || this.#ctx === null) return;
    const now = this.#ctx.currentTime;
    // A target is within 5 % after three time constants.
    const glide = gameSounds().mix.change / 3;
    gain.cancelScheduledValues(now);
    if (hold > 0) gain.setTargetAtTime(this.#volumes[bus], now, glide);
    gain.setTargetAtTime(this.#levelOf(bus), now + hold, glide);
  }

  setMuted(muted: boolean): void {
    this.#muted = muted;
    this.#applyMute();
  }

  setVolume(bus: Bus, value: number): void {
    if (this.#volumes[bus] === value) return;
    this.#volumes[bus] = value;
    // A slider moved in the pause is heard for a moment, or it would seem to do nothing.
    this.#settle(bus, this.#paused ? gameSounds().mix.preview : 0);
  }
}
