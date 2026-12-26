/**
 * The staff panel (docs/accounts-design.md, phase D): user search and
 * detail with ban, unban, rank and score hiding for moderators, and role
 * changes, reset links, second-factor resets, deletion, invitations and
 * the audit log for admins. Admin-only parts carry `data-admin`.
 */
import type { Me, Role, StaffUser, StaffUserDetail } from '../../../shared/accounts-contract.ts';
import { GIVEN_RANKS, type GivenRank } from '../../../shared/pilot-rank.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import type { StaffApi } from '../accounts/staff-api.ts';
import { errorContext, logger } from '../core/logger.ts';
import { authErrorText } from './auth-dialogs.ts';
import { byId, setText } from './dom.ts';
import { getLocale, t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';
import { StaffMfaView } from './staff-mfa-view.ts';
import { detach } from '../core/detach.ts';

const formatDate = (ms: number): string => new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium' }).format(new Date(ms));
const formatDateTime = (ms: number): string =>
  new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));

const isRole = (value: string): value is Role => value === 'player' || value === 'moderator' || value === 'admin';

/** The rank picked in the form; its empty choice is the earned rank. */
const pickedRank = (value: string): GivenRank | null => GIVEN_RANKS.find((rank) => rank === value) ?? null;

export class StaffPanel {
  readonly dialog = byId('dlg-staff', HTMLDialogElement);
  readonly #api: StaffApi;
  readonly #modals: ModalController;
  readonly #mfa: StaffMfaView;
  readonly #tools = byId('staff-tools', HTMLElement);
  readonly #detail = byId('staff-detail', HTMLElement);
  #current: StaffUserDetail | null = null;
  #isAdmin = false;

  constructor(api: StaffApi, modals: ModalController) {
    this.#api = api;
    this.#modals = modals;
    this.#mfa = new StaffMfaView(api, () => {
      this.#tools.hidden = false;
    });
    this.#form('staff-search-form', 'staff-search-error', async () => {
      const users = await this.#api.users(byId('staff-query', HTMLInputElement).value);
      byId('staff-results', HTMLUListElement).replaceChildren(...users.map((u) => this.#resultItem(u)));
      if (users.length === 0) setText(byId('staff-search-error', HTMLElement), t('staff.noResults'));
    });
    this.#form('staff-ban-form', 'staff-detail-error', async () => {
      const days = byId('staff-ban-days', HTMLInputElement).valueAsNumber;
      this.#showDetail(
        await this.#api.ban(this.#id(), byId('staff-ban-reason', HTMLInputElement).value, Number.isNaN(days) ? null : days),
      );
    });
    this.#form('staff-rank-form', 'staff-detail-error', async () => {
      const rank = pickedRank(byId('staff-rank', HTMLSelectElement).value);
      this.#showDetail(await this.#api.setRank(this.#id(), rank));
      this.#ok('staff-detail-error', t('staff.rankSet'));
    });
    this.#form('staff-role-form', 'staff-detail-error', async () => {
      const role = byId('staff-role', HTMLSelectElement).value;
      if (isRole(role)) this.#showDetail(await this.#api.setRole(this.#id(), role));
    });
    this.#form('staff-delete-form', 'staff-detail-error', async () => {
      await this.#api.deleteUser(this.#id());
      this.#detail.hidden = true;
      this.#current = null;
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
          setText(item, `${formatDateTime(e.createdAt)}: ${e.actor ?? t('staff.system')} ${e.action}${who}${detail}`);
          return item;
        }),
      );
    });
  }

  /** Open for a staff account; admin-only parts follow its role. */
  async open(me: Me): Promise<void> {
    this.#isAdmin = me.role === 'admin';
    for (const node of this.dialog.querySelectorAll<HTMLElement>('[data-admin]')) node.hidden = !this.#isAdmin;
    this.#tools.hidden = true;
    this.#detail.hidden = true;
    try {
      this.#tools.hidden = !(await this.#mfa.refresh());
    } catch (error) {
      setText(byId('mfa-error', HTMLElement), authErrorText(error));
    }
    detach(this.#modals.open(this.dialog, { dismissable: true }), 'staff.dialogRejected');
  }

  #id(): string {
    const id = this.#current?.id;
    if (id === undefined) throw new AccountsError('notFound');
    return id;
  }

  #resultItem(user: StaffUser): HTMLLIElement {
    const item = document.createElement('li');
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'button button-small';
    setText(pick, `${user.nickname ?? t('staff.noNickname')} (${t(`auth.tier.${user.tier}`)}, ${t(`staff.status.${user.status}`)})`);
    pick.addEventListener('click', () => {
      detach(this.#guard('staff-detail-error', async () => {
        this.#showDetail(await this.#api.user(user.id));
      }), 'staff.detailRejected');
    });
    item.append(pick);
    return item;
  }

  #showDetail(detail: StaffUserDetail): void {
    this.#current = detail;
    this.#detail.hidden = false;
    setText(byId('staff-detail-title', HTMLElement), detail.nickname ?? t('staff.noNickname'));
    const email = detail.email === null ? '' : ` ${detail.email}.`;
    setText(
      byId('staff-detail-meta', HTMLElement),
      `${t(`auth.tier.${detail.tier}`)}, ${t(`staff.status.${detail.status}`)}. ${t('staff.joined', { date: formatDate(detail.createdAt) })}${email}`,
    );
    const ban = detail.ban;
    setText(
      byId('staff-detail-ban', HTMLElement),
      ban === null
        ? ''
        : ban.expiresAt === null
          ? t('staff.bannedForever', { reason: ban.reason })
          : t('staff.bannedUntil', { reason: ban.reason, date: formatDateTime(ban.expiresAt) }),
    );
    byId('staff-ban-form', HTMLFormElement).hidden = detail.status !== 'active';
    byId('staff-unban', HTMLButtonElement).hidden = detail.status !== 'banned';
    byId('staff-rank-form', HTMLFormElement).hidden = detail.status !== 'active';
    byId('staff-rank', HTMLSelectElement).value = detail.givenRank ?? '';
    byId('staff-role', HTMLSelectElement).value = detail.role;
    byId('staff-reset-mfa', HTMLButtonElement).hidden = detail.role === 'player';
    byId('staff-scores', HTMLUListElement).replaceChildren(...detail.scores.map((s) => this.#scoreItem(s)));
  }

  #scoreItem(score: StaffUserDetail['scores'][number]): HTMLLIElement {
    const item = document.createElement('li');
    const label = document.createElement('span');
    const state = score.hidden === 0 ? '' : ` (${t(score.hidden === 2 ? 'staff.hiddenByBan' : 'staff.hidden')})`;
    setText(label, `${String(score.score)}, ${t(`staff.mode.${score.mode}`)}, ${t('staff.level', { level: score.level })}, ${formatDate(score.createdAt)}${state}`);
    item.append(label);
    if (score.hidden !== 2) {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'button button-small';
      setText(toggle, t(score.hidden === 0 ? 'staff.hide' : 'staff.show'));
      toggle.addEventListener('click', () => {
        detach(this.#guard('staff-detail-error', async () => {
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
        this.#tools.hidden = true;
        await this.#mfa.refresh();
      }
      const conflict = error instanceof AccountsError && error.code === 'conflict';
      setText(line, conflict ? t('staff.conflict') : authErrorText(error));
    }
  }
}
