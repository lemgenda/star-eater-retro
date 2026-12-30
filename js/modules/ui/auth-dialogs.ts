/**
 * The account window: sign-in and sign-up, with forgot-password, first-time
 * setup and new-password as steps (docs/accounts-design.md, Section 4). Every form uses native
 * validation first; the Worker checks again and its error codes become
 * readable messages here.
 */
import type { Me } from '../../../shared/accounts-contract.ts';
import type { Locale } from '../../../shared/locales.ts';
import { AccountsApi, type SetupStep } from '../accounts/accounts-api.ts';
import { AccountsError, type AccountsErrorCode } from '../accounts/api-transport.ts';
import type { AuthLink } from '../accounts/auth-link.ts';
import { errorContext, logger } from '../core/logger.ts';
import { byId, setText } from './dom.ts';
import { focusFirst, HoloPages } from './holo/holo-pages.ts';
import { getLocale, t } from './i18n.ts';
import { formatMessageBody } from './message-format.ts';
import type { ModalController } from './modal-controller.ts';
import type { StringKey } from './strings-en.ts';
import { detach } from '../core/detach.ts';

export interface AuthDialogOptions {
  readonly api: AccountsApi;
  readonly modals: ModalController;
  readonly locale: () => Locale;
  /** The signed-in account changed (null when signed out). */
  readonly onAccount: (me: Me | null) => void;
}

interface FormParts {
  readonly page: HTMLElement;
  readonly form: HTMLFormElement;
  readonly error: HTMLElement;
}

const parts = (name: string): FormParts => ({
  page: byId(`${name}-page`, HTMLElement),
  form: byId(`${name}-form`, HTMLFormElement),
  error: byId(`${name}-error`, HTMLElement),
});

/** A ban notice with its reason and, for a timed ban, the end date. */
function banText(error: AccountsError): string {
  const reason = error.reason ?? '';
  if (error.retryAfter === null) return t('auth.error.bannedForever', { reason });
  const until = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(Date.now() + error.retryAfter * 1000),
  );
  return t('auth.error.banned', { reason, date: until });
}

/** Error codes with their own message; every other code reads as a generic failure. */
const ERROR_TEXT: Partial<Record<AccountsErrorCode, StringKey>> = {
  unauthorized: 'auth.error.unauthorized',
  conflict: 'auth.error.conflict',
  weakPassword: 'auth.error.weakPassword',
  passwordLength: 'auth.error.passwordLength',
  nicknameRejected: 'auth.error.nicknameRejected',
  linkInvalid: 'auth.error.linkInvalid',
  noToken: 'auth.error.noToken',
  rateLimited: 'auth.error.rateLimited',
  unavailable: 'auth.error.unavailable',
  offline: 'auth.error.offline',
  mfaRequired: 'auth.error.mfaRequired',
};

export function authErrorText(error: unknown): string {
  if (!(error instanceof AccountsError)) return t('auth.error.other');
  if (error.code === 'banned') return banText(error);
  return t(ERROR_TEXT[error.code] ?? 'auth.error.other', { seconds: error.retryAfter ?? 60 });
}

export class AuthDialogs {
  readonly #dialog = byId('dlg-account', HTMLDialogElement);
  readonly #pages = new HoloPages(this.#dialog);
  readonly #o: AuthDialogOptions;
  readonly #signup = parts('signup');
  readonly #login = parts('login');
  readonly #forgot = parts('forgot');
  readonly #setup = parts('setup');
  readonly #reset = parts('reset');
  readonly #message = byId('dlg-auth-message', HTMLDialogElement);
  readonly #messageTitle = byId('auth-message-title', HTMLElement);
  readonly #messageText = byId('auth-message', HTMLElement);
  #resetToken = '';

