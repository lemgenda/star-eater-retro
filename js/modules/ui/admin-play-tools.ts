/**
 * The admin test-run options on the title screen (design Section 5):
 * invincible mode and a start level, shown only to accounts with the
 * `devTools` right. Either option makes the run a practice run.
 */
import { byId } from './dom.ts';

export interface PlayTools {
  readonly invincible: boolean;
  readonly startLevel: number | null;
}

export class AdminPlayTools {
  readonly #fieldset = byId('intro-admin', HTMLFieldSetElement);
  readonly #invincible = byId('admin-invincible', HTMLInputElement);
  readonly #level = byId('admin-level', HTMLInputElement);

  setAvailable(available: boolean): void {
    this.#fieldset.hidden = !available;
    if (!available) {
      this.#invincible.checked = false;
      this.#level.value = '';
    }
  }

  read(): PlayTools {
    if (this.#fieldset.hidden) return { invincible: false, startLevel: null };
    const level = this.#level.valueAsNumber;
    return { invincible: this.#invincible.checked, startLevel: Number.isInteger(level) && level >= 1 ? level : null };
  }
}
