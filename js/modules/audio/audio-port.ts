/** Audio port (guide 8.12). The sound ids follow design spec Section 17. */
import type { MusicId } from '../config/schemas.ts';

export { MUSIC_IDS, type MusicId } from '../config/schemas.ts';

export const SOUND_IDS = [
  'player-collect-star',
  'collectable-freeze',
  'player-powerup',
  'collectable-purple',
  'collectable-life',
  'boss-hit',
  'player-hit',
  'player-die',
  'enemy-spawn',
  'enemy-shoot',
  'enemy-laser',
  'enemy-die',
  'power-up-shield',
  'power-up-ion-pulse',
  'power-up-radar',
  'boss-intro',
  'boss-laser-charge',
  'boss-laser-fire',
  'boss-meteor',
  'boss-spread-fire',
  'boss-toxic-release',
  'boss-explode',
  'ui-level-up',
  'ui-game-over',
  'ui-click',
] as const;

export type SoundId = (typeof SOUND_IDS)[number];
export type Bus = 'music' | 'sfx';

export interface AudioPort {
  unlock(): Promise<void>;
  play(id: SoundId, opts?: { rate?: number; volume?: number }): void;
  /** Switch the background music variant; null stops it. */
  playMusic(id: MusicId | null): void;
  /** Boss phase intensity: 0 for phase 1, up to 2 for phase 3. */
  setMusicIntensity(level: number): void;
  /** Hold the music while the game is paused. */
  setMusicPaused(paused: boolean): void;
  setMuted(muted: boolean): void;
  setVolume(bus: Bus, value: number): void;
}

export const silentAudio: AudioPort = {
  unlock: () => Promise.resolve(),
  play: () => undefined,
  playMusic: () => undefined,
  setMusicIntensity: () => undefined,
  setMusicPaused: () => undefined,
  setMuted: () => undefined,
  setVolume: () => undefined,
};
