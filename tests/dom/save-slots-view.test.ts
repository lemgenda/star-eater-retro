/**
 * @vitest-environment jsdom
 *
 * Saving from the pause window (owner, 2026-12-26): a free place is taken
 * without a question; with five saved games the player picks one to overwrite.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MANUAL_SLOTS, type ManualSlot, type SaveSummary, type TokenPurse } from '../../shared/progress-contract.ts';
import { AccountsError } from '../../js/modules/accounts/api-transport.ts';
import type { SavePoint } from '../../js/modules/app/game-session.ts';
import type { SaveWriter } from '../../js/modules/saves/save-writer.ts';
import { ChoicePopup } from '../../js/modules/ui/choice-popup.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { paintRetroIcons } from '../../js/modules/ui/retro-icon-buttons.ts';
import { SaveSlotsView, slotNumber } from '../../js/modules/ui/save-slots-view.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { logRecords } from '../setup.ts';

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const point = {} as SavePoint;
const inSlot = (slot: ManualSlot, savedAt: number): SaveSummary => ({
  slot, mode: 'endless', revision: 1, format: 1, gameVer: '0.0.0', level: 81, score: 5000, savedAt,
});

function setup(tokens: TokenPurse, taken: readonly ManualSlot[], saveManual: () => Promise<void> = () => Promise.resolve()) {
  // The third one is the oldest.
  const saves = [...taken.map((slot, i) => inSlot(slot, i === 2 ? 1 : 100 + i)), { ...inSlot('manual-1', 0), slot: 'auto-endless' as const }];
  const writer = {
    state: { tokens, saves },
    may: vi.fn(() => true),
    saveManual: vi.fn(saveManual),
    refresh: vi.fn(() => Promise.resolve()),
  };
  const popup = new ChoicePopup(new ModalController());
  return { writer, popup, view: new SaveSlotsView(writer as unknown as SaveWriter, popup) };
}

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('SaveSlotsView', () => {
  it('keeps the icon and the label of the Save button in the pause window', () => {
    paintRetroIcons();
    const { writer, view } = setup({ save: 2, load: 0 }, []);
    const button = byId('pause-save', HTMLButtonElement);
    view.renderSaveButton(true);
    expect(button.hidden).toBe(false);
    expect(button.querySelector('canvas.retro-icon')).not.toBeNull();
    expect(button.querySelector('.button-label')?.textContent).toBe('Save game (2 Save Tokens)');
    view.renderSaveButton(false);
    expect(button.hidden).toBe(true);
    writer.may.mockReturnValue(false);
    view.renderSaveButton(true);
    expect(button.hidden).toBe(true);
  });

  it('takes the first free place without a question', async () => {
    const { writer, popup, view } = setup({ save: 2, load: 0 }, ['manual-1', 'manual-3']);
    expect(await view.save(point)).toBe('manual-2');
    expect(writer.saveManual).toHaveBeenCalledWith(point, 'manual-2');
    expect(popup.dialog.open).toBe(false);
    expect(slotNumber('manual-2')).toBe(2);
  });

  it('asks which saved game to overwrite when all five places are taken, the oldest chosen', async () => {
    const { writer, popup, view } = setup({ save: 1, load: 0 }, MANUAL_SLOTS);
    const given = view.save(point);
    expect(byId('choice-text', HTMLElement).textContent).toContain('1 of 1 Save Tokens (at most 5)');
    expect(document.querySelectorAll('#choice-list input')).toHaveLength(5);
    expect(document.querySelector<HTMLInputElement>('#choice-list input:checked')?.value).toBe('manual-3');
    popup.dialog.close('');
    expect(await given).toBeNull();
    expect(writer.saveManual).not.toHaveBeenCalled();
    const taken = view.save(point);
    popup.dialog.close('ok');
    expect(await taken).toBe('manual-3');
  });

  it('says so when no token is left', async () => {
    const { writer, popup, view } = setup({ save: 0, load: 1 }, []);
    const done = view.save(point);
    expect(byId('choice-text', HTMLElement).textContent).toContain('no token');
    expect(byId('choice-cancel', HTMLButtonElement).hidden).toBe(true);
    popup.dialog.close('ok');
    expect(await done).toBeNull();
    expect(writer.saveManual).not.toHaveBeenCalled();
  });

  it('says why a save failed and fetches the state again', async () => {
    const reasons = [[new AccountsError('conflict'), 'changed on another device'], [new AccountsError('noToken'), 'no token'], [new TypeError('bug'), 'Saving did not work']] as const;
    for (const [error, words] of reasons) {
      const { writer, popup, view } = setup({ save: 1, load: 0 }, [], () => Promise.reject(error));
      writer.refresh.mockRejectedValue(new AccountsError('internal'));
      const done = view.save(point);
      await settle();
      expect(byId('choice-text', HTMLElement).textContent).toContain(words);
      expect(writer.refresh).toHaveBeenCalledOnce();
      popup.dialog.close('ok');
      expect(await done).toBeNull();
    }
    expect(logRecords.map((r) => r.event)).toEqual(expect.arrayContaining(['slots.saveFailed', 'slots.refreshFailed']));
  });
});
