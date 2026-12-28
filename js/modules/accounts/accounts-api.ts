/**
 * HTTP client for the account routes (docs/accounts-design.md, Section 12).
 * The session lives in an HttpOnly cookie the page never sees, so every
 * request includes credentials and the Worker decides what the player may
 * do.
 */
import * as z from 'zod';
import {
  meSchema,
  nextStepSchema,
  profileSchema,
  publicProfileSchema,
  sessionListSchema,
  type Me,
  type NextStep,
  type Profile,
  type ProfileUpdate,
  type PublicProfile,
  type SessionInfo,
} from '../../../shared/accounts-contract.ts';
import type { Locale } from '../../../shared/locales.ts';
import { AccountsError, ApiTransport, type FetchLike, type HttpMethod } from './api-transport.ts';
import { PasswordProver, type BreachChecker } from './password-proof-client.ts';

/** What a setup link opens: the setup form, and whether consents are still needed. */
export interface SetupStep {
  readonly next: 'setup';
  readonly needsConsent: boolean;
  /** The nickname an accepted beta tester applied with. */
  readonly nickname: string;
}

/**
 * Passwords never leave the browser: every route that takes one gets the
 * proof from `PasswordProver` instead, and new passwords are checked here.
 */
export class AccountsApi {
  readonly transport: ApiTransport;
  readonly #prover: PasswordProver;

  /** `breach` and `proofIterations` are for tests. */
  constructor(baseUrl: string, fetchImpl?: FetchLike, breach?: BreachChecker, proofIterations?: number) {
    this.transport = new ApiTransport(baseUrl, fetchImpl);
    this.#prover = new PasswordProver(this.transport, breach, proofIterations);
  }

  /** The password proof for the staff client, which shares this session. */
  get prover(): PasswordProver {
    return this.#prover;
  }

  #request<T>(path: string, schema: z.ZodType<T>, body?: unknown, method?: HttpMethod): Promise<T> {
    return this.transport.request(path, schema, body, method);
  }

  #step(path: string, body?: unknown, method?: HttpMethod): Promise<NextStep> {
    return this.transport.step(path, body, method);
  }

  register(email: string, locale: Locale): Promise<NextStep> {
    return this.#step('/auth/register', { email, consent: true, age16: true, locale });
  }

  loginLink(email: string, locale: Locale): Promise<NextStep> {
    return this.#step('/auth/login-link', { email, locale });
  }

  forgot(email: string, locale: Locale): Promise<NextStep> {
    return this.#step('/auth/forgot', { email, locale });
  }

  /** A setup link answers 'setup'; a login link signs in and answers the account. */
  async useLink(purpose: 'setup' | 'login', token: string): Promise<SetupStep | Me> {
    if (purpose === 'login') return this.#request('/auth/link', meSchema, { purpose, token });
    const step = await this.#request('/auth/link', nextStepSchema, { purpose, token });
    return { next: 'setup', needsConsent: step.needsConsent === true, nickname: step.nickname ?? '' };
  }

  /** The player read that the account became a beta tester. */
  async sawTesterNotice(): Promise<void> {
    await this.#request('/me/tester-notice', meSchema, {});
  }

  /** `consented` is sent only for invited accounts, which give the sign-up consents here. */
  async setup(nickname: string, password: string, locale: Locale, isPublic: boolean, consented = false): Promise<NextStep> {
    await this.#prover.checkNew(password);
    const consents = consented ? { consent: true, age16: true } : {};
    const proof = await this.#prover.proof(password, {});
    return this.#step('/auth/setup', { nickname, password: proof, locale, public: isPublic, ...consents });
  }

  async login(email: string, password: string): Promise<Me> {
    const proof = await this.#prover.proof(password, { email });
    return this.#request('/auth/login', meSchema, { email, password: proof });
  }

  async reset(token: string, password: string): Promise<NextStep> {
    await this.#prover.checkNew(password);
    const proof = await this.#prover.proof(password, { token });
    return this.#step('/auth/reset', { token, password: proof });
  }

  logout(everywhere: boolean): Promise<NextStep> {
    return this.#step('/auth/logout', { everywhere });
  }

  /** The signed-in account, or null when there is no session. */
  async me(): Promise<Me | null> {
    try {
      return await this.#request('/me', meSchema);
    } catch (error) {
      if (error instanceof AccountsError && (error.code === 'unauthorized' || error.code === 'unavailable')) return null;
      throw error;
    }
  }

  profile(): Promise<Profile> {
    return this.#request('/me/profile', profileSchema);
  }

  updateProfile(update: ProfileUpdate): Promise<Profile> {
    return this.#request('/me/profile', profileSchema, update, 'PATCH');
  }

  async changePassword(current: string, next: string): Promise<NextStep> {
    await this.#prover.checkNew(next);
    const [currentProof, nextProof] = [await this.#prover.proof(current, {}), await this.#prover.proof(next, {})];
    return this.#step('/me/password', { current: currentProof, next: nextProof });
  }

  async requestEmailChange(email: string, password: string, locale: Locale): Promise<NextStep> {
    return this.#step('/me/email', { email, password: await this.#prover.proof(password, {}), locale });
  }

  confirmEmailChange(token: string): Promise<NextStep> {
    return this.#step('/auth/email-change', { token });
  }

  async sessions(): Promise<SessionInfo[]> {
    return (await this.#request('/me/sessions', sessionListSchema)).sessions;
  }

  endSession(id: string): Promise<NextStep> {
    return this.#step(`/me/sessions/${encodeURIComponent(id)}`, undefined, 'DELETE');
  }

  /** The data export as pretty-printed JSON text, ready to save. */
  async exportData(): Promise<string> {
    const data = await this.#request('/me/export', z.record(z.string(), z.unknown()));
    return JSON.stringify(data, null, 2);
  }

  async deleteAccount(password: string): Promise<NextStep> {
    return this.#step('/me', { password: await this.#prover.proof(password, {}) }, 'DELETE');
  }

  publicProfile(nickname: string): Promise<PublicProfile> {
    return this.#request(`/profiles/${encodeURIComponent(nickname)}`, publicProfileSchema);
  }
}
