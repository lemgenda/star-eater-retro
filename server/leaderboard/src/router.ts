/** Request dispatch: CORS gate, routes, and typed error mapping. */
import { API_VERSION } from '../../../shared/leaderboard-contract.ts';
import type { Deps } from './env.ts';
import type { AuthContext } from './routes/account-context.ts';
import * as auth from './routes/auth.ts';
import * as beta from './routes/beta.ts';
import { createRun } from './routes/create-run.ts';
import { getBoard } from './routes/get-board.ts';
import * as difficulty from './routes/difficulty.ts';
import * as gameSetup from './routes/game-setup.ts';
import * as mfa from './routes/mfa.ts';
import * as messages from './routes/messages.ts';
import * as pilot from './routes/pilot.ts';
import * as profile from './routes/profile.ts';
import * as progress from './routes/progress.ts';
import * as santa from './routes/santa.ts';
import * as stats from './routes/stats.ts';
import * as staff from './routes/staff.ts';
import * as staffProfile from './routes/staff-profile.ts';
import * as tester from './routes/tester.ts';
import { submitScore } from './routes/submit-score.ts';
import { crossSiteCookie } from './accounts/sessions.ts';
import { corsHeaders, isCrossSite, withHeaders } from './services/cors.ts';
import { errorResponse, HttpError } from './services/http.ts';
import { clientIp, ipHash } from './services/ip-hash.ts';
import { splitApiPath } from './services/api-path.ts';
import { log } from './services/log.ts';

const BOARD_PATH = new RegExp(`^/${API_VERSION}/boards/([a-z-]+)$`);

