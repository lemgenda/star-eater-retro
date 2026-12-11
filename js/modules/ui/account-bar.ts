/**
 * The account line on the title screen: who is signed in, and the sign-in
 * and sign-out buttons. Owns the dialogs' wiring so the orchestrator only
 * constructs it (docs/accounts-design.md, phase B).
 */
import type { Me } from '../../../shared/accounts-contract.ts';
import { AccountsApi } from '../accounts/accounts-api.ts';
import { takeAuthLink } from '../accounts/auth-link.ts';
import { errorContext, logger } from '../core/logger.ts';
import { AuthDialogs } from './auth-dialogs.ts';
import { byId, setText } from './dom.ts';
import { ProfileDialog } from './profile-dialog.ts';
import { getLocale, t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';

export class AccountBar {
  readonly #bar = byId('intro-account-bar', HTMLElement);
  readonly #label = byId('intro-account', HTMLElement);
  readonly #signIn = byId('intro-signin', HTMLButtonElement);
  readonly #signOut = byId('intro-signout', HTMLButtonElement);
  readonly #profileButton = byId('intro-profile', HTMLButtonElement);
  readonly #api: AccountsApi;
  readonly #dialogs: AuthDialogs;
  readonly #profile: ProfileDialog;
  #me: Me | null = null;

  constructor(apiBase: string, modals: ModalController) {
    this.#api = new AccountsApi(apiBase);
    this.#dialogs = new AuthDialogs({
      api: this.#api,
      modals,
      locale: getLocale,
      onAccount: (me) => {
        this.#me = me;
        this.render();
      },
    });
    this.#signIn.addEventListener('click', () => {
      this.#dialogs.openSignIn();
    });
    this.#profile = new ProfileDialog({
      api: this.#api,
      modals,
      message: (text) => this.#dialogs.showMessage(text),
      onSignedOut: () => {
        this.#me = null;
        this.render();
      },
      onRenamed: (nickname) => {
        if (this.#me !== null) this.#me = { ...this.#me, nickname };
        this.render();
      },
    });
    this.#signOut.addEventListener('click', () => {
      void this.#dialogs.signOut();
    });
    this.#profileButton.addEventListener('click', () => {
      void this.#profile.open();
    });
    this.#bar.hidden = false;
  }

  get account(): Me | null {
    return this.#me;
  }

  /** Restore the session and act on an email link in the address bar. */
  async start(): Promise<void> {
    const link = takeAuthLink(location, history);
    try {
      this.#me = await this.#api.me();
    } catch (error) {
      logger.warning('accounts.meFailed', errorContext(error));
    }
    this.render();
    if (link !== null) await this.#dialogs.handleLink(link);
  }

  /** Redraw the line; also called after a language change. */
  render(): void {
    const me = this.#me;
    setText(this.#label, me === null ? '' : t('auth.signedInAs', { name: me.nickname, tier: t(`auth.tier.${me.tier}`) }));
    this.#signIn.hidden = me !== null;
    this.#signOut.hidden = me === null;
    this.#profileButton.hidden = me === null;
  }
}
