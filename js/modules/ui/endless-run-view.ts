/**
 * The start screen's Survival buttons (spec 20.2; `endless` in the code).
 * Survival needs an account (`survival-gate.ts`), but not a finished campaign:
 * a player without one confirms that the run starts without the bonus perk. "Start Survival"
 * becomes "Resume Survival run" once a run exists, and "New Survival run"
 * appears beside it. The new-run dialog names what is reset and what is kept;
 * Cancel has the focus and Escape cancels, so only an explicit
 * confirmation drops the stored run.
 */
import { detach } from '../core/detach.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { hasEndlessRun, resetEndlessRun } from '../endless/endless-run.ts';
import { byId, labelOf } from './dom.ts';
import { t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';
import type { SurvivalGate } from './survival-gate.ts';

export interface EndlessRunViewOptions {
  readonly storage: StoragePort;
  readonly modals: Pick<ModalController, 'open' | 'close'>;
  /** The start screen, closed with the `endless` choice after a confirmed new run. */
  readonly intro: HTMLDialogElement;
  /** Sends a guest to registration. */
  readonly gate: Pick<SurvivalGate, 'closed' | 'prompt'>;
}

export class EndlessRunView {
  readonly #o: EndlessRunViewOptions;
  readonly #start = byId('intro-endless', HTMLButtonElement);
  readonly #fresh = byId('intro-new-endless', HTMLButtonElement);
  readonly dialog = byId('dlg-new-run', HTMLDialogElement);
  readonly optOut = byId('dlg-opt-out', HTMLDialogElement);
  #campaignFinished = false;
  #skipsCampaign = false;
  /** The player chose to skip the campaign on this page: asked once, also across a sign-in. */
  #optedOut = false;

  constructor(options: EndlessRunViewOptions) {
    this.#o = options;
    this.#start.addEventListener('click', (event) => {
      const asks = this.#skipsCampaign && !this.#optedOut;
      if (!asks && !this.#o.gate.closed) return;
      event.preventDefault();
      if (!asks) {
        this.#o.gate.prompt();
        return;
      }
      const chosen = this.#o.modals.open(this.optOut, { dismissable: true }).then((choice) => {
        if (choice !== 'confirm') return;
        this.#optedOut = true;
        if (this.#o.gate.closed) this.#o.gate.prompt();
        else this.#o.modals.close(this.#o.intro, 'endless');
      });
      detach(chosen, 'optOut.dialogRejected');
    });
    this.#fresh.addEventListener('click', () => {
      if (this.#o.gate.closed) {
        this.#o.gate.prompt();
        return;
      }
      const chosen = this.#o.modals.open(this.dialog, { dismissable: true }).then((choice) => {
        this.#chosen(choice);
      });
      detach(chosen, 'newRun.dialogRejected');
    });
  }

  /** Show the Survival buttons for the current state. */
  sync(campaignFinished: boolean): void {
    const run = hasEndlessRun(this.#o.storage);
    this.#campaignFinished = campaignFinished;
    this.#skipsCampaign = !campaignFinished && !run;
    this.#fresh.hidden = !run;
    const key = run ? 'intro.endlessResume' : 'intro.endless';
    const label = labelOf(this.#start);
    label.dataset['i18n'] = key;
    label.textContent = t(key);
  }

  #chosen(choice: string): void {
    if (choice !== 'confirm') return;
    resetEndlessRun(this.#o.storage);
    this.sync(this.#campaignFinished);
    this.#o.modals.close(this.#o.intro, 'endless');
  }
}
