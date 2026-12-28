/** What the music display says: the name of the piece, its tempo and its mood. */
import type { MusicStatus } from '../../audio/audio-port.ts';
import type { MusicId } from '../../config/schemas.ts';
import type { StringKey } from '../strings-en.ts';

/** `alarm` is a boss; `quiet` the pause, or no music at all. */
export type DisplayTone = 'calm' | 'alarm' | 'quiet';

export interface DisplayState {
  readonly name: StringKey;
  readonly tone: DisplayTone;
  /** The piece whose tempo stands beside the name. */
  readonly tempoOf: MusicId | null;
  readonly silent: boolean;
}

const NAMES: Partial<Record<MusicId, StringKey>> = {
  main: 'music.main',
  slow: 'music.paused',
  level: 'music.level',
  endless: 'music.survival',
  victory: 'music.victory',
  gameOver: 'music.gameOver',
};

export function displayState({ piece, paused, silent }: MusicStatus): DisplayState {
  if (silent || piece === null) return { name: 'music.muted', tone: 'quiet', tempoOf: null, silent: true };
  if (paused) return { name: 'music.paused', tone: 'quiet', tempoOf: null, silent: false };
  const name = NAMES[piece];
  // Every other piece is the theme of a boss.
  if (name === undefined) return { name: 'music.boss', tone: 'alarm', tempoOf: piece, silent: false };
  return { name, tone: 'calm', tempoOf: piece, silent: false };
}
