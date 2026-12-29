/**
 * The admin's side of the difficulty panel: publish what is on show, go back
 * to the game's own numbers or to an older version. Each asks first; the
 * server checks the admin, the second factor and every number.
 */
import { AccountsError } from '../js/modules/accounts/api-transport.ts';
import type { DifficultyApi } from '../js/modules/config/published-difficulty.ts';
import { detach } from '../js/modules/core/detach.ts';
import type { DifficultySettings } from '../shared/difficulty-settings.ts';
import type { SavedVersion } from '../shared/version-list.ts';
import { element } from './elements.ts';
import { refusal, savedBy, versionName } from './saved-versions.ts';

const REFUSED: Partial<Record<AccountsError['code'], string>> = {
  forbidden: 'Only admins can publish.',
  badRequest: 'The server refused these numbers: one is outside its limits.',
  notFound: 'The server cannot keep difficulty settings yet.',
};

export interface PublisherOptions {
  readonly api: DifficultyApi;
  readonly list: HTMLElement;
  /** Resolves to true when the user agrees. */
  readonly confirm: (question: string, text: string) => Promise<boolean>;
  readonly say: (text: string) => void;
  /** What players have now; null is the game's own file. */
  readonly published: (settings: DifficultySettings | null) => void;
}

const NEXT_LEVEL = 'Every Survival run uses the numbers from its next level. Your name goes into the staff log.';

export class DifficultyPublisher {
  readonly #o: PublisherOptions;

  constructor(options: PublisherOptions) {
    this.#o = options;
  }

  /** What players have, and the versions when the user may see them. */
  async load(): Promise<void> {
    await this.#guard(async () => {
      this.#o.published(await this.#o.api.current());
    });
    await this.#guard(async () => {
      this.#show(await this.#o.api.versions());
    });
  }

  async publish(settings: DifficultySettings): Promise<void> {
    await this.#change('Publish for all players?', () => this.#o.api.save(settings), 'Published for all players.');
  }

  async factory(): Promise<void> {
    await this.#change('Give all players the factory numbers?', () => this.#o.api.save(null), 'All players have the factory numbers.');
  }

  async #change(question: string, act: () => Promise<SavedVersion[]>, done: string): Promise<void> {
    if (!(await this.#o.confirm(question, NEXT_LEVEL))) return;
    await this.#guard(async () => {
      this.#o.say('Working...');
      this.#show(await act());
      this.#o.published(await this.#o.api.current());
      this.#o.say(done);
    });
  }

  async #guard(act: () => Promise<void>): Promise<void> {
    try {
      await act();
    } catch (error) {
      if (!(error instanceof AccountsError)) throw error;
      this.#o.say(refusal(error, REFUSED, 'The server did not answer as expected. Try again later.'));
    }
  }

  #show(versions: readonly SavedVersion[]): void {
    this.#o.list.replaceChildren(...versions.map((version, at) => {
      const item = element('li');
      const text = element('span', '', `${versionName(version, 'factory numbers')}. ${savedBy(version)}.`);
      item.append(text);
      if (at === 0) {
        text.append(' In use.');
        return item;
      }
      const back = element('button', '', 'Bring back');
      back.type = 'button';
      back.setAttribute('aria-label', `Bring back version ${String(version.id)}`);
      back.addEventListener('click', () => {
        detach(this.#change(`Bring version ${String(version.id)} back for all players?`, () => this.#o.api.restore(version.id), `Version ${String(version.id)} is back.`), 'sandbox.difficultyRejected');
      });
      item.append(back);
      return item;
    }));
  }
}
