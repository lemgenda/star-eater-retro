/**
 * Cloud progress on the title screen (design Sections 6.1 and 7.5): the
 * one-time import question, the "continue from level N" buttons for the
 * autosave slots, and turning a chosen slot into a resumable run.
 */
import type { Me } from '../../../shared/accounts-contract.ts';
import type { RunTicket } from '../../../shared/leaderboard-contract.ts';
import type { AutosaveSlot, SaveSummary } from '../../../shared/progress-contract.ts';
import type { ApiTransport } from '../accounts/api-transport.ts';
import { CloudSync } from '../accounts/cloud-sync.ts';
import { ProgressApi } from '../accounts/progress-api.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { Autosaver } from '../saves/autosaver.ts';
import { runSnapshotSchema, SNAPSHOT_FORMAT, type RunSnapshot } from '../saves/run-snapshot.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';

export interface CloudProgressOptions {
  readonly transport: ApiTransport;
  readonly storage: StoragePort;
  readonly modals: ModalController;
  readonly account: () => Me | null;
  /** Local progress changed (for example Endless became unlocked). */
  readonly onMerged: () => void;
}

export interface ResumableRun {
  readonly ticket: RunTicket;
  readonly snapshot: RunSnapshot;
}

const BUTTON_OF_SLOT: Readonly<Record<AutosaveSlot, string>> = {
  'auto-campaign': 'intro-continue-campaign',
  'auto-endless': 'intro-continue-endless',
};

export const isAutosaveSlot = (value: string): value is AutosaveSlot => value === 'auto-campaign' || value === 'auto-endless';

export class CloudProgressView {
  readonly autosaver: Autosaver;
  readonly sync: CloudSync;
  readonly #api: ProgressApi;
  readonly #group = byId('intro-saves', HTMLElement);
  #saves: readonly SaveSummary[] = [];

  constructor(o: CloudProgressOptions) {
    this.#api = new ProgressApi(o.transport);
    this.autosaver = new Autosaver(this.#api, () => o.account()?.rights ?? []);
    this.autosaver.onChange((saves) => {
      this.#saves = saves;
      this.render();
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
      await this.autosaver.refresh();
    } catch (error) {
      logger.warning('cloudProgress.refreshFailed', errorContext(error));
      this.#saves = [];
      this.render();
    }
  }

  /** Redraw the continue buttons; also after a language change. */
  render(): void {
    for (const [slot, id] of Object.entries(BUTTON_OF_SLOT) as [AutosaveSlot, string][]) {
      const save = this.#saves.find((s) => s.slot === slot);
      const button = byId(id, HTMLButtonElement);
      button.hidden = save === undefined;
      if (save !== undefined) {
        setText(button, t(slot === 'auto-campaign' ? 'saves.continueCampaign' : 'saves.continueEndless', { level: save.level }));
      }
    }
    this.#group.hidden = this.#saves.length === 0;
  }

  /** A new run ticket and the parsed snapshot, or null with the reason logged. */
  async resume(slot: AutosaveSlot): Promise<ResumableRun | null> {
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
      return { ticket: resumed.ticket, snapshot: parsed.data };
    } catch (error) {
      logger.warning('saves.resumeFailed', { slot, ...errorContext(error) });
      return null;
    }
  }
}
