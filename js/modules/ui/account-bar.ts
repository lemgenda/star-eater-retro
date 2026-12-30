/**
 * The account on the start screen: who is signed in, and the buttons on the
 * console that belong to an account. Owns the dialogs' wiring so the orchestrator only
 * constructs it (docs/accounts-design.md, phase B).
 */
import type { Me, Profile, ProfileUpdate } from '../../../shared/accounts-contract.ts';
import type { Locale } from '../../../shared/locales.ts';
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import { AccountsApi } from '../accounts/accounts-api.ts';
import { AccountsError, type ApiTransport } from '../accounts/api-transport.ts';
import { MessagesApi } from '../accounts/messages-api.ts';
import { takeAuthLink } from '../accounts/auth-link.ts';
import { messageText } from '../../../shared/messages-contract.ts';
import { errorContext, logger } from '../core/logger.ts';
import { AuthDialogs } from './auth-dialogs.ts';
import { byId, setText } from './dom.ts';
import { ProfileDialog } from './profile-dialog.ts';
import { ProfileInboxView } from './profile-inbox-view.ts';
import { getLocale, t } from './i18n.ts';
import { standingName } from './standing-name.ts';
import type { ModalController } from './modal-controller.ts';
import type { ItemPictures } from './item-pictures.ts';
import type { StaffPanel } from './staff-panel.ts';
import { StatsPanel } from './stats-panel.ts';
import { StatsApi } from '../accounts/stats-api.ts';
import { detach } from '../core/detach.ts';

export interface AccountLook {
  readonly style: () => VisualStyleId;
  readonly pictures: Pick<ItemPictures, 'draw'>;
}

export class AccountBar {
  readonly #label = byId('intro-account', HTMLElement);
  readonly #register = byId('intro-register', HTMLButtonElement);
  readonly #signIn = byId('intro-signin', HTMLButtonElement);
  readonly #signOut = byId('intro-signout', HTMLButtonElement);
  readonly #profileButton = byId('intro-profile', HTMLButtonElement);
  readonly #staffButton = byId('intro-staff', HTMLButtonElement);
  readonly #api: AccountsApi;
  readonly #modals: ModalController;
  readonly #pictures: AccountLook['pictures'];
  #staff: Promise<StaffPanel> | null = null;
  readonly #onChange: (me: Me | null) => void;
  readonly #onProfile: (profile: Profile | null) => void;
  readonly #dialogs: AuthDialogs;
  readonly #profile: ProfileDialog;
  readonly #inbox: ProfileInboxView;
  #me: Me | null = null;
  #loaded: Profile | null = null;
  /** The language of the account's emails; null while no profile is loaded. */
  #emailLocale: Locale | null = null;
  /** The account `onChange` last heard about, so a redraw alone does not repeat it. */
  #notified: Me | null | undefined = undefined;

