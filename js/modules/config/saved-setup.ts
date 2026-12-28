/**
 * The ship setup admins saved for every player (shared/game-setup.ts). The
 * last one seen stays on this device, so the game opens with it offline too.
 */
import { applyGameSetup, currentSetupSchema, type GameSetup } from '../../../shared/game-setup.ts';
import { versionListSchema, type SavedVersion } from '../../../shared/version-list.ts';
import { AccountsError, type ApiTransport } from '../accounts/api-transport.ts';
import { errorContext, logger } from '../core/logger.ts';
import { STORAGE_KEYS } from '../persistence/storage-keys.ts';
import type { StoragePort } from '../persistence/storage-port.ts';

/** The start of the game waits this long for the server, then takes what the device has. */
const WAIT_MS = 1000;

type Transport = Pick<ApiTransport, 'request'>;

async function fetchSetup(transport: Transport, storage: StoragePort): Promise<void> {
  try {
    storage.write(STORAGE_KEYS.gameSetup, await transport.request('/game-setup', currentSetupSchema));
  } catch (error) {
    if (!(error instanceof AccountsError)) throw error;
    logger.warning('gameSetup.fetchFailed', errorContext(error));
  }
}

/** Fetch the setup and use it. An answer that comes too late is kept for the next start. */
export async function useSavedSetup(transport: Transport, storage: StoragePort, waitMs = WAIT_MS): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, waitMs);
  });
  await Promise.race([fetchSetup(transport, storage), late]);
  clearTimeout(timer);
  const setup = storage.read(STORAGE_KEYS.gameSetup, currentSetupSchema)?.setup ?? null;
  if (setup !== null) applyGameSetup(setup);
}

/** The admin's side: save a setup for every player, see the log, and go back. */
export class SetupApi {
  readonly #t: Transport;

  constructor(transport: Transport) {
    this.#t = transport;
  }

  async versions(): Promise<SavedVersion[]> {
    return (await this.#t.request('/admin/game-setups', versionListSchema)).versions;
  }

  /** Null goes back to the game's own files. */
  async save(setup: GameSetup | null): Promise<SavedVersion[]> {
    return (await this.#t.request('/admin/game-setups', versionListSchema, { setup })).versions;
  }

  async restore(id: number): Promise<SavedVersion[]> {
    return (await this.#t.request(`/admin/game-setups/${String(id)}/restore`, versionListSchema, {})).versions;
  }
}
