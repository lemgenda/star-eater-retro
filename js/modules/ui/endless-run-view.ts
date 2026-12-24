/**
 * The start screen's Endless buttons (spec 20.2): "Start Endless" becomes
 * "Resume Endless run" once a run exists, and "New Endless run" appears
 * beside it. The new-run dialog names what is reset and what is kept;
 * Cancel has the focus and Escape cancels, so only an explicit
 * confirmation drops the stored run.
 */
import { detach } from '../core/detach.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { hasEndlessRun, resetEndlessRun } from '../endless/endless-run.ts';
import { byId, labelOf } from './dom.ts';
import { t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';

export interface EndlessRunViewOptions {
  readonly storage: StoragePort;
  readonly modals: Pick<ModalController, 'open' | 'close'>;
  /** The start screen, closed with the `endless` choice after a confirmed new run. */
  readonly intro: HTMLDialogElement;
}

export class EndlessRunView {
  readonly #o: EndlessRunViewOptions;
  readonly #start = byId('intro-endless', HTMLButtonElement);
  readonly #fresh = byId('intro-new-endless', HTMLButtonElement);
  readonly dialog = byId('dlg-new-run', HTMLDialogElement);

  constructor(options: EndlessRunViewOptions) {
    this.#o = options;
    this.#fresh.addEventListener('click', () => {
      const chosen = this.#o.modals.open(this.dialog, { dismissable: true }).then((choice) => {
        this.#chosen(choice);
      });
      detach(chosen, 'newRun.dialogRejected');
    });
  }

  /** Show the Endless buttons for the current state; `unlocked` is whether Endless is open to the player. */
  sync(unlocked: boolean): void {
    const run = unlocked && hasEndlessRun(this.#o.storage);
    this.#start.hidden = !unlocked;
    this.#fresh.hidden = !run;
    const key = run ? 'intro.endlessResume' : 'intro.endless';
    const label = labelOf(this.#start);
    label.dataset['i18n'] = key;
    label.textContent = t(key);
  }

  #chosen(choice: string): void {
    if (choice !== 'confirm') return;
    resetEndlessRun(this.#o.storage);
    this.sync(true);
    this.#o.modals.close(this.#o.intro, 'endless');
  }
}
