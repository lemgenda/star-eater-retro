/**
 * HTTP client for cloud progress and autosaves (docs/accounts-design.md,
 * phase E). Shares the account client's transport and session cookie.
 */
import {
  progressSchema,
  resumeSchema,
  saveListSchema,
  saveRevisionSchema,
  type AutosaveSlot,
  type Progress,
  type Resume,
  type SaveSummary,
  type SaveWrite,
} from '../../../shared/progress-contract.ts';
import type { ApiTransport } from './api-transport.ts';

export class ProgressApi {
  readonly #t: ApiTransport;

  constructor(transport: ApiTransport) {
    this.#t = transport;
  }

  progress(): Promise<Progress> {
    return this.#t.request('/me/progress', progressSchema);
  }

  /** Merge this device's progress into the account; answers the merged result. */
  merge(progress: Progress): Promise<Progress> {
    return this.#t.request('/me/progress', progressSchema, progress);
  }

  async saves(): Promise<SaveSummary[]> {
    return (await this.#t.request('/me/saves', saveListSchema)).saves;
  }

  async writeSave(slot: AutosaveSlot, save: SaveWrite): Promise<number> {
    return (await this.#t.request(`/me/saves/${slot}`, saveRevisionSchema, save, 'PUT')).revision;
  }

  resume(slot: AutosaveSlot): Promise<Resume> {
    return this.#t.request(`/me/saves/${slot}/resume`, resumeSchema, {});
  }
}
