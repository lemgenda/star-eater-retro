/**
 * Cloud progress on the title screen (design Sections 6 and 7.5): the
 * one-time import question, the "continue from level N" buttons for the
 * autosave slots, the Load button for the manual slots, and turning a
 * chosen slot into a resumable run.
 */
import type { Me } from '../../../shared/accounts-contract.ts';
import type { RunTicket } from '../../../shared/leaderboard-contract.ts';
import { SAVE_SLOTS, type SaveSlot, type SaveSummary, type TokenPurse } from '../../../shared/progress-contract.ts';
import type { ApiTransport } from '../accounts/api-transport.ts';
import { CloudSync } from '../accounts/cloud-sync.ts';
import { ProgressApi } from '../accounts/progress-api.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { SaveWriter } from '../saves/save-writer.ts';
import { runSnapshotSchema, SNAPSHOT_FORMAT, type RunSnapshot } from '../saves/run-snapshot.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';
import { SaveSlotsView } from './save-slots-view.ts';
import { detach } from '../core/detach.ts';

export interface CloudProgressOptions {
  readonly transport: ApiTransport;
  readonly storage: StoragePort;
  readonly modals: ModalController;
  readonly account: () => Me | null;
  /** Local progress changed (for example Endless became unlocked). */
  readonly onMerged: () => void;
  /** The account's saves were redrawn (the Endless run may have changed). */
  readonly onSaves: () => void;
}

export interface ResumableRun {
  readonly ticket: RunTicket;
  readonly snapshot: RunSnapshot;
  /** The account's tokens after the resume, so token pickups keep dropping. */
  readonly tokens?: TokenPurse;
}


export const isSaveSlot = (value: string): value is SaveSlot => (SAVE_SLOTS as readonly string[]).includes(value);

export class CloudProgressView {
  readonly writer: SaveWriter;
  readonly slots: SaveSlotsView;
  readonly sync: CloudSync;
  readonly #api: ProgressApi;
  readonly #group = byId('intro-saves', HTMLElement);
  readonly #onSaves: () => void;
  #saves: readonly SaveSummary[] = [];

  constructor(o: CloudProgressOptions) {
    this.#api = new ProgressApi(o.transport);
    this.#onSaves = o.onSaves;
    this.writer = new SaveWriter(this.#api, () => o.account()?.rights ?? []);
    this.slots = new SaveSlotsView(this.writer, o.modals);
    this.writer.onChange((state) => {
      this.#saves = state.saves;
      this.render();
    });
    byId('intro-load', HTMLButtonElement).addEventListener('click', () => {
      detach(this.slots.load().then((slot) => {
        if (slot !== null) o.modals.close(byId('dlg-intro', HTMLDialogElement), slot);
      }), 'slots.loadRejected');
    });
    this.sync = new CloudSync({
      api: this.#api,
      storage: o.storage,
      askImport: async () => (await o.modals.open(byId('dlg-import', HTMLDialogElement), { dismissable: false })) === 'yes',
      onMerged: o.onMerged,
    });
  }

  /** Every sign-in and sign-out: sync progress, then show the autosaves. */
  async accountChanged(me: Me | null): Promise<void> {
    try {
      await this.sync.signedIn(me);
      await this.writer.refresh();
    } catch (error) {
      logger.warning('cloudProgress.refreshFailed', errorContext(error));
      this.#saves = [];
      this.render();
    }
  }

  /** The level the account's Endless autosave continues from, or null. */
  endlessLevel(): number | null {
    return this.#saves.find((s) => s.slot === 'auto-endless')?.level ?? null;
  }

  /**
   * Redraw the campaign continue button and Load; also after a language
   * change. The Endless autosave is the one Endless run, shown on the
   * Endless button (EndlessRunView).
   */
  render(): void {
    const campaign = this.#saves.find((s) => s.slot === 'auto-campaign');
    const button = byId('intro-continue-campaign', HTMLButtonElement);
    button.hidden = campaign === undefined;
    if (campaign !== undefined) setText(button, t('saves.continueCampaign', { level: campaign.level }));
    const load = byId('intro-load', HTMLButtonElement);
    load.hidden = !this.slots.anySaved;
    this.#group.hidden = button.hidden && load.hidden;
    this.#onSaves();
  }

  /** The account's tokens for a new run, or undefined where tokens cannot drop. */
  tokensForRun(): TokenPurse | undefined {
    return this.slots.available ? this.writer.state.tokens : undefined;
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
      if (resumed.format !== SNAPSHOT_FORMAT) {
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
