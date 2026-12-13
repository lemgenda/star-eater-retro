/**
 * Writes saves for the signed-in player (design Sections 6.1 and 6.2):
 * autosaves (the campaign slot for Pilots and up, the Endless slot for
 * Aces) and manual saves into the 5 slots an Ace fills with Save Tokens.
 * Keeps the last known revision per slot and the account's tokens. An
 * autosave that meets a conflict (another device wrote first) refreshes
 * and tries once more, since the newest run wins; a manual save reports
 * the conflict instead, because it spent the player's choice.
 */
import type { Right } from '../../../shared/accounts-contract.ts';
import {
  isManualSlot,
  slotForMode,
  type SaveList,
  type SaveSlot,
  type SaveSummary,
  type SaveWrite,
  type TokenKind,
  type TokenPurse,
} from '../../../shared/progress-contract.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import type { ProgressApi } from '../accounts/progress-api.ts';
import type { SavePoint } from '../app/game-session.ts';
import { GAME_VERSION } from '../app/game-version.ts';
import { errorContext, logger } from '../core/logger.ts';
import { SNAPSHOT_FORMAT } from './run-snapshot.ts';

const NO_TOKENS: TokenPurse = { save: 0, load: 0 };

export interface SaveState {
  readonly saves: readonly SaveSummary[];
  readonly tokens: TokenPurse;
}

const rightOfSlot = (slot: SaveSlot): Right => {
  if (isManualSlot(slot)) return 'saveTokens';
  return slot === 'auto-campaign' ? 'campaignAutosave' : 'endlessAutosave';
};

/** The write body for a save point: what the server checks, and the snapshot. */
export function saveBody(point: SavePoint): Omit<SaveWrite, 'revision'> {
  const snap = point.snapshot;
  return {
    runId: point.ticket.runId,
    format: SNAPSHOT_FORMAT,
    gameVer: GAME_VERSION,
    facts: {
      mode: snap.startMode,
      level: snap.level,
      score: snap.bestScore,
      bosses: snap.bossesDefeated,
      durationS: Math.floor(snap.playTime),
      continues: snap.continues,
    },
    data: JSON.stringify(snap),
  };
}

export class SaveWriter {
  readonly #api: ProgressApi;
  readonly #rights: () => readonly Right[];
  #revisions = new Map<SaveSlot, number>();
  #state: SaveState = { saves: [], tokens: NO_TOKENS };
  #onChange: (state: SaveState) => void = () => undefined;

  /** `rights` reads the signed-in account's rights; empty when signed out. */
  constructor(api: ProgressApi, rights: () => readonly Right[]) {
    this.#api = api;
    this.#rights = rights;
  }

  /** Hear the slots and tokens after every refresh or write. */
  onChange(listener: (state: SaveState) => void): void {
    this.#onChange = listener;
  }

  get state(): SaveState {
    return this.#state;
  }

  may(slot: SaveSlot): boolean {
    return this.#rights().includes(rightOfSlot(slot));
  }

  /** Reload the slots this account may use, and its tokens; empty when signed out. */
  async refresh(): Promise<SaveState> {
    if (!this.may('auto-campaign')) {
      this.#revisions.clear();
      return this.#publish({ saves: [], tokens: NO_TOKENS });
    }
    return this.#take(await this.#api.saves());
  }

  /**
   * Empty the Endless autosave: the player confirmed a new Endless run
   * (spec 20.2). Throws `AccountsError` for the dialog to show.
   */
  async resetEndless(): Promise<void> {
    if (!this.may('auto-endless')) return;
    this.#take(await this.#api.deleteEndlessSave());
    logger.info('save.endlessReset', {});
  }

  #take(list: SaveList): SaveState {
    const saves = list.saves.filter((s) => this.may(s.slot));
    this.#revisions = new Map(saves.map((s) => [s.slot, s.revision]));
    return this.#publish({ saves, tokens: list.tokens });
  }

  /** Autosave the run as it stood at the start of this level; failures are logged, never thrown. */
  async autosave(point: SavePoint): Promise<void> {
    const slot = slotForMode(point.snapshot.startMode);
    if (!this.may(slot)) return;
    const body = saveBody(point);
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

  /** Spend a Save Token on a manual slot; throws `AccountsError` (noToken, conflict) for the dialog to show. */
  async saveManual(point: SavePoint, slot: SaveSlot): Promise<void> {
    if (!isManualSlot(slot) || !this.may(slot)) throw new RangeError(`Not a manual slot this account may use: ${slot}`);
    await this.#write(slot, saveBody(point));
  }

  /** Report a token picked up in a run; the server's count replaces the local one. */
  async gainToken(point: Pick<SavePoint, 'ticket'>, kind: TokenKind, playS: number): Promise<void> {
    if (!this.may('manual-1')) return;
    try {
      const tokens = await this.#api.gainToken({ runId: point.ticket.runId, mode: point.ticket.mode, kind, playS: Math.floor(playS) });
      this.#publish({ ...this.#state, tokens });
    } catch (error) {
      logger.warning('token.gainFailed', { kind, ...errorContext(error) });
    }
  }

  async #write(slot: SaveSlot, body: Omit<SaveWrite, 'revision'>): Promise<void> {
    const revision = await this.#api.writeSave(slot, { ...body, revision: this.#revisions.get(slot) ?? 0 });
    this.#revisions.set(slot, revision);
    logger.info('save.written', { slot, level: body.facts.level, revision });
    await this.refresh();
  }

  #publish(state: SaveState): SaveState {
    this.#state = state;
    this.#onChange(state);
    return state;
  }
}
