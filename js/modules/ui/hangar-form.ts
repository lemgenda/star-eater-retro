/** Saves the hangar's ship form to the account. */
import type { Profile } from '../../../shared/accounts-contract.ts';
import type { AccountsApi } from '../accounts/accounts-api.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { authErrorText } from './auth-dialogs.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
import { ShipLoadoutForm } from './ship-loadout-form.ts';

export class HangarForm {
  /** Hears the saved profile. */
  onSaved: (profile: Profile) => void = () => undefined;
  readonly #api: Pick<AccountsApi, 'updateProfile'>;
  readonly #ship = new ShipLoadoutForm();
  readonly #message = byId('hangar-error', HTMLElement);
  readonly #submit = byId('hangar-form', HTMLFormElement).querySelector('button');
  #profile: Profile | null = null;

  constructor(api: Pick<AccountsApi, 'updateProfile'>) {
    this.#api = api;
    byId('hangar-form', HTMLFormElement).addEventListener('submit', (event) => {
      event.preventDefault();
      detach(this.#save(), 'hangar.saveRejected');
    });
  }

  show(profile: Profile | null): void {
    this.#profile = profile;
    this.refresh();
  }

  /** Show the saved choice again, for the style now on screen. */
  refresh(): void {
    this.#say('', false);
    this.#ship.show(this.#profile);
  }

  async #save(): Promise<void> {
    const update = this.#ship.update();
    this.#say('', false);
    // Santa chosen again in Modern leaves nothing to send.
    if (Object.keys(update).length === 0) {
      this.#say(t('ship.saved'), true);
      return;
    }
    if (this.#submit !== null) this.#submit.disabled = true;
    try {
      this.onSaved(await this.#api.updateProfile(update));
      this.#say(t('ship.saved'), true);
    } catch (error) {
      if (!(error instanceof AccountsError)) logger.error('hangar.saveFailed', errorContext(error));
      this.#say(authErrorText(error), false);
    } finally {
      if (this.#submit !== null) this.#submit.disabled = false;
    }
  }

  #say(text: string, ok: boolean): void {
    if (ok) this.#message.dataset['ok'] = 'true';
    else delete this.#message.dataset['ok'];
    setText(this.#message, text);
  }
}
