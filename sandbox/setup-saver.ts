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

const REFUSED: Partial<Record<AccountsError['code'], string>> = {
  unauthorized: 'Sign in to the game as an admin first, then try again.',
  forbidden: 'Only admins can save for the game.',
  mfaRequired: 'Open Staff tools in the game and enter your code first, then try again.',
  badRequest: 'The server refused this setup: a value is outside its limits.',
  conflict: 'This version no longer fits the game.',
  notFound: 'The server cannot save setups yet.',
  offline: 'The server cannot be reached.',
};

export interface SetupSaverOptions {
  /** Null when the site has no server. */
  readonly api: SetupApi | null;
  /** The setup on show; throws an Error with a sentence for the user when the game cannot use it. */
  readonly current: () => GameSetup;
  readonly confirm: (question: string) => boolean;
}

function button(text: string, act: () => void): HTMLButtonElement {
  const made = document.createElement('button');
  made.type = 'button';
  made.className = 'btn sec';
  made.textContent = text;
  made.addEventListener('click', act);
  return made;
}

const when = (ms: number): string => new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));

const nameOf = ({ id, original, restoredFrom }: SavedVersion): string =>
  `Version ${String(id)}${original ? ", the game's own files" : ''}${restoredFrom === null ? '' : `, version ${String(restoredFrom)} again`}`;

export class SetupSaver {
  readonly #o: SetupSaverOptions;
  readonly #status = document.createElement('p');
  readonly #versions = document.createElement('ol');
  readonly #buttons: HTMLElement;

  constructor(host: HTMLElement, options: SetupSaverOptions) {
    this.#o = options;
    this.#status.setAttribute('role', 'status');
    this.#versions.className = 'setup-versions';
    this.#buttons = document.createElement('div');
    this.#buttons.className = 'btn-row';
    host.append(this.#buttons, this.#status, this.#versions);
    const { api } = options;
    if (api === null) {
      this.#status.textContent = 'This copy of the site has no server to save to.';
      return;
    }
    this.#buttons.append(
      button('Save for the Game', () => {
        this.#run('Every player gets the setup on show. Save it for the game?', () => api.save(this.#o.current()), 'Saved. Players get it when they next open the game.');
      }),
      button("Use the Game's Own Files", () => {
        this.#run("Every player goes back to the setup in the game's own files. Continue?", () => api.save(null), "Players get the game's own setup when they next open the game.");
      }),
      button('Show Versions', () => {
        this.#run(null, () => api.versions(), '');
      }),
    );
  }

  #run(question: string | null, act: () => Promise<SavedVersion[]>, done: string): void {
    if (question !== null && !this.#o.confirm(question)) return;
    detach(this.#guard(act, done), 'sandbox.setupRejected');
  }

  async #guard(act: () => Promise<SavedVersion[]>, done: string): Promise<void> {
    try {
      this.#status.textContent = 'Working...';
      const versions = await act();
      this.#show(versions);
      this.#status.textContent = versions.length === 0 ? "Nothing saved yet: players have the game's own files." : done;
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      this.#status.textContent = error instanceof AccountsError ? REFUSED[error.code] ?? 'The server did not save it. Try again later.' : error.message;
    }
  }

  #show(versions: readonly SavedVersion[]): void {
    const { api } = this.#o;
    this.#versions.replaceChildren(...versions.map((version, at) => {
      const item = document.createElement('li');
      item.append(`${nameOf(version)}. ${when(version.createdAt)}, ${version.by ?? 'a former admin'}. `);
      if (at === 0) item.append('In use.');
      else if (api !== null) {
        item.append(button(`Use Version ${String(version.id)}`, () => {
          this.#run(`Every player gets version ${String(version.id)} again. Continue?`, () => api.restore(version.id), `Version ${String(version.id)} is back.`);
        }));
      }
      return item;
    }));
  }
}
