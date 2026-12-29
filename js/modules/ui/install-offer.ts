/**
 * Offers a phone player to keep the game on the home screen
 * (`#dlg-install`): on the start screen after a finished run, never on the
 * first look at the game and never in play. "Not now" keeps it away for
 * `INSTALL_REST_MS`; Settings has it at any time.
 */
import * as z from 'zod';
import type { InstallSource } from '../app/install-source.ts';
import { detach } from '../core/detach.ts';
import { STORAGE_KEYS } from '../persistence/storage-keys.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { byId } from './dom.ts';
import type { ModalController } from './modal-controller.ts';
import { startFree } from './start-free.ts';
import { DAY_MS } from '../../../shared/durations.ts';

export const INSTALL_REST_MS = 30 * DAY_MS;

export interface InstallOfferOptions {
  readonly source: Pick<InstallSource, 'way' | 'install' | 'onChange'>;
  readonly modals: Pick<ModalController, 'open' | 'close'>;
  readonly storage: StoragePort;
  /** The start screen; the offer never opens by itself elsewhere. */
  readonly intro: HTMLDialogElement;
  readonly now: () => number;
}

export class InstallOffer {
  readonly #o: InstallOfferOptions;
  readonly #dialog = byId('dlg-install', HTMLDialogElement);
  readonly #setting = byId('set-install', HTMLElement);
  readonly #button = byId('install-go', HTMLButtonElement);
  readonly #steps = byId('install-steps', HTMLElement);
  #played = false;

  constructor(options: InstallOfferOptions) {
    this.#o = options;
    byId('set-install-open', HTMLButtonElement).addEventListener('click', () => {
      this.#open();
    });
    options.source.onChange(() => {
      this.#sync();
    });
    this.#sync();
  }

  /** A run came to its end. */
  runEnded(): void {
    this.#played = true;
  }

  /** The start screen is on show: once no other window is open, this one asks. */
  async offer(): Promise<void> {
    if (!this.#due() || !(await startFree(this.#o.intro))) return;
    // The player may have answered during the wait.
    if (this.#due()) this.#open();
  }

  #due(): boolean {
    const { source, storage, now } = this.#o;
    if (!this.#played || source.way === null) return false;
    const declined = storage.read(STORAGE_KEYS.installDeclined, z.number());
    return declined === null || now() - declined >= INSTALL_REST_MS;
  }

  #sync(): void {
    const { way } = this.#o.source;
    this.#setting.hidden = way === null;
    this.#button.hidden = way !== 'prompt';
    this.#steps.hidden = way !== 'menu';
  }

  #open(): void {
    detach(this.#ask(), 'install.offerRejected');
  }

  async #ask(): Promise<void> {
    const { modals, source, storage, now } = this.#o;
    const choice = await modals.open(this.#dialog, { dismissable: true });
    if (choice === 'install' && (await source.install())) return;
    storage.write(STORAGE_KEYS.installDeclined, now());
  }
}
