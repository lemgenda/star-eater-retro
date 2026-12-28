/**
 * Music outside gameplay: the main theme on the title and its dialogs, the
 * winner theme while the high scores are open, and starting audio on the
 * first user gesture so menus are not silent.
 */
import { errorContext, logger } from '../core/logger.ts';
import type { AudioPort } from './audio-port.ts';
import type { MusicId } from '../config/schemas.ts';

export const MENU_THEME: MusicId = 'main';
export const WINNER_THEME: MusicId = 'victory';
/** Plays while the game is paused, whatever played before. */
export const PAUSE_THEME: MusicId = 'slow';

const GESTURES = ['pointerdown', 'keydown'] as const;

/** Unlocks audio on the first pointer or key press anywhere (browsers block audio until a gesture). */
export function unlockOnFirstGesture(audio: AudioPort, target: EventTarget): () => void {
  const unlock = (): void => {
    off();
    audio.unlock().catch((error: unknown) => {
      logger.warning('audio.unlockFailed', errorContext(error));
    });
  };
  const off = (): void => {
    for (const type of GESTURES) target.removeEventListener(type, unlock, { capture: true });
  };
  for (const type of GESTURES) target.addEventListener(type, unlock, { capture: true });
  return off;
}

/** Plays `theme` until `closed` settles, then restores the music that was playing before. */
export async function playWhile(audio: AudioPort, theme: MusicId, closed: Promise<unknown>): Promise<void> {
  const before = audio.currentMusic;
  audio.playMusic(theme);
  try {
    await closed;
  } catch (error) {
    logger.warning('audio.themeDialogFailed', errorContext(error));
  }
  if (audio.currentMusic === theme) audio.playMusic(before);
}
