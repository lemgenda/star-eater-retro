/** HTTP client for Santa Adventure (docs/events/santa-season-2026.md), over the account client's transport. */
import * as z from 'zod';
import {
  santaAnswerSchema,
  santaStartSchema,
  santaStatusSchema,
  type SantaAnswer,
  type SantaReport,
  type SantaStart,
  type SantaStatus,
} from '../../../shared/santa-contract.ts';
import type { ApiTransport } from './api-transport.ts';

export class SantaApi {
  readonly #t: ApiTransport;

  constructor(transport: ApiTransport) {
    this.#t = transport;
  }

  status(): Promise<SantaStatus> {
    return this.#t.request('/santa', santaStatusSchema);
  }

  start(): Promise<SantaStart> {
    return this.#t.request('/santa/runs', santaStartSchema, {});
  }

  /** Without a save a report is small enough to outlive the page. */
  report(report: SantaReport): Promise<SantaAnswer> {
    return this.#t.request('/santa/runs', santaAnswerSchema, report, 'PUT', { keepalive: report.save === null });
  }

  async gainNickToken(runId: string): Promise<void> {
    await this.#t.request('/santa/nick-token', z.object({ kept: z.boolean() }), { runId });
  }
}
