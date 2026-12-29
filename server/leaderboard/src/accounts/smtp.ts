/**
 * SMTP submission over implicit TLS (port 465) to a mailbox on the site's
 * own mail host, for example a cPanel account (accounts decision 2). The
 * Worker dials with `cloudflare:sockets`; tests plug in a scripted server.
 * Messages are plain UTF-8 text, base64 encoded, so no line needs
 * dot-stuffing and no 8-bit transport is assumed.
 */
import { log } from '../services/log.ts';
import { EmailSendError, sendError, type EmailMessage, type EmailSender } from './email.ts';

export interface SmtpSocket {
  readonly readable: ReadableStream<Uint8Array>;
  readonly writable: WritableStream<Uint8Array>;
  close(): Promise<void>;
}

/** Opens a TLS connection to the mail host. */
export type SmtpDial = (host: string, port: number) => SmtpSocket;

export interface SmtpConfig {
  readonly host: string;
  readonly port: number;
  readonly user: string;
  readonly password: string;
  /** `Name <address>` or a bare address. */
  readonly from: string;
}

export interface SmtpClock {
  now(): number;
  uuid(): string;
}

interface Reply {
  readonly code: number;
}

const encoder = new TextEncoder();
const BASE64_LINE = 76;
const WORD_BYTES = 45;

const base64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

const oneLine = (value: string): string => value.replaceAll(/[\r\n]+/g, ' ');

/** RFC 2047 encoded words for non-ASCII header text (Croatian subjects). */
export function headerText(value: string): string {
  const clean = oneLine(value);
  if (/^[\x20-\x7e]*$/.test(clean)) return clean;
  const words: string[] = [];
  let chunk = '';
  for (const char of clean) {
    if (encoder.encode(chunk + char).length > WORD_BYTES) {
      words.push(chunk);
      chunk = '';
    }
    chunk += char;
  }
  words.push(chunk);
  return words.map((w) => `=?UTF-8?B?${base64(encoder.encode(w))}?=`).join('\r\n ');
}

/** The bare address of `Name <address>`. */
export const mailbox = (from: string): string => /<([^>]+)>/.exec(from)?.[1] ?? from.trim();

function wrapped(text: string): string {
  const encoded = base64(encoder.encode(text.replaceAll(/\r?\n/g, '\r\n')));
  const lines: string[] = [];
  for (let i = 0; i < encoded.length; i += BASE64_LINE) lines.push(encoded.slice(i, i + BASE64_LINE));
  return lines.join('\r\n');
}

/** The message as sent after DATA, ending with the lone dot. */
export function smtpPayload(message: EmailMessage, from: string, clock: SmtpClock): string {
  const domain = mailbox(from).split('@')[1] ?? 'localhost';
  const headers = [
    `From: ${oneLine(from)}`,
    `To: ${oneLine(message.to)}`,
    `Subject: ${headerText(message.subject)}`,
    `Date: ${new Date(clock.now()).toUTCString()}`,
    `Message-ID: <${clock.uuid()}@${domain}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
  ];
  return `${headers.join('\r\n')}\r\n\r\n${wrapped(message.text)}\r\n.\r\n`;
}

/** Reads whole SMTP replies (the last line of one is `NNN text`). */
class ReplyReader {
  readonly #reader: ReadableStreamDefaultReader<Uint8Array>;
  readonly #decoder = new TextDecoder();
  #buffer = '';

  constructor(stream: ReadableStream<Uint8Array>) {
    this.#reader = stream.getReader();
  }

  async next(): Promise<Reply> {
    for (;;) {
      const reply = this.#take();
      if (reply !== null) return reply;
      const chunk = await this.#reader.read();
      if (chunk.done) throw new EmailSendError('Mail server closed the connection');
      this.#buffer += this.#decoder.decode(chunk.value, { stream: true });
    }
  }

  release(): void {
    this.#reader.releaseLock();
  }

  #take(): Reply | null {
    let rest = this.#buffer;
    for (let end = rest.indexOf('\n'); end >= 0; end = rest.indexOf('\n')) {
      const line = rest.slice(0, end).replace(/\r$/, '');
      rest = rest.slice(end + 1);
      if (/^\d{3}(?: |$)/.test(line)) {
        this.#buffer = rest;
        return { code: Number(line.slice(0, 3)) };
      }
    }
    return null;
  }
}

export class SmtpSender implements EmailSender {
  readonly #config: SmtpConfig;
  readonly #dial: SmtpDial;
  readonly #clock: SmtpClock;

  constructor(config: SmtpConfig, dial: SmtpDial, clock: SmtpClock) {
    this.#config = config;
    this.#dial = dial;
    this.#clock = clock;
  }

  async send(message: EmailMessage): Promise<void> {
    const socket = this.#dial(this.#config.host, this.#config.port);
    const reader = new ReplyReader(socket.readable);
    const writer = socket.writable.getWriter();
    const step = async (name: string, command: string | null, expected: readonly number[]): Promise<void> => {
      if (command !== null) await writer.write(encoder.encode(command));
      const { code } = await reader.next();
      if (!expected.includes(code)) {
        log('error', 'email.smtpRejected', { step: name, code });
        throw new EmailSendError(`Mail server answered ${String(code)} to ${name}`);
      }
    };
    const from = mailbox(this.#config.from);
    const auth = base64(encoder.encode(`\u0000${this.#config.user}\u0000${this.#config.password}`));
    try {
      await step('greeting', null, [220]);
      await step('ehlo', `EHLO ${from.split('@')[1] ?? 'localhost'}\r\n`, [250]);
      await step('auth', `AUTH PLAIN ${auth}\r\n`, [235]);
      await step('mailFrom', `MAIL FROM:<${from}>\r\n`, [250]);
      await step('rcptTo', `RCPT TO:<${oneLine(message.to)}>\r\n`, [250, 251]);
      await step('data', 'DATA\r\n', [354]);
      await step('message', smtpPayload(message, this.#config.from, this.#clock), [250]);
      await writer.write(encoder.encode('QUIT\r\n'));
    } catch (error) {
      throw sendError(error);
    } finally {
      writer.releaseLock();
      reader.release();
      await socket.close().catch((error: unknown) => {
        log('warning', 'email.smtpCloseFailed', { error: error instanceof Error ? error.message : String(error) });
      });
    }
  }
}
