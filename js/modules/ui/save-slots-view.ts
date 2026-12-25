/**
 * The 5 manual save slots (design Section 6.2): one dialog that saves the
 * run into a slot for a Save Token (asking before it overwrites a filled
 * slot) or picks a slot to continue for a Load Token. The slot list and
 * token counts come from the save writer; the server spends the tokens.
 */
import { MANUAL_SLOTS, TOKEN_MAX, type ManualSlot, type SaveSummary } from '../../../shared/progress-contract.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import type { SavePoint } from '../app/game-session.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { SaveWriter } from '../saves/save-writer.ts';
import { byId, labelOf, setText } from './dom.ts';
import { t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';

type SlotMode = 'save' | 'load';

export const slotNumber = (slot: ManualSlot): number => MANUAL_SLOTS.indexOf(slot) + 1;
const isManual = (value: string): value is ManualSlot => (MANUAL_SLOTS as readonly string[]).includes(value);
const modeName = (save: SaveSummary): string => t(save.mode === 'endless' ? 'slots.modeEndless' : 'slots.modeCampaign');

export class SaveSlotsView {
  readonly #writer: SaveWriter;
  readonly #modals: ModalController;
  readonly #dialog = byId('dlg-slots', HTMLDialogElement);
  readonly #error = byId('slots-error', HTMLElement);

  constructor(writer: SaveWriter, modals: ModalController) {
    this.#writer = writer;
    this.#modals = modals;
  }

  /** Whether this account may use manual slots at all (Aces and up). */
  get available(): boolean {
    return this.#writer.may('manual-1');
  }

  /** Whether any manual slot holds a save, for the title screen's Load button. */
  get anySaved(): boolean {
    return this.available && this.#manualSaves().length > 0;
  }

  /** The Save button of the pause window: shown when this account can save the run, with the tokens it holds. */
  renderSaveButton(canSave: boolean): void {
    const button = byId('pause-save', HTMLButtonElement);
    button.hidden = !this.available || !canSave;
    setText(labelOf(button), t('slots.saveButtonCount', { count: this.#writer.state.tokens.save }));
  }

  /** Save the run into a chosen slot; the slot once written, null when the player gives up. */
  async save(point: SavePoint): Promise<ManualSlot | null> {
    setText(this.#error, '');
    for (;;) {
      const slot = await this.#pick('save');
      if (slot === null) return null;
      if (!(await this.#confirmOverwrite(slot))) continue;
      try {
        await this.#writer.saveManual(point, slot);
        return slot;
      } catch (error) {
        setText(this.#error, this.#message(error));
        if (!(error instanceof AccountsError)) logger.warning('slots.saveFailed', { slot, ...errorContext(error) });
        await this.#refreshQuietly();
      }
    }
  }

  /** The filled slot the player chose to continue, or null. */
  load(): Promise<ManualSlot | null> {
    setText(this.#error, '');
    return this.#pick('load');
  }

  /** Redraw the slots for the mode; also after a language change. */
  render(mode: SlotMode): void {
    const { tokens } = this.#writer.state;
    const left = mode === 'save' ? tokens.save : tokens.load;
    setText(byId('slots-title', HTMLElement), t(mode === 'save' ? 'slots.saveHeading' : 'slots.loadHeading'));
    setText(byId('slots-note', HTMLElement), t(mode === 'save' ? 'slots.saveNote' : 'slots.loadNote'));
    setText(byId('slots-tokens', HTMLElement), t('slots.tokens', { save: tokens.save, load: tokens.load, max: TOKEN_MAX }));
    const saves = this.#manualSaves();
    for (const slot of MANUAL_SLOTS) {
      const save = saves.find((s) => s.slot === slot);
      const button = byId(`slot-${slot}`, HTMLButtonElement);
      const n = slotNumber(slot);
      setText(
        button,
        save === undefined ? t('slots.empty', { slot: n }) : t('slots.filled', { slot: n, mode: modeName(save), level: save.level, score: save.score }),
      );
      button.disabled = left === 0 || (mode === 'load' && save === undefined);
    }
    if (left === 0 && this.#error.textContent === '') setText(this.#error, t('slots.noToken'));
  }

  async #pick(mode: SlotMode): Promise<ManualSlot | null> {
    this.render(mode);
    const choice = await this.#modals.open(this.#dialog, { dismissable: true });
    return isManual(choice) ? choice : null;
  }

  async #confirmOverwrite(slot: ManualSlot): Promise<boolean> {
    const save = this.#manualSaves().find((s) => s.slot === slot);
    if (save === undefined) return true;
    setText(byId('overwrite-body', HTMLElement), t('slots.overwriteBody', { slot: slotNumber(slot), mode: modeName(save), level: save.level }));
    return (await this.#modals.open(byId('dlg-overwrite', HTMLDialogElement), { dismissable: true })) === 'yes';
  }

  #manualSaves(): SaveSummary[] {
    return this.#writer.state.saves.filter((s) => isManual(s.slot));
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
