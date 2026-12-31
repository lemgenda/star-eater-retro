/** HTTP client for the signed-in player's inbox (announcements and direct messages). */
import { inboxResponseSchema, type InboxResponse } from '../../../shared/messages-contract.ts';
import { okSchema } from '../../../shared/tester-contract.ts';
import type { ApiTransport } from './api-transport.ts';

export class MessagesApi {
  readonly #t: ApiTransport;

  constructor(transport: ApiTransport) {
    this.#t = transport;
  }

  inbox(): Promise<InboxResponse> {
    return this.#t.request('/me/messages', inboxResponseSchema);
  }

  async markRead(id: string): Promise<void> {
    await this.#t.request(`/me/messages/${encodeURIComponent(id)}/read`, okSchema, {});
  }

  async deleteMessage(id: string): Promise<void> {
    await this.#t.request(`/me/messages/${encodeURIComponent(id)}`, okSchema, undefined, 'DELETE');
  }
}
