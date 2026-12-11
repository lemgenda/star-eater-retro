/**
 * Writes autosaves for the signed-in player (design Section 6.1): the
 * campaign slot for Pilots and up, the Endless slot for Aces. Keeps the
 * last known revision per slot; a conflict (another device wrote first)
 * refreshes the slot list and tries once more, since the newest run wins.
 */
import type { Right } from '../../../shared/accounts-contract.ts';
import type { RunTicket } from '../../../shared/leaderboard-contract.ts';
import { slotForMode, type AutosaveSlot, type SaveSummary, type SaveWrite } from '../../../shared/progress-contract.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import type { ProgressApi } from '../accounts/progress-api.ts';
import { GAME_VERSION } from '../app/game-version.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { World } from '../world/types.ts';
import { captureRun, SNAPSHOT_FORMAT } from './run-snapshot.ts';

const RIGHT_OF_SLOT: Readonly<Record<AutosaveSlot, Right>> = {
  'auto-campaign': 'campaignAutosave',
  'auto-endless': 'endlessAutosave',
};

export class Autosaver {
  readonly #api: ProgressApi;
  readonly #rights: () => readonly Right[];
  #revisions = new Map<AutosaveSlot, number>();
  #onChange: (saves: readonly SaveSummary[]) => void = () => undefined;

  /** `rights` reads the signed-in account's rights; empty when signed out. */
  constructor(api: ProgressApi, rights: () => readonly Right[]) {
    this.#api = api;
    this.#rights = rights;
  }

  /** Hear the slot list after every refresh or write, for the title screen. */
  onChange(listener: (saves: readonly SaveSummary[]) => void): void {
    this.#onChange = listener;
  }

  may(slot: AutosaveSlot): boolean {
    return this.#rights().includes(RIGHT_OF_SLOT[slot]);
  }

  /** Reload the slots this account may use; empty when signed out. */
  async refresh(): Promise<readonly SaveSummary[]> {
    if (!this.may('auto-campaign')) {
      this.#revisions.clear();
      this.#onChange([]);
      return [];
    }
    const saves = (await this.#api.saves()).filter((s) => this.may(s.slot));
    this.#revisions = new Map(saves.map((s) => [s.slot, s.revision]));
    this.#onChange(saves);
    return saves;
  }

  /** Save the run as it stands at the start of this level; failures are logged, never thrown. */
  async save(world: World, ticket: RunTicket): Promise<void> {
    const slot = slotForMode(world.run.startMode);
    if (!this.may(slot)) return;
    const run = world.run;
    const body: Omit<SaveWrite, 'revision'> = {
      runId: ticket.runId,
      format: SNAPSHOT_FORMAT,
      gameVer: GAME_VERSION,
      facts: {
        mode: run.startMode,
        level: run.level,
        score: run.bestScore,
        bosses: run.bossesDefeated,
        durationS: Math.floor(run.playTime),
        continues: run.continues,
      },
      data: JSON.stringify(captureRun(world)),
    };
    try {
      await this.#write(slot, body);
    } catch (error) {
      if (!(error instanceof AccountsError && error.code === 'conflict')) {
        logger.warning('autosave.failed', { slot, ...errorContext(error) });
        return;
      }
      try {
        await this.refresh();
        await this.#write(slot, body);
      } catch (retryError) {
        logger.warning('autosave.retryFailed', { slot, ...errorContext(retryError) });
      }
    }
  }

  async #write(slot: AutosaveSlot, body: Omit<SaveWrite, 'revision'>): Promise<void> {
    const revision = await this.#api.writeSave(slot, { ...body, revision: this.#revisions.get(slot) ?? 0 });
    this.#revisions.set(slot, revision);
    logger.info('autosave.written', { slot, level: body.facts.level, revision });
    await this.refresh();
  }
}
