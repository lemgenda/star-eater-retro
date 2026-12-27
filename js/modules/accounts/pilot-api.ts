/** HTTP client for the pilot's portraits, over the account client's transport. */
import { PORTRAIT_WAIT_MS, pilotStatusSchema, type PilotStatus } from '../../../shared/pilot-contract.ts';
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import type { ApiTransport } from './api-transport.ts';

const PATH = '/me/avatar';

export class PilotApi {
  readonly #t: ApiTransport;

  constructor(transport: ApiTransport) {
    this.#t = transport;
  }

  status(): Promise<PilotStatus> {
    return this.#t.request(PATH, pilotStatusSchema);
  }

  /** A new pilot, drawn by lot on the server. */
  newPilot(style: VisualStyleId): Promise<PilotStatus> {
    return this.#t.request(PATH, pilotStatusSchema, { style }, 'POST', { timeoutMs: PORTRAIT_WAIT_MS });
  }

  /** The present pilot in a style that has no picture yet. */
  addPicture(style: VisualStyleId): Promise<PilotStatus> {
    return this.#t.request(`${PATH}/pictures`, pilotStatusSchema, { style }, 'POST', { timeoutMs: PORTRAIT_WAIT_MS });
  }

  picture(id: string): Promise<Blob> {
    return this.#t.file(`${PATH}/pictures/${id}`);
  }
}
