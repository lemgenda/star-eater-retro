/**
 * The staff panel (docs/accounts-design.md, phase D): user search and
 * detail with ban, unban, rank and score hiding for moderators, and token
 * gifts, role changes, reset links, second-factor resets, deletion, invitations and
 * the audit log for admins. Admin-only parts carry `data-admin`. Until the
 * second factor is entered, only its page is there.
 */
import type { AccountToken } from '../../../shared/account-tokens.ts';
import type { Me, StaffUser, StaffUserDetail } from '../../../shared/accounts-contract.ts';
import { isStaffRole, ROLES, type Role } from '../../../shared/roles.ts';
import { GIVEN_RANKS, type GivenRank } from '../../../shared/pilot-rank.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import type { StaffApi } from '../accounts/staff-api.ts';
import { errorContext, logger } from '../core/logger.ts';
import { authErrorText } from './auth-dialogs.ts';
import { byId, make, setText } from './dom.ts';
import { HoloPages } from './holo/holo-pages.ts';
import { getLocale, t } from './i18n.ts';
import { formatNumber } from './numbers.ts';
import type { ItemPictures } from './item-pictures.ts';
import type { ModalController } from './modal-controller.ts';
import { standingName } from './standing-name.ts';
import { StaffBetaView } from './staff-beta-view.ts';
import { StaffFeedbackView } from './staff-feedback-view.ts';
import { StaffGiftView, tokenName } from './staff-gift-view.ts';
import { StaffMessagesView } from './staff-messages-view.ts';
import { StaffProfileView } from './staff-profile-view.ts';
import { StaffMfaView } from './staff-mfa-view.ts';
import { detach } from '../core/detach.ts';
import { dateText, dateTimeText } from './dates.ts';


const isRole = (value: string): value is Role => ROLES.some((role) => role === value);

/** The rank picked in the form; its empty choice is the earned rank. */
const pickedRank = (value: string): GivenRank | null => GIVEN_RANKS.find((rank) => rank === value) ?? null;

