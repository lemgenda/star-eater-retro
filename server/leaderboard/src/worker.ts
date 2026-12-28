/** Cloudflare Worker entry: binds the environment to the router and cron. */
import { asSqlDatabase, type Env } from './bindings.ts';
import { connect } from 'cloudflare:sockets';
import { ResendSender, type EmailSender } from './accounts/email.ts';
import { SmtpSender, type SmtpSocket } from './accounts/smtp.ts';
import { PBKDF2_ITERATIONS } from './accounts/passwords.ts';
import type { AccountDeps, Deps, PilotStudio } from './env.ts';
import { handle } from './router.ts';
import { cleanup } from './services/cleanup.ts';
import { unlockTestShips } from './accounts/test-ship-unlock.ts';
import { remindOfSurveys } from './accounts/survey-reminders.ts';
import { allowedOrigins } from './services/cors.ts';
import { log } from './services/log.ts';
import { pilotStudio } from './services/pilot-studio.ts';

const fetcher = (input: string, init?: RequestInit): Promise<Response> => fetch(input, init);

const SMTPS_PORT = 465;

const dial = (host: string, port: number): SmtpSocket =>
  connect({ hostname: host, port }, { secureTransport: 'on', allowHalfOpen: false });

/** SMTP when its password is set, else Resend when its key is set, else none. */
function emailSender(env: Env): EmailSender | null {
  const password = env.SMTP_PASSWORD ?? '';
  const host = env.SMTP_HOST ?? '';
  if (password !== '' && host !== '') {
    const port = Number(env.SMTP_PORT ?? '');
    const config = {
      host,
      port: Number.isInteger(port) && port > 0 ? port : SMTPS_PORT,
      user: env.SMTP_USER ?? env.EMAIL_FROM,
      password,
      from: env.EMAIL_FROM,
    };
    return new SmtpSender(config, dial, { now: () => Date.now(), uuid: () => crypto.randomUUID() });
  }
  const key = env.EMAIL_API_KEY ?? '';
  return key === '' ? null : new ResendSender(key, env.EMAIL_FROM, fetcher);
}

/** Account services, or null until the email provider is configured. */
function accounts(env: Env): AccountDeps | null {
  const email = emailSender(env);
  if (email === null || env.APP_URL === '' || env.EMAIL_FROM === '') return null;
  return {
    email,
    appUrl: env.APP_URL,
    passwordIterations: PBKDF2_ITERATIONS,
    mfaKey: env.MFA_KEY === undefined || env.MFA_KEY === '' ? null : env.MFA_KEY,
  };
}

/** The portrait studio, or null until its three services are bound. */
function studio({ AI, IMAGES, PORTRAITS }: Env): PilotStudio | null {
  return AI === undefined || IMAGES === undefined || PORTRAITS === undefined ? null : pilotStudio({ AI, IMAGES, PORTRAITS });
}

function deps(env: Env): Deps {
  return {
    db: asSqlDatabase(env.DB),
    accounts: accounts(env),
    studio: studio(env),
    now: () => Date.now(),
    uuid: () => crypto.randomUUID(),
    seed: () => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0,
    salt: env.IP_HASH_SALT,
  };
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, deps(env), allowedOrigins(env.ALLOWED_ORIGINS));
  },
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    const result = await cleanup(asSqlDatabase(env.DB), Date.now());
    log('info', 'cleanup.done', { ...result });
    const mail = accounts(env);
    if (mail === null) return;
    log('info', 'surveys.reminded', { sent: await remindOfSurveys(asSqlDatabase(env.DB), mail.email, mail.appUrl, Date.now()) });
    log('info', 'testShips.unlocked', { sent: await unlockTestShips(asSqlDatabase(env.DB), mail) });
  },
} satisfies ExportedHandler<Env>;
