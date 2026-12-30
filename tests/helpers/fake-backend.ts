/**
 * An in-memory Worker for the account, staff and progress clients: routes
 * answer JSON by method and path, every request is recorded, and the real
 * `AccountsApi` (with its transport and password prover) talks to it.
 */
import type { Me, Profile } from '../../shared/accounts-contract.ts';
import type { ErrorCode } from '../../shared/leaderboard-contract.ts';
import { AccountsApi } from '../../js/modules/accounts/accounts-api.ts';
import type { FetchLike } from '../../js/modules/accounts/api-transport.ts';

const BASE_URL = 'https://lb.test';
const PREFIX = `${BASE_URL}/v1`;

/** A valid 22-character password salt. */
const SALT = 'AAECAwQFBgcICQoLDA0ODw';

export interface Call {
  readonly method: string;
  readonly path: string;
  readonly body: unknown;
}

interface Reply {
  readonly status: number;
  readonly body: (request: unknown) => unknown;
}

export class FakeBackend {
  readonly calls: Call[] = [];
  readonly #routes = new Map<string, Reply>();

  constructor() {
    this.on('POST', '/auth/salt', { salt: SALT });
    this.on('GET', '/me/messages', { messages: [], unread: 0 });
  }

  /** Answer `method path` with a JSON body, or with what `body` makes of the request. */
  on(method: string, path: string, body: unknown, status = 200): this {
    this.#routes.set(`${method} ${path}`, { status, body: typeof body === 'function' ? (body as (r: unknown) => unknown) : () => body });
    return this;
  }

  /** Answer `method path` with a Worker error. */
  fail(method: string, path: string, error: ErrorCode, status = 400, extra: { reason?: string; retryAfter?: number } = {}): this {
    return this.on(method, path, { error, ...extra }, status);
  }

  /** Requests to `path` (the salt lookups left out unless asked for). */
  sent(method: string, path: string): Call[] {
    return this.calls.filter((c) => c.method === method && c.path === path);
  }

  readonly fetch: FetchLike = (url, init) => {
    const path = url.slice(PREFIX.length);
    const method = init?.method ?? 'GET';
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    this.calls.push({ method, path, body });
    const reply = this.#routes.get(`${method} ${path}`);
    if (reply === undefined) return Promise.resolve(new Response(JSON.stringify({ error: 'notFound' }), { status: 404 }));
    return Promise.resolve(new Response(JSON.stringify(reply.body(body)), { status: reply.status }));
  };

  /** The real account client over this backend, with a quick proof and no breach lookups. */
  api(): AccountsApi {
    return new AccountsApi(BASE_URL, this.fetch, { isBreached: () => Promise.resolve(false) }, 10);
  }
}

export const me = (over: Partial<Me> = {}): Me => ({
  nickname: 'Comet',
  role: 'player',
  tier: 'pilot',
  rights: ['playCampaign', 'cloudProgress', 'shipBaseColour', 'shipDecalColour', 'campaignAutosave', 'profile'], 
  locale: 'en',
  givenRank: null,
  testerNotice: false,
  testShips: false,
  uploads: null,
  ...over,
});

export const profile = (over: Partial<Profile> = {}): Profile => ({
  tokens: null,
  nickname: 'Comet',
  email: 'comet@example.com',
  tier: 'ace',
  avatarSeed: 7,
  country: 'HR',
  locale: 'en',
  public: true,
  joinedAt: Date.UTC(2026, 0, 2),
  nicknameChangeAt: null,
  ageGroup: null,
  gender: null,
  showAbout: false,
  portraitAbout: false,
  shipBase: null,
  shipDecal: null,
  shipBaseCustom: null,
  shipDecalCustom: null,
  visualStyle: null,
  ...over,
  futuristicDesign: over.futuristicDesign ?? null,
  modernDesign: over.modernDesign ?? null,
  weaponColours: over.weaponColours ?? null,
  weaponEffects: over.weaponEffects ?? null,
});

