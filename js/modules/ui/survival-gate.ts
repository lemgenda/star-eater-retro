/**
 * Survival needs an account (owner, 2026-12-24). A guest who wants to play it
 * is asked to register or sign in first. The Worker refuses the run as well
 * (`create-run.ts`); a build without accounts has nothing to ask for.
 */
import { detach } from '../core/detach.ts';
import { byId } from './dom.ts';
import type { ModalController } from './modal-controller.ts';

export interface SurvivalGateOptions {
  readonly modals: Pick<ModalController, 'open' | 'close'>;
  /** Accounts exist here and nobody is signed in. */
  readonly isGuest: () => boolean;
  readonly register: () => void;
  readonly signIn: () => void;
}

export class SurvivalGate {
  readonly dialog = byId('dlg-survival-account', HTMLDialogElement);
  readonly #o: SurvivalGateOptions;

  constructor(options: SurvivalGateOptions) {
    this.#o = options;
  }

  get closed(): boolean {
    return this.#o.isGuest();
  }

  /** Ask the guest to register, over the start screen. */
  prompt(): void {
    const chosen = this.#o.modals.open(this.dialog, { dismissable: true }).then((choice) => {
      if (choice === 'register') this.#o.register();
      else if (choice === 'signin') this.#o.signIn();
    });
    detach(chosen, 'survivalGate.dialogRejected');
  }

  /** The account changed: a prompt that no longer applies goes away. */
  sync(): void {
    if (!this.closed) this.#o.modals.close(this.dialog);
  }
}