interface AccountRoute {
  readonly method: string;
  readonly pattern: RegExp;
  readonly handler: (ctx: AuthContext) => Promise<Response>;
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

/** Account routes; capture groups become `ctx.params`. */
const accountRoute = (method: string, path: string, handler: AccountRoute['handler']): AccountRoute => ({
  method,
  pattern: new RegExp(`^/${API_VERSION}${path}$`),
  handler,
});

const ACCOUNT_ROUTES: readonly AccountRoute[] = [
  accountRoute('POST', '/auth/register', auth.register),
  accountRoute('POST', '/auth/login-link', auth.loginLink),
  accountRoute('POST', '/auth/forgot', auth.forgot),
  accountRoute('POST', '/auth/link', auth.useLink),
  accountRoute('POST', '/auth/setup', auth.setup),
  accountRoute('POST', '/auth/login', auth.login),
  accountRoute('POST', '/auth/reset', auth.reset),
  accountRoute('POST', '/auth/salt', auth.salt),
  accountRoute('POST', '/auth/logout', auth.logout),
  accountRoute('POST', '/auth/email-change', auth.confirmEmailChange),
  accountRoute('GET', '/me', auth.me),
  accountRoute('POST', '/me/tester-notice', auth.seeTesterNotice),
  accountRoute('POST', '/beta/applications', beta.apply),
  accountRoute('POST', '/beta/applications/confirm', beta.confirm),
  accountRoute('POST', '/beta/applications/withdraw', beta.withdraw),
  accountRoute('DELETE', '/me', profile.deleteAccount),
  accountRoute('GET', '/me/profile', profile.getProfile),
  accountRoute('PATCH', '/me/profile', profile.patchProfile),
  accountRoute('POST', '/me/password', profile.changePassword),
  accountRoute('POST', '/me/email', profile.requestEmailChange),
  accountRoute('GET', '/me/sessions', profile.getSessions),
  accountRoute('DELETE', '/me/sessions/([0-9a-f]{16})', profile.deleteSession),
  accountRoute('GET', '/me/export', profile.exportData),
  accountRoute('GET', '/me/avatar', pilot.getPilotStatus),
  accountRoute('POST', '/me/avatar', pilot.newPilot),
  accountRoute('POST', '/me/avatar/pictures', pilot.addPicture),
  accountRoute('GET', `/me/avatar/pictures/(${UUID})`, pilot.getPicture),
  accountRoute('GET', '/profiles/([^/]{1,64})', profile.getPublicProfile),
  accountRoute('GET', '/me/progress', progress.getProgress),
  accountRoute('POST', '/me/progress', progress.postProgress),
  accountRoute('GET', '/me/saves', progress.getSaves),
  accountRoute('PUT', '/me/saves/(auto-campaign|auto-endless|manual-[1-5])', progress.putSave),
  accountRoute('POST', '/me/saves/(auto-campaign|auto-endless|manual-[1-5])/resume', progress.resumeSave),
  accountRoute('POST', '/me/tokens/gain', progress.postTokenGain),
  accountRoute('GET', '/santa', santa.getSanta),
  accountRoute('POST', '/santa/runs', santa.startSanta),
  accountRoute('PUT', '/santa/runs', santa.reportSanta),
  accountRoute('POST', '/santa/nick-token', santa.gainNickToken),
  accountRoute('GET', '/me/stats', stats.getStats),
  accountRoute('POST', '/me/stats', stats.postStats),
  accountRoute('PUT', '/me/achievements/showcase', stats.putShowcase),
  accountRoute('GET', '/me/mfa', mfa.status),
  accountRoute('POST', '/me/mfa/enrol', mfa.enrol),
  accountRoute('POST', '/me/mfa/confirm', mfa.confirm),
  accountRoute('POST', '/me/mfa/verify', mfa.verify),
  accountRoute('GET', '/admin/users', staff.listUsers),
  accountRoute('POST', '/admin/users', staff.invite),
  accountRoute('GET', `/admin/users/(${UUID})`, staff.userDetail),
  accountRoute('GET', `/admin/users/(${UUID})/profile`, staffProfile.fullProfile),
  accountRoute('GET', `/admin/users/(${UUID})/pictures/(${UUID})`, staffProfile.playerPicture),
  accountRoute('PATCH', `/admin/users/(${UUID})`, staff.changeRole),
  accountRoute('DELETE', `/admin/users/(${UUID})`, staff.deleteUser),
  accountRoute('POST', `/admin/users/(${UUID})/ban`, staff.ban),
  accountRoute('POST', `/admin/users/(${UUID})/unban`, staff.unban),
  accountRoute('PUT', `/admin/users/(${UUID})/rank`, staff.changeRank),
  accountRoute('POST', `/admin/users/(${UUID})/gift`, staff.giftToken),
  accountRoute('POST', `/admin/users/(${UUID})/reset`, staff.sendReset),
  accountRoute('DELETE', `/admin/users/(${UUID})/mfa`, staff.resetMfa),
  accountRoute('POST', '/admin/scores/([0-9]{1,15})/hide', staff.hideScore),
  accountRoute('GET', '/admin/audit', staff.auditLog),
  accountRoute('GET', '/admin/beta', beta.listBeta),
  accountRoute('GET', `/admin/beta/(${UUID})`, beta.betaApplication),
  accountRoute('POST', `/admin/beta/(${UUID})/decision`, beta.decideBeta),
  accountRoute('POST', `/admin/beta/(${UUID})/mail`, beta.mailBeta),
  accountRoute('POST', '/me/reports', tester.postReport),
  accountRoute('GET', '/me/surveys', tester.getSurvey),
  accountRoute('POST', '/me/surveys/([a-z-]{1,40})', tester.postSurvey),
  accountRoute('GET', '/admin/reports', tester.getReports),
  accountRoute('GET', '/admin/testers', tester.getTeam),
  accountRoute('POST', '/admin/testers/end', tester.endBeta),
  accountRoute('POST', `/admin/testers/(${UUID})/uploads`, tester.postUploads),
  accountRoute('POST', `/admin/reports/(${UUID})`, tester.markReport),
  accountRoute('GET', '/admin/surveys/([a-z-]{1,40})', tester.getResults),
  accountRoute('GET', '/admin/game-setups', gameSetup.listSetups),
  accountRoute('POST', '/admin/game-setups', gameSetup.postSetup),
  accountRoute('POST', '/admin/game-setups/([0-9]{1,15})/restore', gameSetup.postRestore),
  accountRoute('GET', '/admin/difficulty', difficulty.listDifficulty),
  accountRoute('POST', '/admin/difficulty', difficulty.postDifficulty),
  accountRoute('POST', '/admin/difficulty/([0-9]{1,15})/restore', difficulty.postRestore),
  accountRoute('GET', '/me/messages', messages.getInbox),
  accountRoute('POST', `/me/messages/(${UUID})/read`, messages.readMessage),
  accountRoute('DELETE', `/me/messages/(${UUID})`, messages.removeInboxMessage),
  accountRoute('GET', '/admin/messages', messages.getStaffMessages),
  accountRoute('POST', '/admin/messages', messages.postMessage),
  accountRoute('POST', `/admin/messages/(${UUID})/archive`, messages.postArchiveMessage),
];

function matchAccountRoute(method: string, path: string): { route: AccountRoute; params: string[] } | null {
  for (const route of ACCOUNT_ROUTES) {
    const match = route.method === method ? route.pattern.exec(path) : null;
    if (match !== null) return { route, params: match.slice(1) };
  }
  return null;
}

async function route(request: Request, deps: Deps): Promise<Response> {
  const url = new URL(request.url);
  const { path } = splitApiPath(url.pathname);
  const account = matchAccountRoute(request.method, path);
  if (account !== null) {
    if (deps.accounts === null) throw new HttpError(503, 'unavailable', 'Accounts are not available yet');
    const clientHash = await ipHash(deps.salt, clientIp(request));
    return account.route.handler({ deps, accounts: deps.accounts, clientHash, request, params: account.params });
  }
  if (request.method === 'POST' && path === `/${API_VERSION}/runs`) {
    return createRun(request, deps, await ipHash(deps.salt, clientIp(request)));
  }
  if (request.method === 'POST' && path === `/${API_VERSION}/scores`) {
    return submitScore(request, deps, await ipHash(deps.salt, clientIp(request)));
  }
  if (request.method === 'GET' && path === `/${API_VERSION}/game-setup`) return gameSetup.getSetup(deps);
  if (request.method === 'GET' && path === `/${API_VERSION}/difficulty`) return difficulty.getDifficulty(deps);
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
  const cookie = response.headers.get('set-cookie');
  if (cookie === null || !isCrossSite(request)) return withHeaders(response, cors);
  return withHeaders(response, { ...cors, 'set-cookie': crossSiteCookie(cookie) });
}
