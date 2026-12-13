/**
 * The one Endless run on the title screen (spec 20.2). "Start Endless"
 * becomes "Continue Endless from level N" while a run exists, and a
 * separate "New Endless run" button asks for confirmation before the run
 * is reset. Cancel has the focus and Escape cancels; only "Start new run"
 * resets anything.
 */
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';

export interface EndlessRunViewOptions {
  readonly modals: ModalController;
  /** Whether Endless Mode is unlocked on this device. */
  readonly unlocked: () => boolean;
  /** The level the run continues from, or null with no run (device or account). */
  readonly runLevel: () => number | null;
  /** Removes the run everywhere; rejects when the account's save cannot be removed. */
  readonly reset: () => Promise<void>;
  /** The run was reset: start a new one. */
  readonly startNew: () => void;
}

export class EndlessRunView {
  readonly #o: EndlessRunViewOptions;
  readonly #start = byId('intro-endless', HTMLButtonElement);
  readonly #fresh = byId('intro-new-endless', HTMLButtonElement);
  readonly #dialog = byId('dlg-new-endless', HTMLDialogElement);
  readonly #error = byId('intro-saves-error', HTMLElement);

  constructor(options: EndlessRunViewOptions) {
    this.#o = options;
    this.#fresh.addEventListener('click', () => {
      detach(this.#newRun(), 'endless.newRunRejected');
    });
  }

  async #newRun(): Promise<void> {
    if (await this.confirmNewRun()) this.#o.startNew();
  }

  /** Whether the player has an Endless run (on this device or the account). */
  hasRun(): boolean {
    return this.#o.runLevel() !== null;
  }

  /** Redraw the two buttons; also after a language change or a sync. */
  render(): void {
    const unlocked = this.#o.unlocked();
    const level = this.#o.runLevel();
    this.#start.hidden = !unlocked;
    this.#fresh.hidden = !unlocked || level === null;
    if (level === null) {
      this.#start.dataset['i18n'] = 'intro.endless';
      setText(this.#start, t('intro.endless'));
    } else {
      delete this.#start.dataset['i18n'];
      setText(this.#start, t('saves.continueEndless', { level }));
    }
  }

  /** Asks, then resets on "Start new run"; true when the run was reset. */
  async confirmNewRun(): Promise<boolean> {
    setText(this.#error, '');
    const choice = await this.#o.modals.open(this.#dialog, { dismissable: true });
    if (choice !== 'confirm') return false;
    try {
      await this.#o.reset();
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      logger.warning('endless.resetFailed', errorContext(error));
      setText(this.#error, t('newEndless.failed'));
      return false;
    }
    this.render();
    return true;
  }
}
