import { describe, expect, it } from 'vitest';
import { EmailSendError } from '../src/accounts/email.ts';
import { headerText, mailbox, SmtpSender, smtpPayload, type SmtpSocket } from '../src/accounts/smtp.ts';

const clock = { now: () => Date.UTC(2026, 11, 11, 10, 0, 0), uuid: () => 'id-1' };
const config = { host: 'mail.example.com', port: 465, user: 'game@example.com', password: 'test-pass', from: 'Game <game@example.com>' };
const message = { to: 'pilot@example.com', subject: 'Prijava u igru: šifra', text: 'Hello\n.\nBye' };

/** A scripted mail server: answers each command with the code `script` gives it. */
function server(script: (command: string) => string, greeting = '220 ready') {
  const sent: string[] = [];
  let push: (text: string) => void = () => undefined;
  let closed = false;
  let data = false;
  let pending = '';
  const encoder = new TextEncoder();
  const socket: SmtpSocket = {
    readable: new ReadableStream<Uint8Array>({
      start(controller) {
        push = (text) => {
          controller.enqueue(encoder.encode(`${text}\r\n`));
        };
        push(greeting);
      },
    }),
    writable: new WritableStream<Uint8Array>({
      write(chunk) {
        pending += new TextDecoder().decode(chunk);
        if (data) {
          if (!pending.endsWith('\r\n.\r\n')) return;
          sent.push(pending);
          pending = '';
          data = false;
          push('250 queued');
          return;
        }
        const command = pending.trimEnd();
        pending = '';
        sent.push(command);
        if (command === 'DATA') data = true;
        if (command !== 'QUIT') push(script(command));
      },
    }),
    close: () => {
      closed = true;
      return Promise.resolve();
    },
  };
  return { socket, sent, isClosed: () => closed };
}

const happy = (command: string): string => {
  if (command.startsWith('EHLO')) return '250-mail.example.com\r\n250-AUTH PLAIN LOGIN\r\n250 SIZE 1000';
  if (command.startsWith('AUTH')) return '235 ok';
  if (command === 'DATA') return '354 go';
  return '250 ok';
};

describe('SMTP sender', () => {
  it('authenticates, sends one message and quits', async () => {
    const s = server(happy);
    await new SmtpSender(config, () => s.socket, clock).send(message);
    expect(s.sent[0]).toBe('EHLO example.com');
    expect(atob(s.sent[1]?.replace('AUTH PLAIN ', '') ?? '')).toBe('\u0000game@example.com\u0000test-pass');
    expect(s.sent.slice(2, 5)).toEqual(['MAIL FROM:<game@example.com>', 'RCPT TO:<pilot@example.com>', 'DATA']);
    expect(s.sent[5]).toContain('Message-ID: <id-1@example.com>');
    expect(s.sent.at(-1)).toBe('QUIT');
    expect(s.isClosed()).toBe(true);
  });

  it('fails with the step and code when the server refuses', async () => {
    const s = server((c) => (c.startsWith('AUTH') ? '535 bad credentials' : happy(c)));
    await expect(new SmtpSender(config, () => s.socket, clock).send(message)).rejects.toThrow(EmailSendError);
    expect(s.sent.some((c) => c.startsWith('MAIL'))).toBe(false);
    expect(s.isClosed()).toBe(true);
  });

  it('fails when the greeting is not 220', async () => {
    const s = server(happy, '554 no service');
    await expect(new SmtpSender(config, () => s.socket, clock).send(message)).rejects.toThrow(/554 to greeting/);
  });
});

describe('SMTP message', () => {
  it('encodes non-ASCII subjects and keeps ASCII ones readable', () => {
    expect(headerText('Sign in')).toBe('Sign in');
    const encoded = headerText('Prijava u igru: šifra');
    expect(encoded).toMatch(/^=\?UTF-8\?B\?/);
    const decoded = encoded
      .split('\r\n ')
      .map((w) => new TextDecoder().decode(Uint8Array.from(atob(w.slice(10, -2)), (c) => c.charCodeAt(0))))
      .join('');
    expect(decoded).toBe('Prijava u igru: šifra');
  });

  it('strips line breaks from headers so nothing can be injected', () => {
    expect(headerText('a\r\nBcc: x@example.com')).toBe('a Bcc: x@example.com');
    const payload = smtpPayload({ ...message, to: 'a@example.com\r\nBcc: x@example.com' }, config.from, clock);
    expect(payload).not.toContain('\r\nBcc:');
  });

  it('base64 encodes the body, so a lone dot line cannot end the message early', () => {
    const payload = smtpPayload(message, config.from, clock);
    const body = payload.split('\r\n\r\n')[1] ?? '';
    expect(body.endsWith('\r\n.\r\n')).toBe(true);
    expect(body.slice(0, -5)).not.toContain('\r\n.\r\n');
    expect(atob(body.slice(0, -5).replaceAll('\r\n', ''))).toBe('Hello\r\n.\r\nBye');
  });

  it('reads the bare address from a display name', () => {
    expect(mailbox('Game <game@example.com>')).toBe('game@example.com');
    expect(mailbox(' game@example.com ')).toBe('game@example.com');
  });
});

describe('API path', async () => {
  const { cookiePath, splitApiPath } = await import('../src/services/api-path.ts');
  it('finds the API under a folder of the site, or at the host root', () => {
    expect(splitApiPath('/merry-fucking-xmas/api/v1/me')).toEqual({ base: '/merry-fucking-xmas/api', path: '/v1/me' });
    expect(splitApiPath('/api/v1/me')).toEqual({ base: '/api', path: '/v1/me' });
    expect(splitApiPath('/v1/me')).toEqual({ base: '', path: '/v1/me' });
    expect(cookiePath('https://example.com/merry-fucking-xmas/api/v1/auth/login')).toBe('/merry-fucking-xmas/api');
    expect(cookiePath('https://x.workers.dev/v1/auth/login')).toBe('/');
  });
});
