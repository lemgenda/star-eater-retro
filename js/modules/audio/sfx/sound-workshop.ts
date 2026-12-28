/** Has all sounds computed in a worker, ahead of their first use. */
import type { LoopId, SoundId, SoundsFile } from '../../config/schemas.ts';
import { logger } from '../../core/logger.ts';
import type { SoundLibrary } from './sound-library.ts';

export type SoundOrder = Pick<SoundsFile, 'effects' | 'loops'>;

interface FinishedSound {
  readonly id: SoundId | LoopId;
  readonly samples: Float32Array<ArrayBuffer>;
}

function openWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  try {
    return new Worker(new URL('./sound-worker.ts', import.meta.url), { type: 'module' });
  } catch (error) {
    if (!(error instanceof DOMException || error instanceof TypeError)) throw error;
    logger.warning('audio.soundWorkerUnavailable', { message: error.message });
    return null;
  }
}

/** Without a worker nothing is lost: the library computes a sound when it is first heard. */
export function prepareSounds(library: Pick<SoundLibrary, 'add'>, { effects, loops }: SoundsFile, worker: Worker | null = openWorker()): void {
  if (worker === null) return;
  let left = Object.keys(effects).length + Object.keys(loops).length;
  worker.addEventListener('message', (event: MessageEvent<FinishedSound>) => {
    library.add(event.data.id, event.data.samples);
    left -= 1;
    if (left === 0) worker.terminate();
  });
  worker.addEventListener('error', (event) => {
    logger.warning('audio.soundWorkerFailed', { message: event.message });
    worker.terminate();
  });
  worker.postMessage({ effects, loops } satisfies SoundOrder);
}
