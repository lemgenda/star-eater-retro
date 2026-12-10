/** Cloudflare Worker entry: binds the environment to the router and cron. */
import { asSqlDatabase, type Env } from './bindings.ts';
import type { Deps } from './env.ts';
import { handle } from './router.ts';
import { cleanup } from './services/cleanup.ts';
import { allowedOrigins } from './services/cors.ts';
import { log } from './services/log.ts';

function deps(env: Env): Deps {
  return {
    db: asSqlDatabase(env.DB),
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
