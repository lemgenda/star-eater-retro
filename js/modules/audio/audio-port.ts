/** Audio port (guide 8.12). Sound and music ids live in config/schemas.ts. */
import type { MusicId, SoundId } from '../config/schemas.ts';

export { MUSIC_IDS, SOUND_IDS, type MusicId, type SoundId } from '../config/schemas.ts';

export type Bus = 'music' | 'sfx';

export interface AudioPort {
  unlock(): Promise<void>;
  play(id: SoundId, opts?: { rate?: number; volume?: number }): void;
  /** Switch the background music variant; null stops it. */
  playMusic(id: MusicId | null): void;
  /** The variant last requested with playMusic. */
  readonly currentMusic: MusicId | null;
  /** Boss phase intensity: 0 for phase 1, up to 2 for phase 3. */
  setMusicIntensity(level: number): void;
  /** Engine loop level, 0 (silent) to 1 (full speed). */
  setThrust(level: number): void;
  /** Silence everything (music and effects) while the game is paused. */
  setPaused(paused: boolean): void;
  /** Silence everything while the page is hidden (another tab, minimised), on every screen. */
  setHidden(hidden: boolean): void;
  setMuted(muted: boolean): void;
  setVolume(bus: Bus, value: number): void;
}

export const silentAudio: AudioPort = {
  unlock: () => Promise.resolve(),
  play: () => undefined,
  playMusic: () => undefined,
  currentMusic: null,
  setMusicIntensity: () => undefined,
  setThrust: () => undefined,
  setPaused: () => undefined,
  setHidden: () => undefined,
  setMuted: () => undefined,
  setVolume: () => undefined,
};
