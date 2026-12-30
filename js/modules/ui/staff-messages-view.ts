/**
 * Announcements and direct player messages in Staff tools (admins only):
 * post role-targeted announcements with optional Croatian text, pin/expiry,
 * read counts, archive, and direct messages from player detail.
 */
import type { StaffMessage } from '../../../shared/messages-contract.ts';
import { GIVEN_RANKS, type GivenRank } from '../../../shared/pilot-rank.ts';
import { ROLES, type Role } from '../../../shared/roles.ts';
import type { StaffApi } from '../accounts/staff-api.ts';
import { dateText, dateTimeText } from './dates.ts';
import { byId, make, setText } from './dom.ts';
import type { HoloPages } from './holo/holo-pages.ts';
import { t } from './i18n.ts';
import type { StringKey } from './strings-en.ts';

const ROLE_LABELS: Readonly<Record<Role, StringKey>> = {
  player: 'staff.rolePlayer',
  tester: 'auth.role.tester',
  moderator: 'auth.tier.moderator',
  admin: 'auth.tier.admin',
};

const RANK_LABELS: Readonly<Record<GivenRank, StringKey>> = {
  pilot: 'rank.pilot',
  ace: 'rank.ace',
  elite: 'rank.elite',
  veteran: 'rank.veteran',
};

type Api = Pick<StaffApi, 'messages' | 'sendMessage' | 'archiveMessage'>;
type Guard = (errorId: string, action: () => Promise<void>) => void;

const input = (id: string): HTMLInputElement => byId(id, HTMLInputElement);
const area = (id: string): HTMLTextAreaElement => byId(id, HTMLTextAreaElement);

function audienceLabel(msg: StaffMessage): string {
  if (msg.kind === 'direct') return t('messages.toPlayer', { name: msg.recipientName ?? t('staff.noNickname') });
  const parts: string[] = [];
  if (msg.targetRoles !== null && msg.targetRoles.length > 0) parts.push(msg.targetRoles.map((role) => t(ROLE_LABELS[role])).join(', '));
  if (msg.targetRanks !== null && msg.targetRanks.length > 0) parts.push(msg.targetRanks.map((rank) => t(RANK_LABELS[rank])).join(', '));
  if (parts.length === 0) return t('messages.allRoles');
  return parts.join(msg.targetMatch === 'any' ? ' / ' : ' + ');
}

export class StaffMessagesView {
  readonly #api: Api;
  readonly #pages: Pick<HoloPages, 'leave'>;
  readonly #guard: Guard;
  readonly #rows = byId('staff-messages-rows', HTMLUListElement);
  readonly #getRecipient: () => { readonly id: string; readonly nickname: string };

  constructor(api: Api, pages: Pick<HoloPages, 'leave'>, guard: Guard, recipient: () => { readonly id: string; readonly nickname: string }) {
    this.#api = api;
    this.#pages = pages;
    this.#guard = guard;
    this.#getRecipient = recipient;

    byId('staff-announce-open', HTMLButtonElement).addEventListener('click', () => {
      this.#setStep('text');
      setText(byId('staff-announce-error', HTMLElement), '');
    });
    byId('staff-announce-next', HTMLButtonElement).addEventListener('click', () => {
      if (!input('staff-msg-title-en').reportValidity() || !area('staff-msg-body-en').reportValidity()) return;
      this.#setStep('target');
    });
    byId('staff-announce-prev', HTMLButtonElement).addEventListener('click', () => {
      this.#setStep('text');
    });
    byId('staff-announce-form', HTMLFormElement).addEventListener('submit', (event) => {
      event.preventDefault();
      this.#guard('staff-announce-error', () => this.#postAnnouncement());
    });
    byId('staff-dm-form', HTMLFormElement).addEventListener('submit', (event) => {
      event.preventDefault();
      this.#guard('staff-dm-error', () => this.#sendDirect());
    });
  }

