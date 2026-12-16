/**
 * The profile dialog (docs/accounts-design.md, Section 9, phase C): pilot
 * details with avatar reroll, password and email changes, signed-in
 * devices, data export and account deletion.
 */
import { AVATAR_SEED_MAX, type Profile, type SessionInfo } from '../../../shared/accounts-contract.ts';
import { COUNTRY_CODES } from '../../../shared/countries.ts';
import { type AccountsApi } from '../accounts/accounts-api.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import { deviceName } from '../accounts/device-name.ts';
import { randomSeed } from '../core/rng.ts';
import { errorContext, logger } from '../core/logger.ts';
import { authErrorText } from './auth-dialogs.ts';
import { renderAvatar } from './avatar-view.ts';
import { ShipColourPicker } from './ship-colour-picker.ts';
import { byId, setText } from './dom.ts';
import { getLocale, t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';
import { detach } from '../core/detach.ts';

export interface ProfileDialogOptions {
  readonly api: AccountsApi;
  readonly modals: ModalController;
  /** Show a short message in the shared account message dialog. */
  readonly message: (text: string) => Promise<unknown>;
  /** The account was signed out (deleted, or this device ended). */
  readonly onSignedOut: () => void;
  /** The nickname changed. */
  readonly onRenamed: (nickname: string) => void;
  /** The dialog opened; the statistics panel loads then. */
  readonly onOpened?: () => void;
  /** The profile was loaded or saved (ship colours follow it). */
  readonly onProfile?: (profile: Profile) => void;
}

const formatDate = (ms: number): string =>
  new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium' }).format(new Date(ms));

const formatDateTime = (ms: number): string =>
  new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));

const input = (id: string): HTMLInputElement => byId(id, HTMLInputElement);

export class ProfileDialog {
  readonly #o: ProfileDialogOptions;
  readonly dialog = byId('dlg-profile', HTMLDialogElement);
  readonly #deleteDialog = byId('dlg-delete', HTMLDialogElement);
  readonly #country = byId('profile-country', HTMLSelectElement);
  readonly #locale = byId('profile-locale', HTMLSelectElement);
  readonly #sessions = byId('profile-sessions', HTMLUListElement);
  readonly #colours = new ShipColourPicker();
  #profile: Profile | null = null;
  #avatarSeed = 0;
  #countryOptionsLocale: string | null = null;

  constructor(options: ProfileDialogOptions) {
    this.#o = options;
    this.#form('profile-form', 'profile-error', () => this.#saveProfile());
    this.#form('password-form', 'password-error', () => this.#changePassword());
    this.#form('email-form', 'email-error', () => this.#changeEmail());
    this.#form('delete-form', 'delete-error', () => this.#deleteAccount());
    byId('profile-reroll', HTMLButtonElement).addEventListener('click', () => {
      this.#avatarSeed = randomSeed() % (AVATAR_SEED_MAX + 1);
      renderAvatar(byId('profile-avatar', HTMLElement), this.#avatarSeed);
    });
    byId('profile-signout-all', HTMLButtonElement).addEventListener('click', () => {
      detach(this.#guard('devices-error', async () => {
        await this.#o.api.logout(true);
        this.#closeAll();
        this.#o.onSignedOut();
      }), 'profile.devicesRejected');
    });
    byId('profile-export', HTMLButtonElement).addEventListener('click', () => {
      detach(this.#guard('data-error', () => this.#export()), 'profile.exportRejected');
    });
    byId('profile-delete', HTMLButtonElement).addEventListener('click', () => {
      setText(byId('delete-error', HTMLElement), '');
      detach(this.#o.modals.open(this.#deleteDialog, { dismissable: true }), 'profile.dialogRejected');
    });
    byId('delete-cancel', HTMLButtonElement).addEventListener('click', () => {
      this.#o.modals.close(this.#deleteDialog);
    });
    byId('profile-close', HTMLButtonElement).addEventListener('click', () => {
      this.#o.modals.close(this.dialog);
    });
  }

  /** Load the profile and devices, then open the dialog. */
  async open(): Promise<void> {
    this.#fillCountries();
    for (const id of ['profile-error', 'password-error', 'email-error', 'devices-error', 'data-error']) {
      setText(byId(id, HTMLElement), '');
    }
    try {
      this.#show(await this.#o.api.profile());
      await this.#loadSessions();
    } catch (error) {
      await this.#o.message(authErrorText(error));
      return;
    }
    detach(this.#o.modals.open(this.dialog, { dismissable: true }), 'profile.dialogRejected');
    this.#o.onOpened?.();
  }

  #show(profile: Profile): void {
    this.#profile = profile;
    for (const id of ['password-username', 'email-username', 'mfa-username', 'delete-username']) {
      input(id).value = profile.email;
    }
    this.#colours.show(profile);
    this.#o.onProfile?.(profile);
    this.#avatarSeed = profile.avatarSeed;
    renderAvatar(byId('profile-avatar', HTMLElement), profile.avatarSeed);
    setText(byId('profile-title', HTMLElement), profile.nickname);
    setText(
      byId('profile-meta', HTMLElement),
      t('profile.meta', { tier: t(`auth.tier.${profile.tier}`), date: formatDate(profile.joinedAt), email: profile.email }),
    );
    const nickname = input('profile-nickname');
    nickname.value = profile.nickname;
    nickname.readOnly = profile.nicknameChangeAt !== null;
    setText(
      byId('profile-nickname-hint', HTMLElement),
      profile.nicknameChangeAt === null
        ? t('profile.nicknameRule')
        : t('profile.nicknameWait', { date: formatDate(profile.nicknameChangeAt) }),
    );
    this.#country.value = profile.country ?? '';
    this.#locale.value = profile.locale;
    input('profile-public').checked = profile.public;
  }

  #fillCountries(): void {
    const locale = getLocale();
    if (this.#countryOptionsLocale === locale) return;
    this.#countryOptionsLocale = locale;
    const names = new Intl.DisplayNames([locale], { type: 'region' });
    const options = COUNTRY_CODES.map((code) => ({ code, name: names.of(code) ?? code })).toSorted((a, b) =>
      a.name.localeCompare(b.name, locale),
    );
    const none = new Option(t('profile.noCountry'), '');
    this.#country.replaceChildren(none, ...options.map(({ code, name }) => new Option(name, code)));
  }

  async #loadSessions(): Promise<void> {
    const sessions = await this.#o.api.sessions();
    this.#sessions.replaceChildren(...sessions.map((s) => this.#sessionItem(s)));
  }

