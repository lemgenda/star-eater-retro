/** Cloudflare Worker entry: binds the environment to the router and cron. */
import { asSqlDatabase, type Env } from './bindings.ts';
import { PwnedPasswords } from './accounts/breach.ts';
import { ResendSender } from './accounts/email.ts';
import { PBKDF2_ITERATIONS } from './accounts/passwords.ts';
import type { AccountDeps, Deps } from './env.ts';
import { handle } from './router.ts';
import { cleanup } from './services/cleanup.ts';
import { allowedOrigins } from './services/cors.ts';
import { log } from './services/log.ts';

const fetcher = (input: string, init?: RequestInit): Promise<Response> => fetch(input, init);

/** Account services, or null until the email provider is configured. */
function accounts(env: Env): AccountDeps | null {
  const key = env.EMAIL_API_KEY ?? '';
  if (key === '' || env.APP_URL === '' || env.EMAIL_FROM === '') return null;
  return {
    email: new ResendSender(key, env.EMAIL_FROM, fetcher),
    breach: new PwnedPasswords(fetcher),
    appUrl: env.APP_URL,
    passwordIterations: PBKDF2_ITERATIONS,
    mfaKey: env.MFA_KEY === undefined || env.MFA_KEY === '' ? null : env.MFA_KEY,
  };
}

function deps(env: Env): Deps {
  return {
    db: asSqlDatabase(env.DB),
    accounts: accounts(env),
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
  },
} satisfies ExportedHandler<Env>;
