/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { BoardEntry, BoardId, RunTicket, SubmitResult } from '../../shared/leaderboard-contract.ts';
import { LeaderboardError, type LeaderboardPort } from '../../js/modules/leaderboard/leaderboard-port.ts';
import { LeaderboardService } from '../../js/modules/leaderboard/leaderboard-service.ts';
import { defaultSettings, type Settings } from '../../js/modules/persistence/settings.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { HighScoreModal } from '../../js/modules/ui/high-score-modal.ts';
import { getLocale, pickLocale, setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { SettingsModal } from '../../js/modules/ui/settings-modal.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { detach } from '../../js/modules/core/detach.ts';

const DEVICE = { keys: true, touch: true };

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('ModalController', () => {
  it('resolves with the return value and restores focus', async () => {
    const modals = new ModalController();
    const opener = byId('btn-pause', HTMLButtonElement);
    opener.focus();
    const dialog = byId('dlg-pause', HTMLDialogElement);
    const result = modals.open(dialog, { dismissable: true });
    expect(modals.anyOpen).toBe(true);
    modals.close(dialog, 'quit');
    expect(await result).toBe('quit');
    expect(modals.anyOpen).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it('blocks Escape on dialogs that need an explicit choice', () => {
    const modals = new ModalController();
    const dialog = byId('dlg-over', HTMLDialogElement);
    detach(modals.open(dialog, { dismissable: false }), 'test.modalRejected');
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    modals.close(dialog);
  });
});

describe('SettingsModal', () => {
  it('renders, commits form changes and remaps keys', () => {
    let settings: Settings = defaultSettings();
    const modal = new SettingsModal({
      get: () => settings,
      change: (next) => {
        settings = next;
      },
      admin: () => false,
      device: DEVICE,
    });
    modal.render();
    const rows = byId('keys-body', HTMLElement).querySelectorAll('tr');
    expect(rows.length).toBe(10);
    const muted = byId('set-muted', HTMLInputElement);
    muted.checked = true;
    byId('settings-form', HTMLElement).dispatchEvent(new Event('change'));
    expect(settings.muted).toBe(true);
    const music = byId('set-music', HTMLInputElement);
    music.value = '40';
    byId('settings-form', HTMLElement).dispatchEvent(new Event('input'));
    expect(settings.musicVolume).toBeCloseTo(0.4);
    expect([settings.touchSize, settings.touchOpacity, settings.leftHanded, settings.vibration]).toEqual([1, 1, false, true]);
    byId('set-touch-size', HTMLInputElement).value = '120';
    byId('set-left-handed', HTMLInputElement).checked = true;
    byId('settings-form', HTMLElement).dispatchEvent(new Event('change'));
    expect([settings.touchSize, settings.leftHanded]).toEqual([1.2, true]);
    expect(settings.backgroundDim).toBe(0);
    byId('set-background-dim', HTMLInputElement).value = '50';
    byId('settings-form', HTMLElement).dispatchEvent(new Event('input'));
    expect(settings.backgroundDim).toBe(0.5);

    const rebind = rows[0]?.querySelector('button');
    rebind?.click();
    expect(rebind?.textContent).toBe('Press a key');
    modal.dialog.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyI', bubbles: true }));
    expect(settings.bindings.up[0]).toBe('KeyI');

    // Set 2 is its own slot; a key taken from another action leaves that slot empty.
    const downSet2 = rows[1]?.querySelectorAll('button')[1];
    downSet2?.click();
    modal.dialog.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp', bubbles: true }));
    expect(settings.bindings.down).toEqual(['KeyS', 'ArrowUp']);
    expect(settings.bindings.up).toEqual(['KeyI', '']);

    byId('keys-reset', HTMLButtonElement).click();
    expect(settings.bindings.up).toEqual(defaultSettings().bindings.up);
  });

  it('shows the warp key only to admins', () => {
    let admin = false;
    const modal = new SettingsModal({ get: () => defaultSettings(), change: () => undefined, admin: () => admin, device: DEVICE });
    modal.render();
    expect(byId('keys-body', HTMLElement).textContent).not.toContain('Warp');
    admin = true;
    modal.render();
    expect(byId('keys-body', HTMLElement).querySelectorAll('tr').length).toBe(11);
  });

  it('has only the pages this device can use', () => {
    const tabs = (): unknown[] => ['settings-tab-keys', 'settings-tab-touch'].map((id) => byId(id, HTMLButtonElement).hidden);
    const device = { keys: true, touch: false };
    const modal = new SettingsModal({ get: defaultSettings, change: () => undefined, admin: () => false, device });
    modal.render();
    expect(tabs()).toEqual([false, true]);
    byId('settings-tab-keys', HTMLButtonElement).click();
    Object.assign(device, { keys: false, touch: true });
    modal.render();
    expect(tabs()).toEqual([true, false]);
    // The page that went away is not left on show.
    expect(byId('settings-tab-sound', HTMLButtonElement).getAttribute('aria-selected')).toBe('true');
    expect(byId('set-single', HTMLInputElement).closest('.holo-row')?.hasAttribute('hidden')).toBe(true);
  });

  it('gives mute a single key', () => {
    const settings: Settings = defaultSettings();
    const modal = new SettingsModal({ get: () => settings, change: () => undefined, admin: () => false, device: DEVICE });
    modal.render();
    const muteRow = [...byId('keys-body', HTMLElement).querySelectorAll('tr')].at(-1);
    expect(muteRow?.querySelectorAll('button').length).toBe(1);
  });

  it('keeps the browser language when another setting changes', () => {
    let settings: Settings = defaultSettings();
    setLocale('hr');
    const modal = new SettingsModal({
      get: () => settings,
      change: (next) => {
        settings = next;
        setLocale(pickLocale({ device: next.locale, account: null, timeZone: 'UTC', languages: ['hr-HR'] }));
      },
      admin: () => false,
      device: DEVICE,
    });
    modal.render();
    expect(byId('set-locale', HTMLSelectElement).value).toBe('hr');
    byId('set-motion', HTMLInputElement).checked = true;
    byId('settings-form', HTMLElement).dispatchEvent(new Event('change'));
    expect(settings.reducedMotion).toBe(true);
    expect(settings.locale).toBeNull();
    expect(getLocale()).toBe('hr');
    byId('set-locale', HTMLSelectElement).value = 'en';
    byId('settings-form', HTMLElement).dispatchEvent(new Event('change'));
    expect(settings.locale).toBe('en');
    expect(getLocale()).toBe('en');
  });

  it('relabels the key table when the language changes', () => {
    let settings: Settings = defaultSettings();
    const modal = new SettingsModal({
      get: () => settings,
      change: (next) => {
        settings = next;
        setLocale(next.locale === 'hr' ? 'hr' : 'en');
      },
      admin: () => false,
      device: DEVICE,
    });
    modal.render();
    const before = byId('keys-body', HTMLElement).textContent;
    byId('set-locale', HTMLSelectElement).value = 'hr';
    byId('settings-form', HTMLElement).dispatchEvent(new Event('change'));
    expect(settings.locale).toBe('hr');
    expect(byId('keys-body', HTMLElement).textContent).not.toBe(before);
  });
});

class FakePort implements LeaderboardPort {
  online = true;
  fail = false;
  readonly asked: BoardId[] = [];
  createRun(): Promise<RunTicket> {
    return Promise.reject(new LeaderboardError('offline', 'not used'));
  }
  submit(): Promise<SubmitResult> {
    return Promise.reject(new LeaderboardError('offline', 'not used'));
  }
  board(board: BoardId): Promise<readonly BoardEntry[]> {
    this.asked.push(board);
    if (this.fail) return Promise.reject(new LeaderboardError('offline', 'down'));
    return Promise.resolve([
      { rank: 1, name: 'Nova', score: 900, level: 20, mode: 'campaign', bosses: 1, continues: 0, assist: board.startsWith('assist'), createdAt: 0 },
    ]);
  }
}

describe('HighScoreModal', () => {
  const setup = (invited = false): { modal: HighScoreModal; port: FakePort } => {
    const port = new FakePort();
    const service = new LeaderboardService(port, new VersionedStorage(new MemoryStore()));
    const modal = new HighScoreModal(service, () => [
      { name: 'Me', score: 50, level: 3, mode: 'campaign', assist: true, continues: 2, date: 0 },
    ], { invited, board: () => Promise.resolve([{ rank: 1, name: 'Vesna', presents: 31, level: 9 }]) });
    return { modal, port };
  };

  it('has a board of the Santa Adventure for those who are invited', async () => {
    const { modal } = setup();
    const tab = byId('tab-santa', HTMLButtonElement);
    await modal.show();
    expect(tab.hidden).toBe(true);
    const invited = setup(true).modal;
    await invited.show();
    expect(tab.hidden).toBe(false);
    await invited.select(tab);
    const table = byId('scores-tables', HTMLElement);
    expect(table.querySelector('caption')?.textContent).toBe('Most Presents');
    expect(table.querySelector('tbody')?.textContent).toBe('1Vesna319');
  });

  it('shows the shared board as a captioned table', async () => {
    const { modal } = setup();
    await modal.show();
    const table = byId('scores-tables', HTMLElement).querySelector('table');
    expect(table?.querySelector('caption')?.textContent).toBe('Campaign');
    expect(table?.querySelectorAll('th[scope="col"]').length).toBe(4);
    expect(table?.textContent).toContain('Nova');
  });

  it('loads both weekly boards and marks assist rows', async () => {
    const { modal, port } = setup();
    await modal.select(byId('tab-weekly', HTMLButtonElement));
    expect(port.asked).toEqual(['weekly-campaign', 'weekly-endless', 'weekly-newcomer']);
    await modal.select(byId('tab-device', HTMLButtonElement));
    expect([...document.querySelectorAll('#scores-tables .assist-mark')].map((mark) => mark.textContent)).toEqual(['assist', 'continues: 2']);
    expect(byId('tab-device', HTMLButtonElement).getAttribute('aria-selected')).toBe('true');
    expect(byId('scores-panel', HTMLElement).getAttribute('aria-labelledby')).toBe('tab-device');
  });

  it('lets the keyboard scroll a board that is longer than the window', () => {
    const body = byId('scores-tables', HTMLElement).closest<HTMLElement>('.holo-body');
    expect(body?.tabIndex).toBe(0);
    expect([body?.getAttribute('role'), body?.getAttribute('aria-labelledby')]).toEqual(['group', 'scores-title']);
  });

  it('says whose runs the board for new pilots lists', async () => {
    const { modal, port } = setup();
    await modal.select(byId('tab-newcomer', HTMLButtonElement));
    expect(port.asked).toEqual(['newcomer-endless']);
    expect(byId('scores-status', HTMLElement).textContent).toContain('have not finished the campaign');
  });

  it('moves between tabs with the arrow keys', async () => {
    const { modal } = setup();
    await modal.show();
    const first = byId('tab-campaign', HTMLButtonElement);
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await Promise.resolve();
    expect(document.activeElement).toBe(byId('tab-device', HTMLButtonElement));
  });

  it('reports an offline leaderboard', async () => {
    const { modal, port } = setup();
    port.fail = true;
    await modal.show();
    expect(byId('scores-status', HTMLElement).textContent).not.toBe('');
    expect(byId('scores-tables', HTMLElement).children).toHaveLength(0);
  });
});

describe('SettingsModal key buttons (WCAG 2.5.3 Label in Name)', () => {
  it('start their accessible name with their visible text, also while listening', () => {
    const settings: Settings = defaultSettings();
    const modal = new SettingsModal({ get: () => settings, change: () => undefined, admin: () => false, device: DEVICE });
    modal.render();
    const buttons = [...byId('keys-body', HTMLElement).querySelectorAll<HTMLButtonElement>('button.key-slot')];
    expect(buttons.length).toBeGreaterThan(4);
    for (const button of buttons) {
      expect(button.getAttribute('aria-label')?.startsWith(button.textContent)).toBe(true);
    }
    const first = buttons[0];
    first?.click();
    expect(first?.textContent).toBe('Press a key');
    expect(first?.getAttribute('aria-label')?.startsWith('Press a key')).toBe(true);
  });
});