  #sessionItem(session: SessionInfo): HTMLLIElement {
    const item = document.createElement('li');
    const label = document.createElement('span');
    const { browser, system } = deviceName(session.userAgent);
    const device =
      browser !== null && system !== null
        ? t('profile.deviceOn', { browser, system })
        : (browser ?? system ?? t('profile.unknownDevice'));
    setText(label, `${session.current ? `${t('profile.thisDevice')}: ` : ''}${device}. ${t('profile.lastSeen', { date: formatDateTime(session.lastSeen) })}`);
    item.append(label);
    if (!session.current) {
      const end = document.createElement('button');
      end.type = 'button';
      end.className = 'button button-small';
      setText(end, t('auth.signout'));
      end.addEventListener('click', () => {
        detach(this.#guard('devices-error', async () => {
          await this.#o.api.endSession(session.id);
          await this.#loadSessions();
        }), 'profile.devicesRejected');
      });
      item.append(end);
    }
    return item;
  }

  async #saveProfile(): Promise<void> {
    const old = this.#profile;
    if (old === null) return;
    const nickname = input('profile-nickname').value.trim();
    const country = this.#country.value;
    const locale = this.#locale.value === 'hr' ? 'hr' : 'en';
    const updated = await this.#o.api.updateProfile({
      ...(nickname === old.nickname ? {} : { nickname }),
      avatarSeed: this.#avatarSeed,
      country: COUNTRY_CODES.find((c) => c === country) ?? null,
      locale,
      public: input('profile-public').checked,
      ...this.#colours.update(),
    });
    this.#show(updated);
    if (updated.nickname !== old.nickname) this.#o.onRenamed(updated.nickname);
    this.#ok('profile-error', t('profile.saved'));
  }

  async #changePassword(): Promise<void> {
    await this.#o.api.changePassword(input('password-current').value, input('password-next').value);
    input('password-current').value = '';
    input('password-next').value = '';
    await this.#loadSessions();
    this.#ok('password-error', t('profile.passwordChanged'));
  }

  async #changeEmail(): Promise<void> {
    await this.#o.api.requestEmailChange(input('email-new').value, input('email-password').value, getLocale());
    input('email-password').value = '';
    this.#ok('email-error', t('profile.emailLinkSent'));
  }

  async #export(): Promise<void> {
    const text = await this.#o.api.exportData();
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'star-eater-account.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  async #deleteAccount(): Promise<void> {
    await this.#o.api.deleteAccount(input('delete-password').value);
    input('delete-password').value = '';
    input('delete-confirm').checked = false;
    this.#closeAll();
    this.#o.onSignedOut();
    await this.#o.message(t('delete.done'));
  }

  /** A success note in a form's message line. */
  #ok(id: string, text: string): void {
    const line = byId(id, HTMLElement);
    line.dataset['ok'] = 'true';
    setText(line, text);
  }

  #closeAll(): void {
    if (this.#deleteDialog.open) this.#o.modals.close(this.#deleteDialog);
    if (this.dialog.open) this.#o.modals.close(this.dialog);
  }

  #form(formId: string, errorId: string, action: () => Promise<void>): void {
    byId(formId, HTMLFormElement).addEventListener('submit', (event) => {
      event.preventDefault();
      detach(this.#guard(errorId, action, byId(formId, HTMLFormElement)), 'profile.actionRejected');
    });
  }

  async #guard(errorId: string, action: () => Promise<void>, form: HTMLElement | null = null): Promise<void> {
    const buttons = form === null ? [] : [...form.querySelectorAll('button')];
    for (const b of buttons) b.disabled = true;
    const error = byId(errorId, HTMLElement);
    delete error.dataset['ok'];
    setText(error, '');
    try {
      await action();
    } catch (failure) {
      if (!(failure instanceof AccountsError)) logger.error('accounts.profileFailed', errorContext(failure));
      // Inside the profile, 401 means a wrong current password or an expired sign-in.
      const unauthorized = failure instanceof AccountsError && failure.code === 'unauthorized';
      setText(error, unauthorized ? t('profile.wrongPassword') : authErrorText(failure));
    } finally {
      for (const b of buttons) b.disabled = false;
    }
  }
}
