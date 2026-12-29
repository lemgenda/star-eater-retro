/**
 * Outgoing email (decision 2). Routes depend on the `EmailSender` port;
 * the Worker plugs in the Resend adapter, tests a recording fake. Messages
 * are plain text and transactional only: no tracking, no marketing.
 */
import { log } from '../services/log.ts';

export interface EmailMessage {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export class EmailSendError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EmailSendError';
  }
}

/** Any failure on the way to the mail server, a lost connection too, as the one error the callers know. */
export function sendError(error: unknown): EmailSendError {
  if (error instanceof EmailSendError) return error;
  const message = error instanceof Error ? error.message : String(error);
  log('error', 'email.connectionFailed', { error: message });
  return new EmailSendError(message);
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const RESEND_URL = 'https://api.resend.com/emails';

/** Resend HTTPS API; the key is a Worker secret (`EMAIL_API_KEY`). */
export class ResendSender implements EmailSender {
  readonly #key: string;
  readonly #from: string;
  readonly #fetch: FetchLike;

  constructor(key: string, from: string, fetchImpl: FetchLike) {
    this.#key = key;
    this.#from = from;
    this.#fetch = fetchImpl;
  }

  async send(message: EmailMessage): Promise<void> {
    const response = await this.#fetch(RESEND_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${this.#key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: this.#from, to: [message.to], subject: message.subject, text: message.text }),
    }).catch((error: unknown) => {
      throw sendError(error);
    });
    if (!response.ok) {
      log('error', 'email.rejected', { status: response.status });
      throw new EmailSendError(`Email provider answered ${String(response.status)}`);
    }
  }
}
