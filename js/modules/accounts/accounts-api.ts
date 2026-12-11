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
import { AccountsError, ApiTransport, type FetchLike, type HttpMethod } from './api-transport.ts';

export { AccountsError, type AccountsErrorCode, type FetchLike } from './api-transport.ts';

export type Locale = 'en' | 'hr';

/** What a setup link opens: the setup form, and whether consents are still needed. */
export interface SetupStep {
  readonly next: 'setup';
  readonly needsConsent: boolean;
}

export class AccountsApi {
  readonly transport: ApiTransport;

  constructor(baseUrl: string, fetchImpl?: FetchLike) {
    this.transport = new ApiTransport(baseUrl, fetchImpl);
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
    return { next: 'setup', needsConsent: step.needsConsent === true };
  }

  /** `consented` is sent only for invited accounts, which give the sign-up consents here. */
  setup(nickname: string, password: string, locale: Locale, isPublic: boolean, consented = false): Promise<NextStep> {
    const consents = consented ? { consent: true, age16: true } : {};
    return this.#step('/auth/setup', { nickname, password, locale, public: isPublic, ...consents });
  }

  login(email: string, password: string): Promise<Me> {
    return this.#request('/auth/login', meSchema, { email, password });
  }

  reset(token: string, password: string): Promise<NextStep> {
    return this.#step('/auth/reset', { token, password });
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

  changePassword(current: string, next: string): Promise<NextStep> {
    return this.#step('/me/password', { current, next });
  }

  requestEmailChange(email: string, password: string, locale: Locale): Promise<NextStep> {
    return this.#step('/me/email', { email, password, locale });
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

  deleteAccount(password: string): Promise<NextStep> {
    return this.#step('/me', { password }, 'DELETE');
  }

  publicProfile(nickname: string): Promise<PublicProfile> {
    return this.#request(`/profiles/${encodeURIComponent(nickname)}`, publicProfileSchema);
  }
}
