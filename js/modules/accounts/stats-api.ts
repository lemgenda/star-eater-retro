/**
 * HTTP client for statistics, the daily streak and achievements
 * (docs/accounts-design.md, Section 8, phase G).
 */
import * as z from 'zod';
import { myStatsSchema, statsReportResultSchema, type MyStats, type StatsReport } from '../../../shared/stats-contract.ts';
import type { ApiTransport } from './api-transport.ts';

const okSchema = z.object({ ok: z.literal(true) });

export class StatsApi {
  readonly #t: ApiTransport;

  constructor(transport: ApiTransport) {
    this.#t = transport;
  }

  /** Add a report; answers the achievements it earned. */
  async report(report: StatsReport, keepalive = false): Promise<string[]> {
    return (await this.#t.request('/me/stats', statsReportResultSchema, report, 'POST', { keepalive })).earned;
  }

  mine(): Promise<MyStats> {
    return this.#t.request('/me/stats', myStatsSchema);
  }

  async showcase(ids: readonly string[]): Promise<void> {
    await this.#t.request('/me/achievements/showcase', okSchema, { ids }, 'PUT');
  }
}
