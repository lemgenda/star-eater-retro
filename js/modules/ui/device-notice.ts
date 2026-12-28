/**
 * Tells players of an iPhone, an iPad or Safari that the game was not tested
 * there, and asks whether they want to go on (`#dlg-device`). It belongs to the
 * boot script: the opening film waits for the answer. "Continue" is remembered
 * on the device; the other answer is a link to the game manual.
 */
import { errorContext, logger } from '../core/logger.ts';
import { acceptUntested, untestedAccepted } from '../persistence/saved-settings.ts';
import { byId } from './dom.ts';

/** Every browser on an iPhone or iPad runs on the engine of Safari and names the same vendor. */
export const isUntested = (browser: Pick<Navigator, 'vendor'>): boolean => browser.vendor.startsWith('Apple');

/** Runs `use` with the local storage; `blocked` where the browser refuses it or it is full. */
function withStorage<T>(storage: () => Storage, use: (store: Storage) => T, blocked: T): T {
  try {
    return use(storage());
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    logger.warning('device.storageUnavailable', errorContext(error));
    return blocked;
  }
}

/** Shows the question where it is needed. Settles once the player goes on; null when nothing is asked. */
export function askOnUntestedDevice(browser: Pick<Navigator, 'vendor'>, storage: () => Storage): Promise<void> | null {
  if (!isUntested(browser) || withStorage(storage, untestedAccepted, false)) return null;
  const dialog = byId('dlg-device', HTMLDialogElement);
  // An answer is needed: Escape would leave the game behind the question.
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
  });
  const answered = new Promise<void>((resolve) => {
    byId('device-go', HTMLButtonElement).addEventListener('click', () => {
      withStorage(storage, acceptUntested, undefined);
      dialog.close();
      resolve();
    }, { once: true });
  });
  dialog.showModal();
  return answered;
}