  constructor(options: AuthDialogOptions) {
    this.#o = options;
    this.#wire(this.#signup, async () => {
      await this.#o.api.register(this.#value('signup-email'), this.#o.locale());
      this.#replaceWithMessage(t('auth.checkEmail'));
    });
    this.#wire(this.#login, async () => {
      const me = await this.#o.api.login(this.#value('login-email'), this.#value('login-password'));
      byId('login-password', HTMLInputElement).value = '';
      this.#o.modals.close(this.#dialog);
      this.#o.onAccount(me);
    });
    this.#wire(this.#forgot, async () => {
      await this.#o.api.forgot(this.#value('forgot-email'), this.#o.locale());
      this.#replaceWithMessage(t('auth.checkEmail'));
    });
    this.#wire(this.#setup, async () => {
      await this.#o.api.setup(
        this.#value('setup-nickname'),
        this.#value('setup-password'),
        this.#o.locale(),
        byId('setup-public', HTMLInputElement).checked,
        !byId('setup-consents', HTMLElement).hidden,
      );
      byId('setup-password', HTMLInputElement).value = '';
      this.#o.modals.close(this.#dialog);
      await this.showMessage(t('auth.setupDone'));
      this.openSignIn();
    });
    this.#wire(this.#reset, async () => {
      await this.#o.api.reset(this.#resetToken, this.#value('reset-password'));
      byId('reset-password', HTMLInputElement).value = '';
      this.#o.modals.close(this.#dialog);
      this.#o.onAccount(null);
      await this.showMessage(t('auth.resetDone'));
      this.openSignIn();
    });
    byId('login-link', HTMLButtonElement).addEventListener('click', () => {
      detach(this.#run(this.#login, async () => {
        const email = byId('login-email', HTMLInputElement);
        if (!email.reportValidity()) return;
        await this.#o.api.loginLink(email.value, this.#o.locale());
        this.#replaceWithMessage(t('auth.checkEmail'));
      }), 'accounts.loginLinkRejected');
    });
  }

  openSignIn(): void {
    this.#open(this.#login);
  }

  openSignUp(): void {
    this.#open(this.#signup);
  }

  /** Act on a link from an email: setup, sign-in or a new password. */
  async handleLink(link: AuthLink): Promise<void> {
    try {
      if (link.purpose === 'reset') {
        this.#resetToken = link.token;
        const username = byId('reset-username', HTMLInputElement);
        username.value = this.#value('forgot-email') || this.#value('login-email');
        this.#open(this.#reset);
        return;
      }
      if (link.purpose === 'email-change') {
        await this.#o.api.confirmEmailChange(link.token);
        await this.showMessage(t('profile.emailChanged'));
        return;
      }
      const result = await this.#o.api.useLink(link.purpose, link.token);
      if ('needsConsent' in result) this.#openSetup(result);
      else this.#o.onAccount(result);
    } catch (error) {
      await this.showMessage(authErrorText(error));
    }
  }

  async signOut(): Promise<void> {
    try {
      await this.#o.api.logout(false);
    } catch (error) {
      logger.warning('accounts.signOutFailed', errorContext(error));
    }
    this.#o.onAccount(null);
  }

  /** Invited accounts confirm the sign-up consents in the setup form. */
  #openSetup({ needsConsent, nickname }: SetupStep): void {
    if (nickname !== '') byId('setup-nickname', HTMLInputElement).value = nickname;
    byId('setup-consents', HTMLElement).hidden = !needsConsent;
    for (const id of ['setup-consent', 'setup-age']) byId(id, HTMLInputElement).required = needsConsent;
    this.#open(this.#setup);
  }

  #value(id: string): string {
    return byId(id, HTMLInputElement).value;
  }

  #open(p: FormParts): void {
    setText(p.error, '');
    this.#pages.show(p.page.id);
    if (!this.#dialog.open) detach(this.#o.modals.open(this.#dialog, { dismissable: true }), 'accounts.dialogRejected');
    focusFirst(p.page);
  }

  #replaceWithMessage(text: string): void {
    this.#o.modals.close(this.#dialog);
    detach(this.showMessage(text), 'accounts.messageRejected');
  }

  showMessage(text: string): Promise<string> {
    setText(this.#messageTitle, t('auth.messageHeading'));
    setText(this.#messageText, text);
    return this.#o.modals.open(this.#message, { dismissable: true });
  }

  /** Show a formatted announcement with its own heading and structured body. */
  showAnnouncement(title: string, body: string): Promise<string> {
    setText(this.#messageTitle, title);
    this.#messageText.replaceChildren(...formatMessageBody(body));
    return this.#o.modals.open(this.#message, { dismissable: true });
  }

  #wire(p: FormParts, action: () => Promise<void>): void {
    p.form.addEventListener('submit', (event) => {
      event.preventDefault();
      detach(this.#run(p, action), 'accounts.formRejected');
    });
  }

  async #run(p: FormParts, action: () => Promise<void>): Promise<void> {
    const buttons = [...p.form.querySelectorAll('button')];
    for (const b of buttons) b.disabled = true;
    setText(p.error, '');
    try {
      await action();
    } catch (error) {
      if (!(error instanceof AccountsError)) logger.error('accounts.formFailed', errorContext(error));
      setText(p.error, authErrorText(error));
    } finally {
      for (const b of buttons) b.disabled = false;
    }
  }
}