  #setStep(step: 'text' | 'target'): void {
    const targeting = step === 'target';
    byId('staff-announce-text', HTMLElement).hidden = targeting;
    byId('staff-announce-target', HTMLElement).hidden = !targeting;
    byId('staff-announce-back', HTMLButtonElement).hidden = targeting;
    byId('staff-announce-next', HTMLButtonElement).hidden = targeting;
    byId('staff-announce-prev', HTMLButtonElement).hidden = !targeting;
    byId('staff-announce-submit', HTMLButtonElement).hidden = !targeting;
  }

  /** Sync the direct-message form title before stepping to `#staff-dm-page`. */
  prepareDirect(): void {
    const { nickname } = this.#getRecipient();
    setText(byId('staff-dm-title', HTMLElement), t('messages.toPlayer', { name: nickname || t('staff.noNickname') }));
    setText(byId('staff-dm-error', HTMLElement), '');
  }

  load(): void {
    this.#guard('staff-messages-error', () => this.#load());
  }

  async #load(): Promise<void> {
    const { messages } = await this.#api.messages();
    this.#rows.replaceChildren(...messages.map((msg) => this.#row(msg)));
    const line = byId('staff-messages-error', HTMLElement);
    if (messages.length === 0) {
      line.dataset['ok'] = 'true';
      setText(line, t('messages.none'));
    } else {
      delete line.dataset['ok'];
      setText(line, '');
    }
  }

  #row(msg: StaffMessage): HTMLLIElement {
    const item = make('li');
    const info = make('div');
    const meta = [
      audienceLabel(msg),
      t('messages.reads', { count: msg.readCount }),
      dateText(msg.createdAt),
      ...(msg.publishAt !== null && msg.publishAt > Date.now() ? [t('messages.scheduled', { date: dateTimeText(msg.publishAt) })] : []),
      ...(msg.pinned ? [t('inbox.pinned')] : []),
      ...(msg.active ? [] : [t('messages.archived')]),
    ];
    info.append(make('strong', msg.titleEn), make('small', ` ${meta.join(' - ')}`));
    item.append(info);
    if (msg.active) {
      const archive = make('button', t('messages.archive'), 'holo-button');
      archive.type = 'button';
      archive.addEventListener('click', () => {
        this.#guard('staff-messages-error', async () => {
          await this.#api.archiveMessage(msg.id);
          await this.#load();
        });
      });
      item.append(archive);
    }
    return item;
  }

  #selected<T extends string>(prefix: string, items: readonly T[]): T[] {
    const picked: T[] = [];
    for (const item of items) {
      const box = document.getElementById(`${prefix}${item}`);
      if (box instanceof HTMLInputElement && box.checked) picked.push(item);
    }
    return picked;
  }

  async #postAnnouncement(): Promise<void> {
    const roles = this.#selected('staff-msg-role-', ROLES);
    const ranks = this.#selected('staff-msg-rank-', GIVEN_RANKS);
    const expiresRaw = input('staff-msg-expires').valueAsNumber;
    const publishRaw = input('staff-msg-publish-at').value;
    const publishParsed = publishRaw === '' ? NaN : Date.parse(publishRaw);
    const titleHr = input('staff-msg-title-hr').value.trim();
    const bodyHr = area('staff-msg-body-hr').value.trim();
    await this.#api.sendMessage({
      kind: 'announcement',
      targetRoles: roles.length === 0 ? null : roles,
      targetRanks: ranks.length === 0 ? null : ranks,
      targetMatch: input('staff-msg-match-any').checked ? 'any' : 'all',
      titleEn: input('staff-msg-title-en').value.trim(),
      bodyEn: area('staff-msg-body-en').value.trim(),
      ...(titleHr.length > 0 ? { titleHr } : {}),
      ...(bodyHr.length > 0 ? { bodyHr } : {}),
      pinned: input('staff-msg-pinned').checked,
      publishAt: Number.isNaN(publishParsed) ? null : publishParsed,
      expiresInDays: Number.isNaN(expiresRaw) ? null : expiresRaw,
    });
    input('staff-msg-title-en').value = '';
    area('staff-msg-body-en').value = '';
    input('staff-msg-title-hr').value = '';
    area('staff-msg-body-hr').value = '';
    input('staff-msg-pinned').checked = false;
    input('staff-msg-match-any').checked = false;
    input('staff-msg-publish-at').value = '';
    input('staff-msg-expires').value = '';
    for (const role of ROLES) {
      const box = document.getElementById(`staff-msg-role-${role}`);
      if (box instanceof HTMLInputElement) box.checked = false;
    }
    for (const rank of GIVEN_RANKS) {
      const box = document.getElementById(`staff-msg-rank-${rank}`);
      if (box instanceof HTMLInputElement) box.checked = false;
    }
    this.#setStep('text');
    this.#pages.leave('staff-announce-page', 'staff-messages-page');
    await this.#load();
    const line = byId('staff-messages-error', HTMLElement);
    line.dataset['ok'] = 'true';
    setText(line, t('messages.posted'));
  }

  async #sendDirect(): Promise<void> {
    const { id } = this.#getRecipient();
    const titleHr = input('staff-dm-title-hr').value.trim();
    const bodyHr = area('staff-dm-body-hr').value.trim();
    await this.#api.sendMessage({
      kind: 'direct',
      recipientId: id,
      titleEn: input('staff-dm-title-en').value.trim(),
      bodyEn: area('staff-dm-body-en').value.trim(),
      ...(titleHr.length > 0 ? { titleHr } : {}),
      ...(bodyHr.length > 0 ? { bodyHr } : {}),
      pinned: false,
    });
    input('staff-dm-title-en').value = '';
    area('staff-dm-body-en').value = '';
    input('staff-dm-title-hr').value = '';
    area('staff-dm-body-hr').value = '';
    this.#pages.leave('staff-dm-page', 'staff-detail');
    const line = byId('staff-detail-error', HTMLElement);
    line.dataset['ok'] = 'true';
    setText(line, t('messages.sent'));
  }
}
