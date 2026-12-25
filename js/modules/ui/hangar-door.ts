/**
 * Opens the hangar of the style on screen. Both windows are files of their own,
 * fetched when a player first opens them.
 */
import type { LandscapeDialog } from '../app/landscape-dialog.ts';
import { byId } from './dom.ts';
import type { HangarBay, HangarBayOptions } from './hangar-bay.ts';
import type { HangarModal } from './hangar-modal.ts';
import type { ModalController } from './modal-controller.ts';

export interface HangarDoorOptions extends HangarBayOptions {
  readonly modals: ModalController;
  readonly turn: Pick<LandscapeDialog, 'open' | 'close'>;
}

export class HangarDoor {
  readonly #o: HangarDoorOptions;
  #bay: HangarBay | null = null;
  #modal: HangarModal | null = null;
  #open = false;

  constructor(options: HangarDoorOptions) {
    this.#o = options;
  }

  /** From the tap on the hangar button; resolves when the window closes. A second tap during the download does nothing. */
  async open(): Promise<void> {
    if (this.#open) return;
    this.#open = true;
    try {
      if (document.body.dataset['style'] === 'futuristic' && this.#o.profile() !== null) await this.#openBay();
      else await this.#openModal();
    } finally {
      this.#open = false;
    }
  }

  async #openBay(): Promise<void> {
    // The browser allows fullscreen only right after the tap, so this comes before the download.
    const turned = this.#o.turn.open();
    try {
      const { HangarBay: Bay } = await import('./hangar-bay.ts');
      this.#bay ??= new Bay(this.#o);
      const closed = this.#o.modals.open(this.#bay.dialog, { dismissable: true });
      this.#bay.show();
      await closed;
    } finally {
      await turned;
      await this.#o.turn.close();
    }
  }

  async #openModal(): Promise<void> {
    const closed = this.#o.modals.open(byId('dlg-hangar', HTMLDialogElement), { dismissable: true });
    const { HangarModal: Modal } = await import('./hangar-modal.ts');
    this.#modal ??= new Modal(this.#o.config, this.#o.progress);
    await this.#modal.renderAsync();
    await closed;
  }
}
