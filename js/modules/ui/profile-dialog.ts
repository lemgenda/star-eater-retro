/**
 * The profile window (docs/accounts-design.md, Section 9, phase C): pilot
 * details with the pilot's portrait, and on the Account page password and email
 * changes, signed-in devices, data export and account deletion.
 */
import type { Profile, SessionInfo } from '../../../shared/accounts-contract.ts';
import { COUNTRY_CODES } from '../../../shared/countries.ts';
import { AGE_GROUPS, GENDERS } from '../../../shared/player-about.ts';
import { type AccountsApi } from '../accounts/accounts-api.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import { deviceName } from '../accounts/device-name.ts';
import { errorContext, logger } from '../core/logger.ts';
import { authErrorText } from './auth-dialogs.ts';
import { byId, setText } from './dom.ts';
import { HoloPages } from './holo/holo-pages.ts';
import { getLocale, t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';
import { saveFile } from './save-file.ts';
import { PilotPortrait } from './pilot-portrait.ts';
import { PilotApi } from '../accounts/pilot-api.ts';
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import { detach } from '../core/detach.ts';

export interface ProfileDialogOptions {
  readonly api: AccountsApi;
  readonly modals: ModalController;
  /** The style on show, for the pilot's portrait. */
  readonly style: () => VisualStyleId;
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
  /** A new pilot was paid for; so many Pilot Change Tokens are left. */
  readonly onPilotToken?: (left: number) => void;
}

const formatDate = (ms: number): string =>
  new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium' }).format(new Date(ms));

const formatDateTime = (ms: number): string =>
  new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));

/** Without "I would rather not say", which the empty choice already is. */
const OFFERED_GENDERS = GENDERS.filter((gender) => gender !== 'unsaid');

const input = (id: string): HTMLInputElement => byId(id, HTMLInputElement);

export class ProfileDialog {
  readonly #o: ProfileDialogOptions;
  readonly dialog = byId('dlg-profile', HTMLDialogElement);
  readonly #country = byId('profile-country', HTMLSelectElement);
  readonly #age = byId('profile-age', HTMLSelectElement);
  readonly #gender = byId('profile-gender', HTMLSelectElement);
  readonly #portrait: PilotPortrait;
  readonly #sessions = byId('profile-sessions', HTMLUListElement);
  #profile: Profile | null = null;
  #optionsLocale: string | null = null;

  constructor(options: ProfileDialogOptions) {
    this.#o = options;
    this.#portrait = new PilotPortrait(new PilotApi(options.api.transport), options.style, options.onPilotToken);
    new HoloPages(this.dialog);
    this.#form('profile-form', 'profile-error', () => this.#saveProfile());
    this.#form('password-form', 'password-error', () => this.#changePassword());
    this.#form('email-form', 'email-error', () => this.#changeEmail());
    this.#form('delete-form', 'delete-error', () => this.#deleteAccount());
    byId('profile-signout-all', HTMLButtonElement).addEventListener('click', () => {
      detach(this.#guard('devices-error', async () => {
        await this.#o.api.logout(true);
        this.#o.modals.close(this.dialog);
        this.#o.onSignedOut();
      }), 'profile.devicesRejected');
    });
    byId('profile-export', HTMLButtonElement).addEventListener('click', () => {
      detach(this.#guard('data-error', () => this.#export()), 'profile.exportRejected');
    });
  }

  /** Load the profile and devices, then open the dialog. */
  async open(): Promise<void> {
    this.#fillChoices();
    for (const id of ['profile-error', 'password-error', 'email-error', 'devices-error', 'data-error', 'delete-error']) {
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
    detach(this.#portrait.open(), 'pilot.openRejected');
  }

  /** Another style is on show: the pilot follows it. */
  restyle(): void {
    if (this.dialog.open) detach(this.#portrait.restyle(), 'pilot.restyleRejected');
  }

  #show(profile: Profile): void {
    this.#profile = profile;
    for (const id of ['password-username', 'email-username', 'mfa-username', 'delete-username']) {
      input(id).value = profile.email;
    }
    this.#o.onProfile?.(profile);
    this.#portrait.profile(profile.avatarSeed);
    setText(byId('profile-name', HTMLElement), profile.nickname);
    setText(byId('profile-email', HTMLElement), profile.email);
    setText(
      byId('profile-meta', HTMLElement),
      t('profile.meta', { tier: t(`auth.tier.${profile.tier}`), date: formatDate(profile.joinedAt) }),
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
    input('profile-public').checked = profile.public;
    this.#age.value = profile.ageGroup ?? '';
    this.#gender.value = profile.gender ?? '';
    input('profile-show-about').checked = profile.showAbout;
    input('profile-portrait-about').checked = profile.portraitAbout;
  }

  #fillChoices(): void {
    const locale = getLocale();
    if (this.#optionsLocale === locale) return;
    this.#optionsLocale = locale;
    const names = new Intl.DisplayNames([locale], { type: 'region' });
    const options = COUNTRY_CODES.map((code) => ({ code, name: names.of(code) ?? code })).toSorted((a, b) =>
      a.name.localeCompare(b.name, locale),
    );
    const none = new Option(t('profile.noCountry'), '');
    this.#country.replaceChildren(none, ...options.map(({ code, name }) => new Option(name, code)));
    this.#age.replaceChildren(new Option(t('profile.notGiven'), ''), ...AGE_GROUPS.map((age) => new Option(age, age)));
    this.#gender.replaceChildren(new Option(t('profile.notGiven'), ''), ...OFFERED_GENDERS.map((gender) => new Option(t(`profile.gender.${gender}`), gender)));
  }

  async #loadSessions(): Promise<void> {
    const sessions = await this.#o.api.sessions();
    setText(byId('profile-device-count', HTMLElement), String(sessions.length));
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
      end.className = 'holo-button';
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
    const updated = await this.#o.api.updateProfile({
      ...(nickname === old.nickname ? {} : { nickname }),
      avatarSeed: this.#portrait.seed,
      country: COUNTRY_CODES.find((c) => c === country) ?? null,
      // Emails come in the language of the game.
      locale: getLocale(),
      public: input('profile-public').checked,
      ageGroup: AGE_GROUPS.find((age) => age === this.#age.value) ?? null,
      gender: OFFERED_GENDERS.find((gender) => gender === this.#gender.value) ?? null,
      showAbout: input('profile-show-about').checked,
      portraitAbout: input('profile-portrait-about').checked,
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
    saveFile('star-eater-account.json', await this.#o.api.exportData(), 'application/json');
  }

  async #deleteAccount(): Promise<void> {
    await this.#o.api.deleteAccount(input('delete-password').value);
    input('delete-password').value = '';
    input('delete-confirm').checked = false;
    this.#o.modals.close(this.dialog);
    this.#o.onSignedOut();
    await this.#o.message(t('delete.done'));
  }

  /** A success note in a form's message line. */
  #ok(id: string, text: string): void {
    const line = byId(id, HTMLElement);
    line.dataset['ok'] = 'true';
    setText(line, text);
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
