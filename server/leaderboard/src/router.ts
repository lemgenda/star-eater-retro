/** Request dispatch: CORS gate, routes, and typed error mapping. */
import { API_VERSION } from '../../../shared/leaderboard-contract.ts';
import type { Deps } from './env.ts';
import * as auth from './routes/auth.ts';
import { createRun } from './routes/create-run.ts';
import { getBoard } from './routes/get-board.ts';
import { submitScore } from './routes/submit-score.ts';
import { corsHeaders, withHeaders } from './services/cors.ts';
import { errorResponse, HttpError } from './services/http.ts';
import { clientIp, ipHash } from './services/ip-hash.ts';
import { log } from './services/log.ts';

const BOARD_PATH = new RegExp(`^/${API_VERSION}/boards/([a-z-]+)$`);

type AuthRoute = (ctx: auth.AuthContext) => Promise<Response>;

const AUTH_ROUTES: Readonly<Record<string, AuthRoute>> = {
  [`POST /${API_VERSION}/auth/register`]: auth.register,
  [`POST /${API_VERSION}/auth/login-link`]: auth.loginLink,
  [`POST /${API_VERSION}/auth/forgot`]: auth.forgot,
  [`POST /${API_VERSION}/auth/link`]: auth.useLink,
  [`POST /${API_VERSION}/auth/setup`]: auth.setup,
  [`POST /${API_VERSION}/auth/login`]: auth.login,
  [`POST /${API_VERSION}/auth/reset`]: auth.reset,
  [`POST /${API_VERSION}/auth/logout`]: auth.logout,
  [`GET /${API_VERSION}/me`]: auth.me,
};

/** The API also answers under the `api` prefix when routed on the game's own domain (decision 1). */
const API_PREFIX = '/api';
const apiPath = (pathname: string): string =>
  pathname.startsWith(`${API_PREFIX}/`) ? pathname.slice(API_PREFIX.length) : pathname;

async function route(request: Request, deps: Deps): Promise<Response> {
  const url = new URL(request.url);
  const path = apiPath(url.pathname);
  const authRoute = AUTH_ROUTES[`${request.method} ${path}`];
  if (authRoute !== undefined) {
    if (deps.accounts === null) throw new HttpError(503, 'unavailable', 'Accounts are not available yet');
    return authRoute({ deps, accounts: deps.accounts, clientHash: await ipHash(deps.salt, clientIp(request)), request });
  }
  if (request.method === 'POST' && path === `/${API_VERSION}/runs`) {
    return createRun(request, deps, await ipHash(deps.salt, clientIp(request)));
  }
  if (request.method === 'POST' && path === `/${API_VERSION}/scores`) {
    return submitScore(request, deps, await ipHash(deps.salt, clientIp(request)));
  }
  const board = BOARD_PATH.exec(path);
  if (request.method === 'GET' && board?.[1] !== undefined) return getBoard(board[1], url, deps);
  throw new HttpError(404, 'notFound', 'No such route');
}

export async function handle(request: Request, deps: Deps, allowed: readonly string[]): Promise<Response> {
  const cors = corsHeaders(request, allowed);
  if (cors === null) return errorResponse(new HttpError(403, 'forbidden', 'Origin not allowed'));
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  let response: Response;
  try {
    response = await route(request, deps);
  } catch (error) {
    if (error instanceof HttpError) {
      response = errorResponse(error);
    } else {
      log('error', 'request.failed', {
        path: new URL(request.url).pathname,
        error: error instanceof Error ? error.message : String(error),
      });
      response = errorResponse(new HttpError(500, 'internal', 'Internal error'));
    }
  }
  return withHeaders(response, cors);
}
