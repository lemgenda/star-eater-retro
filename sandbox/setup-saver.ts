/**
 * "Save for the Game" in the sandbox: an admin gives every player the setup on
 * show, sees who saved what, and brings an older version back. The server
 * checks the admin, the second factor and the setup.
 */
import { AccountsError } from '../js/modules/accounts/api-transport.ts';
import type { SetupApi } from '../js/modules/config/saved-setup.ts';
import { detach } from '../js/modules/core/detach.ts';
import type { GameSetup } from '../shared/game-setup.ts';
import type { SavedVersion } from '../shared/version-list.ts';
import { refusal, savedBy, versionName } from './saved-versions.ts';

const REFUSED: Partial<Record<AccountsError['code'], string>> = {
  forbidden: 'Only admins can save for the game.',
  badRequest: 'The server refused this setup: a value is outside its limits.',
  notFound: 'The server cannot save setups yet.',
};

export interface SetupSaverOptions {
  /** Null when the site has no server. */
  readonly api: SetupApi | null;
  /** The setup on show; throws an Error with a sentence for the user when the game cannot use it. */
  readonly current: () => GameSetup;
  /** Resolves to true when the user agrees. */
  readonly confirm: (question: string, text: string) => Promise<boolean>;
}

function button(text: string, act: () => void): HTMLButtonElement {
  const made = document.createElement('button');
  made.type = 'button';
  made.textContent = text;
  made.addEventListener('click', act);
  return made;
}

export class SetupSaver {
  readonly #o: SetupSaverOptions;
  readonly #status = document.createElement('p');
  readonly #versions = document.createElement('ol');
  readonly #buttons: HTMLElement;

  constructor(host: HTMLElement, options: SetupSaverOptions) {
    this.#o = options;
    this.#status.setAttribute('role', 'status');
    this.#versions.className = 'setup-versions';
    this.#versions.dataset['rows'] = '';
    this.#buttons = document.createElement('div');
    this.#buttons.className = 'sb-buttons';
    host.append(this.#buttons, this.#status, this.#versions);
    const { api } = options;
    if (api === null) {
      this.#status.textContent = 'This copy of the site has no server to save to.';
      return;
    }
    this.#buttons.append(
      button('Save for the game', () => {
        this.#ask('Save for the game?', 'Every player gets the setup on show.', () => api.save(this.#o.current()), 'Saved. Players get it when they next open the game.');
      }),
      button("Use the game's own files", () => {
        this.#ask("Use the game's own files?", 'Every player goes back to the setup of the game.', () => api.save(null), "Players get the game's own setup when they next open the game.");
      }),
      button('Show versions', () => {
        detach(this.#guard(() => api.versions(), ''), 'sandbox.setupRejected');
      }),
    );
  }

  #ask(question: string, text: string, act: () => Promise<SavedVersion[]>, done: string): void {
    detach(this.#o.confirm(question, text).then(async (yes) => {
      if (yes) await this.#guard(act, done);
    }), 'sandbox.setupRejected');
  }

  async #guard(act: () => Promise<SavedVersion[]>, done: string): Promise<void> {
    try {
      this.#status.textContent = 'Working...';
      const versions = await act();
      this.#show(versions);
      this.#status.textContent = versions.length === 0 ? "Nothing saved yet: players have the game's own files." : done;
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      this.#status.textContent = error instanceof AccountsError ? refusal(error, REFUSED, 'The server did not save it. Try again later.') : error.message;
    }
  }

  #show(versions: readonly SavedVersion[]): void {
    const { api } = this.#o;
    this.#versions.replaceChildren(...versions.map((version, at) => {
      const item = document.createElement('li');
      item.append(`${versionName(version, "the game's own files")}. ${savedBy(version)}. `);
      if (at === 0) item.append('In use.');
      else if (api !== null) {
        item.append(button(`Use version ${String(version.id)}`, () => {
          this.#ask(`Use version ${String(version.id)}?`, 'Every player gets this version again.', () => api.restore(version.id), `Version ${String(version.id)} is back.`);
        }));
      }
      return item;
    }));
  }
}
