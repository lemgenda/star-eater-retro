/**
 * Whether the browser lets the page be heard before the first press. An
 * AudioContext made too early only logs a warning, so this asks with a media
 * element, which follows the same rule and answers with a rejection. The file
 * is silent and plays at full volume: Firefox lets anything at volume 0 play.
 */
import { errorContext, logger } from '../core/logger.ts';

const SILENT = new URL('../../../assets/audio/silence.mp3', import.meta.url).href;

export async function soundAllowed(activation: Pick<UserActivation, 'hasBeenActive'> = navigator.userActivation): Promise<boolean> {
  if (activation.hasBeenActive) return true;
  const probe = new Audio(SILENT);
  try {
    await probe.play();
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    if (error.name !== 'NotAllowedError') logger.warning('audio.autoplayUnknown', errorContext(error));
    return false;
  }
  probe.pause();
  return true;
}
