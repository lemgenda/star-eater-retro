/**
 * The start screen as a question: which run? Closing it without a choice shows
 * the empty arena with one button that opens it again.
 */
import { byId } from './dom.ts';

export class StartMenu {
  readonly #reopen = byId('open-menu', HTMLButtonElement);
  readonly #ask: () => Promise<string>;

  /** `ask` shows the start screen and resolves with its return value, empty when it was closed. */
  constructor(ask: () => Promise<string>) {
    this.#ask = ask;
  }

  async choose(): Promise<string> {
    let choice = await this.#ask();
    while (choice === '') {
      await this.#reopened();
      choice = await this.#ask();
    }
    return choice;
  }

  #reopened(): Promise<void> {
    this.#reopen.hidden = false;
    this.#reopen.focus();
    return new Promise((resolve) => {
      this.#reopen.addEventListener('click', () => {
        this.#reopen.hidden = true;
        resolve();
      }, { once: true });
    });
  }
}
