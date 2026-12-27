/**
 * HTTP client for the staff routes (docs/accounts-design.md, phase D):
 * the second factor, user search and actions, and the audit log. Shares
 * the account client's transport, so it sends the same session cookie.
 */
import * as z from 'zod';
import {
  auditListSchema,
  mfaEnrolSchema,
  mfaStatusSchema,
  recoveryCodesSchema,
  staffUserDetailSchema,
  staffUserListSchema,
  type AuditEntry,
  type MfaStatus,
  type Role,
  type StaffUser,
  type StaffUserDetail,
} from '../../../shared/accounts-contract.ts';
import type { AccountToken } from '../../../shared/account-tokens.ts';
import type { ApiTransport } from './api-transport.ts';
import type { PasswordProver } from './password-proof-client.ts';
import type { GivenRank } from '../../../shared/pilot-rank.ts';
import type { Locale } from '../../../shared/locales.ts';

export type SecondFactor = { readonly code: string } | { readonly recoveryCode: string };

const user = (id: string): string => `/admin/users/${encodeURIComponent(id)}`;

export class StaffApi {
  readonly #t: ApiTransport;
  readonly #prover: PasswordProver;

  constructor(transport: ApiTransport, prover: PasswordProver) {
    this.#t = transport;
    this.#prover = prover;
  }

  mfaStatus(): Promise<MfaStatus> {
    return this.#t.request('/me/mfa', mfaStatusSchema);
  }

  async enrol(password: string): Promise<z.infer<typeof mfaEnrolSchema>> {
    return this.#t.request('/me/mfa/enrol', mfaEnrolSchema, { password: await this.#prover.proof(password, {}) });
  }

  async confirm(code: string): Promise<string[]> {
    return (await this.#t.request('/me/mfa/confirm', recoveryCodesSchema, { code })).recoveryCodes;
  }

  async verify(factor: SecondFactor): Promise<void> {
    await this.#t.request('/me/mfa/verify', mfaStatusSchema, factor);
  }

  async users(query: string): Promise<StaffUser[]> {
    return (await this.#t.request(`/admin/users?q=${encodeURIComponent(query)}`, staffUserListSchema)).users;
  }

  user(id: string): Promise<StaffUserDetail> {
    return this.#t.request(user(id), staffUserDetailSchema);
  }

  ban(id: string, reason: string, days: number | null): Promise<StaffUserDetail> {
    return this.#t.request(`${user(id)}/ban`, staffUserDetailSchema, { reason, days });
  }

  unban(id: string): Promise<StaffUserDetail> {
    return this.#t.request(`${user(id)}/unban`, staffUserDetailSchema, {});
  }

  async hideScore(scoreId: number, hidden: boolean): Promise<void> {
    await this.#t.step(`/admin/scores/${String(scoreId)}/hide`, { hidden });
  }

  setRole(id: string, role: Role): Promise<StaffUserDetail> {
    return this.#t.request(user(id), staffUserDetailSchema, { role }, 'PATCH');
  }

  /** Give a rank by hand; null brings the earned one back. */
  setRank(id: string, rank: GivenRank | null): Promise<StaffUserDetail> {
    return this.#t.request(`${user(id)}/rank`, staffUserDetailSchema, { rank }, 'PUT');
  }

  /** Give one token; a `conflict` when the player holds the most already. */
  gift(id: string, token: AccountToken): Promise<StaffUserDetail> {
    return this.#t.request(`${user(id)}/gift`, staffUserDetailSchema, { token });
  }

  async deleteUser(id: string): Promise<void> {
    await this.#t.step(user(id), undefined, 'DELETE');
  }

  async sendReset(id: string): Promise<void> {
    await this.#t.step(`${user(id)}/reset`, {});
  }

  resetMfa(id: string): Promise<StaffUserDetail> {
    return this.#t.request(`${user(id)}/mfa`, staffUserDetailSchema, undefined, 'DELETE');
  }

  async invite(email: string, locale: Locale): Promise<void> {
    await this.#t.step('/admin/users', { email, locale });
  }

  async audit(): Promise<AuditEntry[]> {
    return (await this.#t.request('/admin/audit', auditListSchema)).entries;
  }
}
