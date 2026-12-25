/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveSummary, TokenPurse } from '../../shared/progress-contract.ts';
import { AccountsError } from '../../js/modules/accounts/api-transport.ts';
import type { SavePoint } from '../../js/modules/app/game-session.ts';
import type { SaveWriter } from '../../js/modules/saves/save-writer.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { paintRetroIcons } from '../../js/modules/ui/retro-icon-buttons.ts';
import { SaveSlotsView, slotNumber } from '../../js/modules/ui/save-slots-view.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { logRecords } from '../setup.ts';

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const point = {} as SavePoint;
const saved: SaveSummary = {
  slot: 'manual-2', mode: 'endless', revision: 1, format: 1, gameVer: '0.0.0', level: 81, score: 5000, savedAt: 0,
};

function setup(tokens: TokenPurse, saveManual: () => Promise<void> = () => Promise.resolve()) {
  const writer = {
    state: { tokens, saves: [saved, { ...saved, slot: 'auto-endless' as const }] },
    may: vi.fn(() => true),
    saveManual: vi.fn(saveManual),
    refresh: vi.fn(() => Promise.resolve()),
  };
  const modals = new ModalController();
  const view = new SaveSlotsView(writer as unknown as SaveWriter, modals);
  const choose = (dialog: string, value: string): void => {
    modals.close(byId(dialog, HTMLDialogElement), value);
  };
  return { writer, view, choose };
}

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('SaveSlotsView', () => {
  it('numbers slots and lists only manual saves', () => {
    const { view } = setup({ save: 1, load: 1 });
    expect(slotNumber('manual-3')).toBe(3);
    expect(view.available).toBe(true);
    expect(view.anySaved).toBe(true);
    view.render('load');
    expect(byId('slot-manual-1', HTMLButtonElement).disabled).toBe(true);
    expect(byId('slot-manual-2', HTMLButtonElement).textContent).toBe('Slot 2: Survival, level 81, 5000 points');
    expect(byId('slots-tokens', HTMLElement).textContent).toContain('Load Tokens: 1');
  });

  it('keeps the icon and the label of the Save button in the pause window', () => {
    paintRetroIcons();
    const { writer, view } = setup({ save: 2, load: 0 });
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

  it('saves into an empty slot without asking', async () => {
    const { writer, view, choose } = setup({ save: 2, load: 0 });
    const done = view.save(point);
    choose('dlg-slots', 'manual-1');
    expect(await done).toBe('manual-1');
    expect(writer.saveManual).toHaveBeenCalledWith(point, 'manual-1');
  });

  it('asks before overwriting, and lets the player pick again or give up', async () => {
    const { writer, view, choose } = setup({ save: 1, load: 0 });
    const done = view.save(point);
    choose('dlg-slots', 'manual-2');
    await settle();
    expect(byId('overwrite-body', HTMLElement).textContent).toContain('2');
    choose('dlg-overwrite', 'no');
    await settle();
    choose('dlg-slots', 'cancel');
    expect(await done).toBeNull();
    expect(writer.saveManual).not.toHaveBeenCalled();
  });

  it('shows why a save failed, refreshes and offers the slots again', async () => {
    const { writer, view, choose } = setup({ save: 1, load: 0 }, () => Promise.reject(new AccountsError('conflict')));
    const done = view.save(point);
    choose('dlg-slots', 'manual-1');
    await settle();
    expect(byId('slots-error', HTMLElement).textContent).toContain('changed on another device');
    expect(writer.refresh).toHaveBeenCalledOnce();
    choose('dlg-slots', 'cancel');
    expect(await done).toBeNull();
  });

  it('logs an unexpected save failure', async () => {
    const { view, choose } = setup({ save: 1, load: 0 }, () => Promise.reject(new TypeError('bug')));
    const done = view.save(point);
    choose('dlg-slots', 'manual-1');
    await settle();
    expect(byId('slots-error', HTMLElement).textContent).toContain('Saving did not work');
    expect(logRecords.map((r) => r.event)).toContain('slots.saveFailed');
    choose('dlg-slots', 'cancel');
    await done;
  });

  it('says when no token is left and loads a chosen save', async () => {
    const { view, choose } = setup({ save: 0, load: 1 });
    view.render('save');
    expect(byId('slots-error', HTMLElement).textContent).toContain('no token');
    expect(byId('slot-manual-1', HTMLButtonElement).disabled).toBe(true);
    const done = view.load();
    choose('dlg-slots', 'manual-2');
    expect(await done).toBe('manual-2');
  });
});
