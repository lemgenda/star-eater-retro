/**
 * HTTP client for cloud progress, saves and tokens (docs/accounts-design.md,
 * phases E and F). Shares the account client's transport and session cookie.
 */
import {
  progressSchema,
  resumeSchema,
  saveListSchema,
  saveRevisionSchema,
  tokenPurseSchema,
  type Progress,
  type Resume,
  type SaveList,
  type SaveSlot,
  type SaveWrite,
  type TokenGain,
  type TokenPurse,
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

  /** The slots this account may use, and its tokens. */
  saves(): Promise<SaveList> {
    return this.#t.request('/me/saves', saveListSchema);
  }

  async writeSave(slot: SaveSlot, save: SaveWrite): Promise<number> {
    return (await this.#t.request(`/me/saves/${slot}`, saveRevisionSchema, save, 'PUT')).revision;
  }

  resume(slot: SaveSlot): Promise<Resume> {
    return this.#t.request(`/me/saves/${slot}/resume`, resumeSchema, {});
  }

  /** Empty the Endless autosave for a confirmed new run; answers the slot list. */
  deleteEndlessSave(): Promise<SaveList> {
    return this.#t.request('/me/saves/auto-endless', saveListSchema, undefined, 'DELETE');
  }

  /** Report a token pickup; answers the account's tokens. */
  gainToken(gain: TokenGain): Promise<TokenPurse> {
    return this.#t.request('/me/tokens/gain', tokenPurseSchema, gain);
  }
}