  /**
   * `look` knows the style on show and draws items in it. `onChange` hears
   * every sign-in and sign-out, for example to show admin
   * play tools; `onProfile` hears the profile after a sign-in and every
   * profile load or save (null when signed out), for the ship's look;
   * `onPilotToken` hears the tokens left after a new pilot.
   */
  constructor(
    apiBase: string,
    modals: ModalController,
    look: AccountLook,
    onChange: (me: Me | null) => void = () => undefined,
    onProfile: (profile: Profile | null) => void = () => undefined,
    onPilotToken: (left: number) => void = () => undefined,
  ) {
    this.#api = new AccountsApi(apiBase);
    this.#onChange = onChange;
    this.#onProfile = (profile) => {
      this.#loaded = profile;
      this.#emailLocale = profile?.locale ?? null;
      onProfile(profile);
    };
    this.#modals = modals;
    this.#pictures = look.pictures;
    const stats = new StatsPanel(new StatsApi(this.#api.transport));
    this.#dialogs = new AuthDialogs({
      api: this.#api,
      modals,
      locale: getLocale,
      onAccount: (me) => {
        this.#me = me;
        this.render();
      },
    });
    this.#register.addEventListener('click', () => {
      this.openSignUp();
    });
    this.#signIn.addEventListener('click', () => {
      this.openSignIn();
    });
    this.#profile = new ProfileDialog({
      api: this.#api,
      modals,
      style: look.style,
      message: (text) => this.#dialogs.showMessage(text),
      onSignedOut: () => {
        this.#me = null;
        this.render();
      },
      onRenamed: (nickname) => {
        if (this.#me !== null) this.#me = { ...this.#me, nickname };
        this.render();
      },
      onOpened: () => {
        detach(stats.load(), 'stats.loadRejected');
        detach(this.#inbox.load(), 'inbox.loadRejected');
      },
      onProfile: this.#onProfile,
      onPilotToken,
    });
    this.#inbox = new ProfileInboxView(new MessagesApi(this.#api.transport), this.#profile.pages);
    this.#signOut.addEventListener('click', () => {
      detach(this.#dialogs.signOut(), 'accounts.signOutRejected');
    });
    this.#profileButton.addEventListener('click', () => {
      detach(this.#profile.open(), 'profile.openRejected');
    });
    this.#staffButton.addEventListener('click', () => {
      if (this.#me !== null) detach(this.#openStaff(this.#me), 'staff.openRejected');
    });
    // Keep Sign up and Sign in available while the initial session lookup is in flight.
    this.#register.hidden = false;
    this.#signIn.hidden = false;
  }

  openSignUp(): void {
    this.#dialogs.openSignUp();
  }

  openSignIn(): void {
    this.#dialogs.openSignIn();
  }

  /** The HTTP layer, shared with the other account clients (session cookie). */
  get transport(): ApiTransport {
    return this.#api.transport;
  }

  get account(): Me | null {
    return this.#me;
  }

  /** The Worker opened the test ships during play; false when they were open before. */
  openTestShips(): boolean {
    if (this.#me === null || this.#me.testShips) return false;
    this.#me = { ...this.#me, testShips: true };
    return true;
  }

  /** The profile last loaded or saved; null when signed out. */
  get profile(): Profile | null {
    return this.#loaded;
  }

  /** Store a change of the profile, for example the presentation style (D-14); the Worker refuses one above the tier. */
  async saveProfile(update: ProfileUpdate): Promise<void> {
    this.#onProfile(await this.#api.updateProfile(update));
  }

  /** Another style is on show. */
  restyle(): void {
    this.#profile.restyle();
  }

  /** Emails follow the language chosen in Settings; null is no choice and changes nothing. */
  async syncEmailLocale(chosen: Locale | null): Promise<void> {
    const before = this.#emailLocale;
    if (chosen === null || before === null || before === chosen) return;
    this.#emailLocale = chosen;
    try {
      await this.#api.updateProfile({ locale: chosen });
    } catch (error) {
      if (!(error instanceof AccountsError)) throw error;
      this.#emailLocale = before;
      logger.warning('accounts.emailLocaleFailed', errorContext(error));
    }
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
    detach(this.#showNotices(), 'accounts.noticesRejected');
  }

  /** Show the beta-tester welcome first, then the newest unread pinned announcement. */
  async #showNotices(): Promise<void> {
    await this.#welcomeTester();
    await this.#showPinnedAnnouncement();
  }

  /** Show the newest unread pinned announcement once, marking it read when dismissed. */
  async #showPinnedAnnouncement(): Promise<void> {
    if (this.#me?.rights.includes('profile') !== true) return;
    await this.#inbox.load();
    const pinned = this.#inbox.nextPinned();
    if (pinned === null) return;
    const { title, body } = messageText(pinned, getLocale());
    await this.#dialogs.showAnnouncement(title, body);
    await this.#inbox.markRead(pinned.id);
  }

  /** Tell a player once that the account became a beta tester. */
  async #welcomeTester(): Promise<void> {
    if (this.#me?.testerNotice !== true) return;
    await this.#dialogs.showMessage(t('beta.promoted'));
    try {
      await this.#api.sawTesterNotice();
    } catch (error) {
      if (!(error instanceof AccountsError)) throw error;
      // They read it again next time.
      logger.warning('accounts.testerNoticeFailed', errorContext(error));
    }
  }

  /** Redraw the line; also called after a language change. */
  render(): void {
    const me = this.#me;
    this.#label.hidden = me === null;
    setText(this.#label, me === null ? '' : t('auth.signedInAs', { name: me.nickname, tier: standingName(me) }));
    this.#register.hidden = me !== null;
    this.#signIn.hidden = me !== null;
    this.#signOut.hidden = me === null;
    this.#profileButton.hidden = me === null;
    this.#staffButton.hidden = me?.rights.includes('moderate') !== true;
    this.#inbox.syncLabels();
    if (me === null) this.#inbox.reset();
    if (me !== this.#notified) {
      this.#notified = me;
      this.#onChange(me);
      detach(this.#loadProfile(me), 'accounts.profileRejected');
      if (me?.rights.includes('profile') === true) detach(this.#inbox.load(), 'inbox.loadRejected');
    }
  }

  /** The staff tools are their own file: few players ever open them. A failed load can be tried again. */
  async #openStaff(me: Me): Promise<void> {
    this.#staff ??= this.#loadStaff();
    let panel: StaffPanel;
    try {
      panel = await this.#staff;
    } catch (error) {
      this.#staff = null;
      throw error;
    }
    await panel.open(me);
  }

  async #loadStaff(): Promise<StaffPanel> {
    const [{ StaffPanel: Panel }, { StaffApi }] = await Promise.all([import('./staff-panel.ts'), import('../accounts/staff-api.ts')]);
    return new Panel(new StaffApi(this.#api.transport, this.#api.prover), this.#modals, this.#pictures);
  }

  async #loadProfile(me: Me | null): Promise<void> {
    if (me?.rights.includes('profile') !== true) {
      this.#onProfile(null);
      return;
    }
    try {
      this.#onProfile(await this.#api.profile());
    } catch (error) {
      logger.warning('accounts.profileFailed', errorContext(error));
    }
  }
}
