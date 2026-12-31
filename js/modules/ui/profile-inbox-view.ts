/**
 * Player inbox in the Profile window (`#profile-messages` list ->
 * `#profile-message-page` detail): role/rank-targeted announcements and direct
 * staff messages, plus unread badges on the tab, the Profile button, and the
 * yellow cockpit right screen (`#cockpit-unread`).
 */
import { messageText, type InboxMessage } from '../../../shared/messages-contract.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import type { MessagesApi } from '../accounts/messages-api.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { authErrorText } from './auth-dialogs.ts';
import { dateText } from './dates.ts';
import { byId, make, setText } from './dom.ts';
import type { HoloPages } from './holo/holo-pages.ts';
import { getLocale, t } from './i18n.ts';
import { formatMessageBody } from './message-format.ts';

export class ProfileInboxView {
  readonly #api: MessagesApi;
  readonly #pages: Pick<HoloPages, 'enter' | 'leave'>;
  readonly #list = byId('profile-messages-list', HTMLUListElement);
  readonly #error = byId('profile-messages-error', HTMLElement);
  readonly #empty = byId('profile-messages-empty', HTMLElement);
  readonly #tab = byId('profile-tab-messages', HTMLButtonElement);
  readonly #badge = byId('profile-messages-badge', HTMLElement);
  readonly #profileButton = byId('intro-profile', HTMLButtonElement);
  readonly #cockpitUnread = byId('cockpit-unread', HTMLElement);
  readonly #detailTitle = byId('profile-message-title', HTMLElement);
  readonly #detailMeta = byId('profile-message-meta', HTMLElement);
  readonly #detailBody = byId('profile-message-body', HTMLElement);
  readonly #detailError = byId('profile-message-error', HTMLElement);
  readonly #detailMark = byId('profile-message-mark', HTMLButtonElement);
  readonly #detailDelete = byId('profile-message-delete', HTMLButtonElement);
  #messages: InboxMessage[] = [];
  #unread = 0;
  #currentId: string | null = null;
  #loading: Promise<InboxMessage[]> | null = null;
  #epoch = 0;

