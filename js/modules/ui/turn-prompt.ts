/**
 * Asks the player to turn a phone or tablet that is held upright (`#dlg-turn`).
 * It lies over every other window, at the start and during a run, and goes away
 * by itself once the device is sideways. The boot script may have opened it
 * already; its buttons work from now on. Where the browser can hold the screen, a
 * button turns it; a player who has to stay upright can say so.
 */
import type { QueryWatch } from '../app/landscape-play.ts';
import { byId } from './dom.ts';

export interface TurnPromptOptions {
  readonly touch: Pick<QueryWatch, 'matches'>;
  readonly portrait: QueryWatch;
  /** The player's `landscapeLock` setting. */
  readonly wanted: () => boolean;
  /** The browser can turn the screen itself. */
  readonly canTurn: boolean;
  /** Turn the screen, from the tap on the button. */
  readonly turn: () => void;
  /** The player stays upright: turn the setting off. */
  readonly stay: () => void;
  /** Nothing is asked (any more): what waited for the answer may go on. */
  readonly settled?: () => void;
}

export class TurnPrompt {
  readonly #dialog = byId('dlg-turn', HTMLDialogElement);
  readonly #o: TurnPromptOptions;

  constructor(options: TurnPromptOptions) {
    this.#o = options;
    const turn = byId('turn-play', HTMLButtonElement);
    turn.hidden = !options.canTurn;
    turn.disabled = false;
    turn.addEventListener('click', options.turn);
    const stay = byId('turn-stay', HTMLButtonElement);
    stay.disabled = false;
    stay.addEventListener('click', () => {
      options.stay();
      this.sync();
    });
    // An answer is needed: Escape and the back button would leave the game behind the question.
    this.#dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
    });
    options.portrait.addEventListener('change', () => {
      this.sync();
    });
    // A window that opens later would lie over the question.
    new MutationObserver((changes) => {
      if (changes.some(({ target }) => target !== this.#dialog && target instanceof HTMLDialogElement && target.open)) this.#raise();
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    this.sync();
  }

  sync(): void {
    const { touch, portrait, wanted } = this.#o;
    const ask = touch.matches && portrait.matches && wanted();
    if (ask && !this.#dialog.open) this.#dialog.showModal();
    if (ask) return;
    if (this.#dialog.open) this.#dialog.close();
    this.#o.settled?.();
  }

  #raise(): void {
    if (this.#dialog.open) this.#dialog.close();
    this.sync();
  }
}
