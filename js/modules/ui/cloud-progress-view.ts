/**
 * Cloud progress on the start screen (design Sections 6 and 7.5): the
 * one-time import question, the saved games of the account, and turning a
 * chosen one into a resumable run.
 */
import type { Me } from '../../../shared/accounts-contract.ts';
import type { RunTicket } from '../../../shared/leaderboard-contract.ts';
import { SAVE_SLOTS, type SaveSlot, type TokenPurse } from '../../../shared/progress-contract.ts';
import type { ApiTransport } from '../accounts/api-transport.ts';
import { CloudSync } from '../accounts/cloud-sync.ts';
import { ProgressApi } from '../accounts/progress-api.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { NO_TOKENS, SaveWriter, type SaveState } from '../saves/save-writer.ts';
import { runSnapshotSchema, snapshotFormatSchema, type RunSnapshot } from '../saves/run-snapshot.ts';
import type { ChoicePopup } from './choice-popup.ts';
import { byId } from './dom.ts';
import type { ModalController } from './modal-controller.ts';
import { SaveSlotsView } from './save-slots-view.ts';

export interface CloudProgressOptions {
  readonly transport: ApiTransport;
  readonly storage: StoragePort;
  readonly modals: ModalController;
  readonly popup: ChoicePopup;
  readonly account: () => Me | null;
  /** Local progress changed (for example Endless became unlocked). */
  readonly onMerged: () => void;
}

export interface ResumableRun {
  readonly ticket: RunTicket;
  readonly snapshot: RunSnapshot;
  /** The account's tokens after the resume, so token pickups keep dropping. */
  readonly tokens?: Partial<TokenPurse>;
}

export const NO_SAVES: SaveState = { saves: [], tokens: NO_TOKENS };

export const isSaveSlot = (value: string): value is SaveSlot => (SAVE_SLOTS as readonly string[]).includes(value);

export class CloudProgressView {
  readonly writer: SaveWriter;
  readonly slots: SaveSlotsView;
  readonly sync: CloudSync;
  readonly #api: ProgressApi;
  /** The last refresh failed, so what the writer still holds may belong to another account. */
  #stale = true;

  constructor(o: CloudProgressOptions) {
    this.#api = new ProgressApi(o.transport);
    this.writer = new SaveWriter(this.#api, () => o.account()?.rights ?? []);
    this.slots = new SaveSlotsView(this.writer, o.popup);
    this.sync = new CloudSync({
      api: this.#api,
      storage: o.storage,
      askImport: async () => (await o.modals.open(byId('dlg-import', HTMLDialogElement), { dismissable: false })) === 'yes',
      onMerged: o.onMerged,
    });
  }

  /** What the account has to go on with, for the game modes of the start screen. */
  get saves(): SaveState {
    return this.#stale ? NO_SAVES : this.writer.state;
  }

  /** Every sign-in and sign-out: sync progress, then fetch the saved games. */
  async accountChanged(me: Me | null): Promise<void> {
    try {
      await this.sync.signedIn(me);
      await this.writer.refresh();
      this.#stale = false;
    } catch (error) {
      logger.warning('cloudProgress.refreshFailed', errorContext(error));
      this.#stale = true;
    }
  }

  /** The account's tokens of the kinds that may drop for it in a new run; undefined for a guest, or while they are not known. */
  tokensForRun(): Partial<TokenPurse> | undefined {
    if (this.#stale || !this.writer.may('auto-campaign')) return undefined;
    const { tokens } = this.writer.state;
    return this.slots.available ? tokens : { pilot: tokens.pilot };
  }

  /** A token was spent outside a run. */
  tokenSpent(): Promise<void> {
    return this.#refreshQuietly();
  }

  /** The run was already granted; a failed refresh only leaves the token count stale. */
  async #refreshQuietly(): Promise<void> {
    try {
      await this.writer.refresh();
    } catch (error) {
      logger.warning('cloudProgress.refreshFailed', errorContext(error));
    }
  }

  /** A new run ticket and the parsed snapshot, or null with the reason logged. */
  async resume(slot: SaveSlot): Promise<ResumableRun | null> {
    try {
      const resumed = await this.#api.resume(slot);
      if (!snapshotFormatSchema.safeParse(resumed.format).success) {
        logger.warning('saves.unknownFormat', { slot, format: resumed.format });
        return null;
      }
      const parsed = runSnapshotSchema.safeParse(JSON.parse(resumed.data));
      if (!parsed.success) {
        logger.warning('saves.invalidSnapshot', { slot });
        return null;
      }
      await this.#refreshQuietly();
      const tokens = this.tokensForRun();
      return { ticket: resumed.ticket, snapshot: parsed.data, ...(tokens === undefined ? {} : { tokens }) };
    } catch (error) {
      logger.warning('saves.resumeFailed', { slot, ...errorContext(error) });
      return null;
    }
  }
}