  constructor(api: MessagesApi, pages: Pick<HoloPages, 'enter' | 'leave'>) {
    this.#api = api;
    this.#pages = pages;
    this.#detailMark.addEventListener('click', () => {
      if (this.#currentId !== null) detach(this.markRead(this.#currentId, true), 'inbox.readRejected');
    });
    this.#detailDelete.addEventListener('click', () => {
      if (this.#currentId !== null) detach(this.deleteMessage(this.#currentId), 'inbox.deleteRejected');
    });
  }

  get unread(): number {
    return this.#unread;
  }

  /** Clear inbox state on sign-out. */
  reset(): void {
    this.#epoch += 1;
    this.#loading = null;
    this.#currentId = null;
    this.#messages = [];
    this.#unread = 0;
    this.#list.replaceChildren();
    this.#empty.hidden = false;
    setText(this.#error, '');
    setText(this.#detailError, '');
    this.#detailMark.hidden = true;
    this.#detailDelete.hidden = true;
    this.syncLabels();
  }

  /** Update unread counts on the Profile tab badge, start-screen button, and cockpit screen. */
  syncLabels(): void {
    const count = this.#unread;
    const hasUnread = count > 0;
    this.#badge.hidden = !hasUnread;
    setText(this.#badge, hasUnread ? String(count) : '');
    if (hasUnread) this.#tab.setAttribute('aria-label', t('inbox.tabCount', { count }));
    else this.#tab.removeAttribute('aria-label');

    this.#profileButton.dataset['unread'] = hasUnread ? String(count) : '';
    if (hasUnread) this.#profileButton.title = t('inbox.tabCount', { count });
    else this.#profileButton.removeAttribute('title');

    this.#cockpitUnread.hidden = !hasUnread;
    setText(this.#cockpitUnread, hasUnread ? (count === 1 ? t('inbox.cockpitUnreadOne') : t('inbox.cockpitUnreadMany', { count })) : '');
  }

  /** Fetch the inbox and redraw. Deduplicates concurrent loads and returns empty on failure. */
  load(): Promise<InboxMessage[]> {
    if (this.#loading !== null) return this.#loading;
    const epoch = this.#epoch;
    setText(this.#error, '');
    const task = this.#api
      .inbox()
      .then((response) => {
        if (this.#epoch !== epoch) return [];
        this.#messages = response.messages;
        this.#unread = response.unread;
        this.#renderList();
        this.#syncDetail();
        this.syncLabels();
        return response.messages;
      })
      .catch((error: unknown) => {
        if (this.#epoch !== epoch) return [];
        if (!(error instanceof AccountsError)) logger.warning('inbox.loadFailed', errorContext(error));
        setText(this.#error, authErrorText(error));
        return [];
      })
      .finally(() => {
        if (this.#loading === task) this.#loading = null;
      });
    this.#loading = task;
    return task;
  }

  /** Newest unread pinned announcement to show once on startup, or null. */
  nextPinned(): InboxMessage | null {
    return this.#messages.find((m) => m.kind === 'announcement' && m.pinned && !m.read) ?? null;
  }

  /** Mark one message read on the server and refresh local state. */
  async markRead(id: string, inDetail = false): Promise<void> {
    const errorNode = inDetail ? this.#detailError : this.#error;
    setText(errorNode, '');
    try {
      await this.#api.markRead(id);
      this.#messages = this.#messages.map((m) => (m.id === id ? { ...m, read: true } : m));
      this.#unread = this.#messages.filter((m) => !m.read).length;
      this.#renderList();
      this.#syncDetail();
      this.syncLabels();
    } catch (error) {
      if (!(error instanceof AccountsError)) logger.warning('inbox.readFailed', errorContext(error));
      setText(errorNode, authErrorText(error));
    }
  }

  /** Hide one message from this player's inbox and return to the list. */
  async deleteMessage(id: string): Promise<void> {
    setText(this.#detailError, '');
    try {
      await this.#api.deleteMessage(id);
      this.#messages = this.#messages.filter((m) => m.id !== id);
      this.#unread = this.#messages.filter((m) => !m.read).length;
      if (this.#currentId === id) {
        this.#currentId = null;
        this.#detailMark.hidden = true;
        this.#detailDelete.hidden = true;
        this.#pages.leave('profile-message-page', 'profile-messages');
      }
      this.#renderList();
      this.syncLabels();
    } catch (error) {
      if (!(error instanceof AccountsError)) logger.warning('inbox.deleteFailed', errorContext(error));
      setText(this.#detailError, authErrorText(error));
    }
  }

  #metaLine(msg: InboxMessage): string {
    const parts = [t(`inbox.kind.${msg.kind}`), dateText(msg.createdAt)];
    if (msg.pinned) parts.push(t('inbox.pinned'));
    if (!msg.read) parts.push(t('inbox.unread'));
    return parts.join(' - ');
  }

  #openMessage(msg: InboxMessage, opener: HTMLElement): void {
    this.#currentId = msg.id;
    setText(this.#detailError, '');
    this.#syncDetail();
    this.#pages.enter('profile-message-page', opener);
  }

  #syncDetail(): void {
    if (this.#currentId === null) return;
    const msg = this.#messages.find((m) => m.id === this.#currentId);
    if (msg === undefined) return;
    const { title, body } = messageText(msg, getLocale());
    setText(this.#detailTitle, title);
    setText(this.#detailMeta, this.#metaLine(msg));
    this.#detailBody.replaceChildren(...formatMessageBody(body));
    this.#detailMark.hidden = msg.read;
    this.#detailDelete.hidden = false;
  }

  #renderList(): void {
    const locale = getLocale();
    this.#empty.hidden = this.#messages.length > 0;
    this.#list.replaceChildren(
      ...this.#messages.map((msg) => {
        const { title } = messageText(msg, locale);
        const item = make('li', undefined, msg.read ? undefined : 'is-unread');
        const pick = make('button', undefined, 'holo-go');
        pick.type = 'button';
        pick.append(make('span', title), make('small', this.#metaLine(msg)));
        pick.addEventListener('click', () => {
          this.#openMessage(msg, pick);
        });
        item.append(pick);
        return item;
      }),
    );
  }
}
