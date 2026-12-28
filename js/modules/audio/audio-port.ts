/** Audio port (guide 8.12). Sound and music ids live in config/schemas.ts. */
import type { MusicId, SoundId } from '../config/schemas.ts';
import type { LoopLevels } from './sfx/loop-player.ts';

export type Bus = 'music' | 'sfx';

export interface AudioPort {
  unlock(): Promise<void>;
  play(id: SoundId, opts?: { rate?: number; volume?: number }): void;
  /** Switch the background music variant; null stops it. The last piece fades under the new one, from its next beat (or bar) on. */
  playMusic(id: MusicId | null, at?: 'beat' | 'bar'): void;
  /** The variant last requested with playMusic. */
  readonly currentMusic: MusicId | null;
  /** 0 to 2: the phase of a boss, or how far a level is done. */
  setMusicIntensity(level: number): void;
  /** The sounds that go on (engine, shield, ...), each 0 (silent) to 1. */
  setLoops(levels: LoopLevels): void;
  /** Music and effects sink to the pause level while the game is paused. */
  setPaused(paused: boolean): void;
  /** Silence everything while the page is hidden (another tab, minimised), on every screen. */
  setHidden(hidden: boolean): void;
  setMuted(muted: boolean): void;
  setVolume(bus: Bus, value: number): void;
}