export class StaffPanel {
  readonly dialog = byId('dlg-staff', HTMLDialogElement);
  readonly #api: StaffApi;
  readonly #modals: ModalController;
  readonly #mfa: StaffMfaView;
  readonly #gifts: StaffGiftView;
  readonly #sandbox = byId('staff-sandbox', HTMLAnchorElement);
  readonly #pages = new HoloPages(this.dialog, (tab) => {
    if (tab.id === 'staff-tab-beta') this.#beta.load();
    if (tab.id === 'staff-tab-feedback') this.#feedback.load();
    if (tab.id === 'staff-tab-messages') this.#messages.load();
  });
  readonly #beta: StaffBetaView;
  readonly #feedback: StaffFeedbackView;
  readonly #messages: StaffMessagesView;
  readonly #security = byId('staff-tab-security', HTMLButtonElement);
  #current: StaffUserDetail | null = null;
  #isAdmin = false;
  /** The nickname of the staff account itself; nobody else can have it. */
  #own: string | null = null;

  constructor(api: StaffApi, modals: ModalController, pictures: Pick<ItemPictures, 'draw'>) {
    this.#api = api;
    this.#modals = modals;
    this.#mfa = new StaffMfaView(api, () => {
      this.#offer(true);
    });
    this.#gifts = new StaffGiftView(pictures, (token) => {
      detach(this.#guard('staff-gift-error', () => this.#give(token)), 'staff.actionRejected');
    });
    this.#beta = new StaffBetaView(api, this.#pages, (errorId, action) => {
      detach(this.#guard(errorId, action), 'staff.actionRejected');
    });
    this.#feedback = new StaffFeedbackView(api, this.#pages, (errorId, action) => {
      detach(this.#guard(errorId, action), 'staff.actionRejected');
    });
    this.#messages = new StaffMessagesView(api, this.#pages, (errorId, action) => {
      detach(this.#guard(errorId, action), 'staff.actionRejected');
    }, () => ({ id: this.#id(), nickname: this.#current?.nickname ?? '' }));
    byId('staff-dm-open', HTMLButtonElement).addEventListener('click', () => {
      if (this.#current !== null) this.#messages.prepareDirect();
    });
    new StaffProfileView(api, this.#pages, (errorId, action) => {
      detach(this.#guard(errorId, action), 'staff.actionRejected');
    }, () => ({ id: this.#id(), nickname: this.#current?.nickname ?? '' }));
    this.#form('staff-search-form', 'staff-search-error', async () => {
      const users = await this.#api.users(byId('staff-query', HTMLInputElement).value);
      byId('staff-results', HTMLUListElement).replaceChildren(...users.map((u) => this.#resultItem(u)));
      if (users.length === 0) setText(byId('staff-search-error', HTMLElement), t('staff.noResults'));
    });
    this.#form('staff-ban-form', 'staff-ban-error', async () => {
      const days = byId('staff-ban-days', HTMLInputElement).valueAsNumber;
      this.#showDetail(
        await this.#api.ban(this.#id(), byId('staff-ban-reason', HTMLInputElement).value, Number.isNaN(days) ? null : days),
      );
      this.#pages.leave('staff-ban-page', 'staff-detail');
    });
    this.#form('staff-rank-form', 'staff-rank-error', async () => {
      const rank = pickedRank(byId('staff-rank', HTMLSelectElement).value);
      this.#showDetail(await this.#api.setRank(this.#id(), rank));
      this.#pages.leave('staff-rank-page', 'staff-detail');
      this.#ok('staff-detail-error', t('staff.rankSet'));
    });
    this.#form('staff-role-form', 'staff-role-error', async () => {
      const role = byId('staff-role', HTMLSelectElement).value;
      if (!isRole(role)) return;
      this.#showDetail(await this.#api.setRole(this.#id(), role));
      this.#pages.leave('staff-role-page', 'staff-detail');
    });
    this.#form('staff-delete-form', 'staff-delete-error', async () => {
      await this.#api.deleteUser(this.#id());
      this.#forget();
      byId('staff-delete-confirm', HTMLInputElement).checked = false;
      byId('staff-results', HTMLUListElement).replaceChildren();
      this.#pages.leave('staff-delete-page', 'staff-search-page');
      setText(byId('staff-search-error', HTMLElement), t('staff.deleted'));
    });
    this.#form('staff-invite-form', 'staff-invite-error', async () => {
      const email = byId('staff-invite-email', HTMLInputElement);
      await this.#api.invite(email.value, getLocale());
      email.value = '';
      this.#ok('staff-invite-error', t('staff.invited'));
    });
    this.#button('staff-unban', 'staff-detail-error', async () => {
      this.#showDetail(await this.#api.unban(this.#id()));
    });
    this.#button('staff-reset', 'staff-detail-error', async () => {
      await this.#api.sendReset(this.#id());
      this.#ok('staff-detail-error', t('staff.resetSent'));
    });
    this.#button('staff-reset-mfa', 'staff-detail-error', async () => {
      this.#showDetail(await this.#api.resetMfa(this.#id()));
      this.#ok('staff-detail-error', t('staff.mfaReset'));
    });
    this.#button('staff-audit-load', 'staff-audit-error', async () => {
      const entries = await this.#api.audit();
      byId('staff-audit', HTMLUListElement).replaceChildren(
        ...entries.map((e) => {
          const item = document.createElement('li');
          const who = e.target === null ? '' : ` ${t('staff.auditOn', { target: e.target })}`;
          const detail = e.detail === null ? '' : ` ${e.detail}`;
          setText(item, `${dateTimeText(e.createdAt)}: ${e.actor ?? t('staff.system')} ${e.action}${who}${detail}`);
          return item;
        }),
      );
    });
  }

  /** Open for a staff account; admin-only parts follow its role. */
  async open(me: Me): Promise<void> {
    this.#isAdmin = me.role === 'admin';
    this.#own = me.nickname;
    for (const node of this.dialog.querySelectorAll<HTMLElement>('[data-admin]')) node.hidden = !this.#isAdmin;
    this.#forget();
    this.#offer(false);
    try {
      this.#offer(await this.#mfa.refresh());
    } catch (error) {
      setText(byId('mfa-error', HTMLElement), authErrorText(error));
    }
    detach(this.#modals.open(this.dialog, { dismissable: true }), 'staff.dialogRejected');
  }

  /** The pages this account may open now; without the second factor only the one that asks for it. */
  #offer(unlocked: boolean): void {
    this.#sandbox.hidden = !unlocked;
    this.#pages.offer((tab) => {
      if (tab === this.#security) return !unlocked || this.#mfa.showsCodes;
      return unlocked && (this.#isAdmin || tab.dataset['admin'] === undefined);
    });
  }

  /** No player is open. */
  #forget(): void {
    this.#current = null;
    byId('staff-dm-open', HTMLButtonElement).hidden = true;
    byId('staff-scores', HTMLUListElement).replaceChildren();
    byId('staff-scores-title', HTMLElement).hidden = true;
    byId('staff-scores-none', HTMLElement).hidden = false;
  }

  #id(): string {
    const id = this.#current?.id;
    if (id === undefined) throw new AccountsError('notFound');
    return id;
  }

  async #give(token: AccountToken): Promise<void> {
    try {
      this.#showDetail(await this.#api.gift(this.#id(), token));
      this.#ok('staff-gift-error', t('staff.gifted', { token: tokenName(token) }));
    } catch (error) {
      if (!(error instanceof AccountsError) || error.code !== 'conflict') throw error;
      logger.info('staff.giftRefused', { token });
      // They found one in the meantime: show what they hold now.
      this.#showDetail(await this.#api.user(this.#id()));
      setText(byId('staff-gift-error', HTMLElement), t('staff.giftFull'));
    }
  }

  #resultItem(user: StaffUser): HTMLLIElement {
    const item = document.createElement('li');
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'holo-go';
    pick.append(
      make('span', user.nickname ?? t('staff.noNickname')),
      make('small', `${standingName(user)}, ${t(`staff.status.${user.status}`)}`),
    );
    pick.addEventListener('click', () => {
      detach(this.#guard('staff-search-error', async () => {
        this.#showDetail(await this.#api.user(user.id));
        setText(byId('staff-detail-error', HTMLElement), '');
        this.#pages.enter('staff-detail', pick);
      }), 'staff.detailRejected');
    });
    item.append(pick);
    return item;
  }

  #showDetail(detail: StaffUserDetail): void {
    this.#current = detail;
    const name = detail.nickname ?? t('staff.noNickname');
    setText(byId('staff-detail-title', HTMLElement), name);
    const scoresOf = byId('staff-scores-title', HTMLElement);
    setText(scoresOf, name);
    scoresOf.hidden = false;
    byId('staff-scores-none', HTMLElement).hidden = detail.scores.length > 0;
    const email = detail.email === null ? '' : ` ${detail.email}.`;
    setText(
      byId('staff-detail-meta', HTMLElement),
      `${standingName(detail)}, ${t(`staff.status.${detail.status}`)}. ${t('staff.joined', { date: dateText(detail.createdAt) })}${email}`,
    );
    const ban = detail.ban;
    setText(
      byId('staff-detail-ban', HTMLElement),
      ban === null
        ? ''
        : ban.expiresAt === null
          ? t('staff.bannedForever', { reason: ban.reason })
          : t('staff.bannedUntil', { reason: ban.reason, date: dateTimeText(ban.expiresAt) }),
    );
    byId('staff-profile-open', HTMLButtonElement).hidden = detail.nickname === null || detail.status === 'deleted';
    byId('staff-profile-full', HTMLButtonElement).hidden = !this.#isAdmin || detail.status === 'deleted';
    byId('staff-dm-open', HTMLButtonElement).hidden = !this.#isAdmin || detail.status === 'deleted';
    byId('staff-ban', HTMLButtonElement).hidden = detail.status !== 'active';
    byId('staff-unban', HTMLButtonElement).hidden = detail.status !== 'banned';
    byId('staff-rank-open', HTMLButtonElement).hidden = detail.status !== 'active';
    // An admin gives to players, moderators and their own account, not to other admins.
    const takesGifts = detail.status === 'active' && (detail.role !== 'admin' || detail.nickname === this.#own);
    this.#gifts.show(name, this.#isAdmin && takesGifts ? detail.tokens : null);
    byId('staff-rank', HTMLSelectElement).value = detail.givenRank ?? '';
    byId('staff-role', HTMLSelectElement).value = detail.role;
    byId('staff-reset-mfa', HTMLButtonElement).hidden = !isStaffRole(detail.role);
    byId('staff-scores', HTMLUListElement).replaceChildren(...detail.scores.map((s) => this.#scoreItem(s)));
  }

  #scoreItem(score: StaffUserDetail['scores'][number]): HTMLLIElement {
    const item = document.createElement('li');
    const label = document.createElement('span');
    const state = score.hidden === 0 ? '' : ` (${t(score.hidden === 2 ? 'staff.hiddenByBan' : 'staff.hidden')})`;
    setText(label, `${formatNumber(score.score)}, ${t(`staff.mode.${score.mode}`)}, ${t('staff.level', { level: score.level })}, ${dateText(score.createdAt)}${state}`);
    item.append(label);
    if (score.hidden !== 2) {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'holo-button';
      setText(toggle, t(score.hidden === 0 ? 'staff.hide' : 'staff.show'));
      toggle.addEventListener('click', () => {
        detach(this.#guard('staff-scores-error', async () => {
          await this.#api.hideScore(score.id, score.hidden === 0);
          this.#showDetail(await this.#api.user(this.#id()));
        }), 'staff.detailRejected');
      });
      item.append(toggle);
    }
    return item;
  }

  #ok(id: string, text: string): void {
    const line = byId(id, HTMLElement);
    line.dataset['ok'] = 'true';
    setText(line, text);
  }

  #form(formId: string, errorId: string, action: () => Promise<void>): void {
    byId(formId, HTMLFormElement).addEventListener('submit', (event) => {
      event.preventDefault();
      detach(this.#guard(errorId, action), 'staff.actionRejected');
    });
  }

  #button(buttonId: string, errorId: string, action: () => Promise<void>): void {
    byId(buttonId, HTMLButtonElement).addEventListener('click', () => {
      detach(this.#guard(errorId, action), 'staff.actionRejected');
    });
  }

  async #guard(errorId: string, action: () => Promise<void>): Promise<void> {
    const line = byId(errorId, HTMLElement);
    delete line.dataset['ok'];
    setText(line, '');
    try {
      await action();
    } catch (error) {
      if (!(error instanceof AccountsError)) logger.error('staff.actionFailed', errorContext(error));
      if (error instanceof AccountsError && error.code === 'mfaRequired') {
        await this.#mfa.refresh();
        this.#offer(false);
      }
      const conflict = error instanceof AccountsError && error.code === 'conflict';
      setText(line, conflict ? t('staff.conflict') : authErrorText(error));
    }
  }
}
