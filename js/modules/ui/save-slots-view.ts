/**
 * Saving a run from the pause window (design Section 6.2): a Save Token puts
 * it into a free place without a question. With all five places taken, the
 * player picks the saved game to overwrite, the oldest one chosen beforehand
 * (owner, 2026-12-26). The server spends the tokens.
 */
import { MANUAL_SLOTS, TOKEN_MAX, type ManualSlot } from '../../../shared/progress-contract.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import type { SavePoint } from '../app/game-session.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { SaveWriter } from '../saves/save-writer.ts';
import type { ChoicePopup } from './choice-popup.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
import { manualSaves, saveChoices } from './start-options.ts';

export const slotNumber = (slot: ManualSlot): number => MANUAL_SLOTS.indexOf(slot) + 1;

export class SaveSlotsView {
  readonly #writer: SaveWriter;
  readonly #popup: Pick<ChoicePopup, 'ask' | 'tell'>;

  constructor(writer: SaveWriter, popup: Pick<ChoicePopup, 'ask' | 'tell'>) {
    this.#writer = writer;
    this.#popup = popup;
  }

  /** Whether this account may use manual slots at all (Aces and up). */
  get available(): boolean {
    return this.#writer.may('manual-1');
  }

  /** The Save button of the pause window: shown when this account can save the run, with the tokens it holds. */
  renderSaveButton(canSave: boolean): void {
    const button = byId('pause-save', HTMLButtonElement);
    button.hidden = !this.available || !canSave;
    setText(byId('pause-tokens', HTMLElement), t('slots.tokensLeft', { count: this.#writer.state.tokens.save }));
  }

  /** Save the run; the slot once written, null when it was not saved. */
  async save(point: SavePoint): Promise<ManualSlot | null> {
    if (this.#writer.state.tokens.save === 0) {
      await this.#popup.tell(t('slots.saveHeading'), t('slots.noToken'));
      return null;
    }
    const slot = this.#free() ?? (await this.#pick());
    if (slot === null) return null;
    try {
      await this.#writer.saveManual(point, slot);
      return slot;
    } catch (error) {
      if (!(error instanceof AccountsError)) logger.warning('slots.saveFailed', { slot, ...errorContext(error) });
      await this.#refreshQuietly();
      await this.#popup.tell(t('slots.saveHeading'), this.#message(error));
      return null;
    }
  }

  #free(): ManualSlot | null {
    const taken = manualSaves(this.#writer.state.saves).map((save) => save.slot);
    return MANUAL_SLOTS.find((slot) => !taken.includes(slot)) ?? null;
  }

  async #pick(): Promise<ManualSlot | null> {
    const { saves, tokens } = this.#writer.state;
    const oldestFirst = manualSaves(saves).toSorted((a, b) => a.savedAt - b.savedAt);
    const choice = await this.#popup.ask({
      title: t('slots.overwriteHeading'),
      text: t('slots.overwriteBody', { count: tokens.save, max: TOKEN_MAX.save }),
      choices: saveChoices(oldestFirst),
      confirm: t('slots.overwriteYes'),
    });
    return MANUAL_SLOTS.find((slot) => slot === choice) ?? null;
  }

  #message(error: unknown): string {
    if (error instanceof AccountsError && error.code === 'noToken') return t('slots.noToken');
    if (error instanceof AccountsError && error.code === 'conflict') return t('slots.conflict');
    return t('slots.failed');
  }

  async #refreshQuietly(): Promise<void> {
    try {
      await this.#writer.refresh();
    } catch (error) {
      logger.warning('slots.refreshFailed', errorContext(error));
    }
  }
}
