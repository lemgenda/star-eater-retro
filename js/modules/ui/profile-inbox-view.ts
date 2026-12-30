/**
 * Player inbox in the Profile window (`#profile-messages`): role-targeted
 * announcements and direct messages from staff, plus unread badges on the tab
 * and the start-screen Profile button.
 */
import { messageText, type InboxMessage } from '../../../shared/messages-contract.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import type { MessagesApi } from '../accounts/messages-api.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { authErrorText } from './auth-dialogs.ts';
import { dateText } from './dates.ts';
import { byId, make, setText } from './dom.ts';
import { getLocale, t } from './i18n.ts';
import { formatMessageBody } from './message-format.ts';

export class ProfileInboxView {
  readonly #api: MessagesApi;
  readonly #list = byId('profile-messages-list', HTMLUListElement);
  readonly #error = byId('profile-messages-error', HTMLElement);
  readonly #empty = byId('profile-messages-empty', HTMLElement);
  readonly #tab = byId('profile-tab-messages', HTMLButtonElement);
  readonly #profileButton = byId('intro-profile', HTMLButtonElement);
  #messages: InboxMessage[] = [];
  #unread = 0;
  #loading: Promise<InboxMessage[]> | null = null;
  #epoch = 0;

  constructor(api: MessagesApi) {
    this.#api = api;
  }

  get unread(): number {
    return this.#unread;
  }

  /** Clear inbox state on sign-out. */
  reset(): void {
    this.#epoch += 1;
    this.#loading = null;
    this.#messages = [];
    this.#unread = 0;
    this.#list.replaceChildren();
    this.#empty.hidden = false;
    setText(this.#error, '');
    this.syncLabels();
  }

  /** Update unread counts on the Profile tab and start-screen button. */
  syncLabels(): void {
    const label = this.#unread > 0 ? t('inbox.tabCount', { count: this.#unread }) : t('inbox.tab');
    setText(this.#tab, label);
    this.#profileButton.dataset['unread'] = this.#unread > 0 ? String(this.#unread) : '';
    if (this.#unread > 0) this.#profileButton.title = t('inbox.tabCount', { count: this.#unread });
    else this.#profileButton.removeAttribute('title');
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
        this.#render();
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
  async markRead(id: string): Promise<void> {
    setText(this.#error, '');
    try {
      await this.#api.markRead(id);
      this.#messages = this.#messages.map((m) => (m.id === id ? { ...m, read: true } : m));
      this.#unread = this.#messages.filter((m) => !m.read).length;
      this.#render();
      this.syncLabels();
    } catch (error) {
      if (!(error instanceof AccountsError)) logger.warning('inbox.readFailed', errorContext(error));
      setText(this.#error, authErrorText(error));
    }
  }

  #render(): void {
    const locale = getLocale();
    this.#empty.hidden = this.#messages.length > 0;
    this.#list.replaceChildren(
      ...this.#messages.map((msg) => {
        const { title, body } = messageText(msg, locale);
        const item = make('li', undefined, msg.read ? undefined : 'is-unread');
        const head = make('div');
        const metaParts = [t(`inbox.kind.${msg.kind}`), dateText(msg.createdAt)];
        if (msg.pinned) metaParts.push(t('inbox.pinned'));
        if (!msg.read) metaParts.push(t('inbox.unread'));
        const bodyNode = make('div', undefined, 'message-body');
        bodyNode.append(...formatMessageBody(body));
        head.append(make('h3', title), make('p', metaParts.join(' - '), 'holo-note'), bodyNode);
        item.append(head);
        if (!msg.read) {
          const button = make('button', t('inbox.markRead'), 'holo-button');
          button.type = 'button';
          button.addEventListener('click', () => {
            detach(this.markRead(msg.id), 'inbox.readRejected');
          });
          item.append(button);
        }
        return item;
      }),
    );
  }
}
