/**
 * @vitest-environment jsdom
 *
 * The windows of the green holoscreen: pages, lists cut into pages, and
 * their place on the screen.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cockpitScene } from '../../js/modules/ui/cockpit/cockpit-layout.ts';
import { watchDeviceControls } from '../../js/modules/ui/device-controls.ts';
import { applyStaticText, byId } from '../../js/modules/ui/dom.ts';
import { HoloPager, wirePagers } from '../../js/modules/ui/holo/holo-pager.ts';
import { pageStarts } from '../../js/modules/ui/holo/page-starts.ts';
import { HoloPages } from '../../js/modules/ui/holo/holo-pages.ts';
import { HoloPlacer, holoBox } from '../../js/modules/ui/holo/holo-place.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { PauseWindow, runFacts, type PauseWindowOptions } from '../../js/modules/ui/pause-window.ts';
import { ItemPictures } from '../../js/modules/ui/item-pictures.ts';
import { RulesModal } from '../../js/modules/ui/rules-modal.ts';
import { detach } from '../../js/modules/core/detach.ts';
import { installCanvas, installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { config, newWorld } from '../helpers/world.ts';

const button = (id: string): HTMLButtonElement => byId(id, HTMLButtonElement);
const shown = (dialog: HTMLElement): string[] => [...dialog.querySelectorAll<HTMLElement>('.holo-page:not([hidden])')].map((page) => page.id);
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('HoloPages', () => {
  const setup = () => {
    const dialog = byId('dlg-profile', HTMLDialogElement);
    const selected: string[] = [];
    const pages = new HoloPages(dialog, (tab) => selected.push(tab.id));
    dialog.showModal();
    return { dialog, pages, selected };
  };

  it('brings a tab that is half out of sight into view', () => {
    setup();
    const seen = vi.spyOn(button('profile-tab-account'), 'scrollIntoView');
    button('profile-tab-account').click();
    expect(seen).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
  });

  it('shows one page at a time and walks through the tabs with the arrow keys', () => {
    const { dialog, selected } = setup();
    expect(shown(dialog)).toEqual(['profile-page']);
    const press = (key: string): void => {
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    };
    button('profile-tab-pilot').focus();
    press('ArrowDown');
    expect(shown(dialog)).toEqual(['profile-stats']);
    press('ArrowUp');
    press('ArrowUp');
    press('Tab');
    expect(shown(dialog)).toEqual(['profile-account']);
    expect(selected).toEqual(['profile-tab-stats', 'profile-tab-pilot', 'profile-tab-account']);
    const inOrder = [...dialog.querySelectorAll<HTMLButtonElement>('[role="tab"]')].filter((tab) => tab.tabIndex === 0);
    expect(inOrder.map((tab) => tab.id)).toEqual(['profile-tab-account']);
  });

  it('leads into a step with its own title and back to the button that opened it', () => {
    const { dialog, pages } = setup();
    button('profile-tab-account').click();
    const opener = dialog.querySelector<HTMLButtonElement>('[data-step="password-page"]');
    opener?.click();
    expect(shown(dialog)).toEqual(['password-page']);
    expect(byId('profile-title', HTMLElement).textContent).toBe('Change password');
    expect(document.activeElement?.id).toBe('password-current');
    expect(button('profile-tab-account').getAttribute('aria-selected')).toBe('true');
    setLocale('hr');
    applyStaticText();
    expect(byId('profile-title', HTMLElement).textContent).toBe('Promjena lozinke');
    dialog.querySelector<HTMLButtonElement>('#password-page [data-back]')?.click();
    expect(shown(dialog)).toEqual(['profile-account']);
    expect(document.activeElement).toBe(opener);
    // An opener that has gone gives the focus to the tab.
    opener?.click();
    opener?.remove();
    pages.leave('password-page', 'profile-account');
    expect(document.activeElement?.id).toBe('profile-tab-account');
  });

  it('starts at the first page again after it was closed, and hides what is not offered', () => {
    const { dialog, pages } = setup();
    button('profile-tab-badges').click();
    dialog.close();
    expect(shown(dialog)).toEqual(['profile-page']);
    pages.offer((tab) => tab.id !== 'profile-tab-pilot');
    expect(shown(dialog)).toEqual(['profile-stats']);
    dialog.close();
    expect(shown(dialog)).toEqual(['profile-stats']);
  });

  it('refuses a title without a text', () => {
    byId('profile-stats', HTMLElement).dataset['title'] = 'no.such.key';
    setup();
    expect(() => {
      new HoloPages(byId('dlg-profile', HTMLDialogElement)).show('profile-stats');
    }).toThrow('no.such.key');
  });
});

describe('a long list', () => {
  /** Every entry has its own height; a page holds `room`. */
  const cut = (heights: readonly number[], room: number): number[] =>
    pageStarts(heights.length, (start, end) => heights.slice(start, end).reduce((sum, height) => sum + height, 0) <= room);

  it('is cut where the room ends, whatever the height of an entry', () => {
    expect(cut([], 10)).toEqual([0]);
    expect(cut([4, 4], 10)).toEqual([0]);
    expect(cut([4, 4, 4, 4, 4], 10)).toEqual([0, 2, 4]);
    expect(cut([9, 1, 1, 9, 1], 10)).toEqual([0, 2, 4]);
    // One entry always shows, also when it is too high.
    expect(cut([20, 20, 1], 10)).toEqual([0, 1, 2]);
  });

  it('turns with the arrows, counts the entries and starts over with another list', async () => {
    let resized = (): void => undefined;
    vi.stubGlobal('ResizeObserver', class {
      constructor(run: () => void) {
        resized = run;
      }
      observe(): void {
        resized();
      }
    });
    vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => setTimeout(run, 0));
    const foot = document.querySelector<HTMLElement>('#dlg-scores .holo-pager');
    const list = byId(foot?.dataset['list'] ?? '', HTMLElement);
    const body = list.closest('.holo-body');
    if (foot === null || body === null) throw new Error('The high scores have no arrows');
    const fill = (count: number): void => {
      list.innerHTML = `<table><tbody>${'<tr><td>x</td></tr>'.repeat(count)}</tbody></table>`;
    };
    const visible = (): number[] => [...list.querySelectorAll('tbody tr')].flatMap((row, i) => (row.hasAttribute('hidden') ? [] : [i]));
    // Three rows fit.
    Object.defineProperty(body, 'clientHeight', { configurable: true, value: 30 });
    Object.defineProperty(body, 'scrollHeight', { configurable: true, get: () => visible().length * 10 });
    fill(7);
    const pager = new HoloPager(foot);
    const turn = (way: string): void => {
      foot.querySelector<HTMLButtonElement>(`[data-turn="${way}"]`)?.click();
    };
    const count = (): string | undefined => foot.querySelector('.holo-count')?.textContent;
    expect([visible(), count()]).toEqual([[0, 1, 2], '1 to 3 of 7']);
    turn('next');
    turn('next');
    expect([visible(), count()]).toEqual([[6], '7 to 7 of 7']);
    turn('next');
    turn('previous');
    turn('previous');
    expect(visible()).toEqual([3, 4, 5]);
    list.dataset['shows'] = 'another';
    await settle();
    await settle();
    expect(visible()).toEqual([0, 1, 2]);
    fill(2);
    pager.fit();
    expect(foot.hasAttribute('data-single')).toBe(true);
    turn('next');
    Object.defineProperty(body, 'clientHeight', { configurable: true, value: 0 });
    resized();
    await settle();
    expect(visible()).toEqual([0]);
    expect(wirePagers()).toHaveLength(document.querySelectorAll('.holo-pager').length);
  });
});

describe('the place of a window', () => {
  it('is the holoscreen at the start, higher on a low screen, and the middle of the picture in a run', () => {
    const desk = { width: 1366, height: 768, textScale: 1 };
    const scene = cockpitScene(desk, 'futuristic');
    const box = holoBox(desk, 'futuristic', false);
    if (scene === null || box === null) throw new Error('No cockpit at 1366 x 768');
    expect([box.left, box.top, box.width]).toEqual([scene.startWindow.left, scene.startWindow.top, scene.startWindow.width]);
    expect(box.height).toBeGreaterThanOrEqual(scene.startWindow.height);
    const run = holoBox(desk, 'futuristic', true);
    expect(((run?.top ?? 0) + (run?.height ?? 0) / 2) * (run?.zoom ?? 0)).toBeCloseTo(384, 3);
    const phone = holoBox({ width: 844, height: 390, textScale: 1 }, 'modern', false);
    expect((phone?.height ?? 0) * (phone?.zoom ?? 0)).toBeLessThanOrEqual(390);
    expect(holoBox({ width: 390, height: 844, textScale: 1 }, 'modern', false)).toBeNull();
  });

  it('follows the size of the page and whether the cockpit is open', async () => {
    const wide = vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1366);
    vi.stubGlobal('innerHeight', 768);
    const cockpit = byId('dlg-intro', HTMLDialogElement);
    cockpit.showModal();
    new HoloPlacer(cockpit);
    const settings = byId('dlg-settings', HTMLDialogElement);
    const question = byId('dlg-opt-out', HTMLDialogElement);
    expect([settings.dataset['view'], settings.hasAttribute('data-run')]).toEqual(['screen', false]);
    expect(settings.style.height).not.toBe('');
    expect([question.style.height, question.style.maxHeight]).toEqual(['', settings.style.height]);
    cockpit.close();
    await settle();
    expect(settings.hasAttribute('data-run')).toBe(true);
    wide.mockReturnValue(390);
    vi.stubGlobal('innerHeight', 844);
    window.dispatchEvent(new Event('resize'));
    expect([settings.dataset['view'], settings.getAttribute('style')]).toEqual(['sheet', null]);
  });

  it('is back in the holoscreen when the keyboard of an iPhone has gone, which tells only the visible part', () => {
    const visible = new EventTarget();
    vi.stubGlobal('visualViewport', visible);
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(874);
    vi.stubGlobal('innerHeight', 150);
    const cockpit = byId('dlg-intro', HTMLDialogElement);
    cockpit.showModal();
    new HoloPlacer(cockpit);
    const account = byId('dlg-account', HTMLDialogElement);
    expect(account.dataset['view']).toBe('sheet');
    vi.stubGlobal('innerHeight', 338);
    visible.dispatchEvent(new Event('resize'));
    expect(account.dataset['view']).toBe('screen');
  });

  it('belongs to one window: the one below is covered until the other closes', async () => {
    const modals = new ModalController();
    const below = byId('dlg-pause', HTMLDialogElement);
    const above = byId('dlg-settings', HTMLDialogElement);
    const covered = (): boolean[] => [below, above].map((dialog) => dialog.hasAttribute('data-covered'));
    detach(modals.open(below, { dismissable: true }), 'test.modalRejected');
    const done = modals.open(above, { dismissable: true });
    expect(covered()).toEqual([true, false]);
    above.close();
    await done;
    expect(covered()).toEqual([false, false]);
  });
});

describe('the controls of the device', () => {
  const device = (fine: boolean, coarse: boolean) => {
    const page = Object.assign(new EventTarget(), { matchMedia: (query: string) => ({ matches: query === '(pointer: fine)' ? fine : coarse }) });
    return { page, found: watchDeviceControls(page as unknown as Window) };
  };

  it('are keys on a computer, touch on a phone and both on a laptop with a touch screen', () => {
    const read = (fine: boolean, coarse: boolean): boolean[] => {
      const { keys, touch } = device(fine, coarse).found;
      return [keys, touch];
    };
    expect(read(true, false)).toEqual([true, false]);
    expect(read(false, true)).toEqual([false, true]);
    expect(read(true, true)).toEqual([true, true]);
    expect(read(false, false)).toEqual([true, false]);
  });

  it('gain keys with the first key of a real keyboard', () => {
    const { page, found } = device(false, true);
    page.dispatchEvent(new KeyboardEvent('keydown', { code: '' }));
    expect(found.keys).toBe(false);
    page.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    expect(found.keys).toBe(true);
  });
});

describe('How to play', () => {
  it('draws every item in the style on show', () => {
    const drawn = installCanvas();
    const sprites = { style: 'retro' as 'retro' | 'modern', get: vi.fn(() => document.createElement('canvas')) };
    const rules = new RulesModal(new ItemPictures(config(), sprites));
    const items = [...rules.dialog.querySelectorAll<HTMLCanvasElement>('canvas[data-item]')];
    expect(items.length).toBe(10);
    rules.render();
    expect(drawn.calls.filter((call) => call === 'drawImage')).toHaveLength(items.length);
    expect(items[0]?.width).toBe(48);
    sprites.style = 'modern';
    rules.render();
    expect(items[0]?.width).toBe(96);
    const [first] = items;
    if (first !== undefined) first.dataset['item'] = 'nothing';
    expect(() => {
      rules.render();
    }).toThrow('nothing');
  });
});

describe('PauseWindow', () => {
  const setup = (over: Partial<PauseWindowOptions> = {}) => {
    const world = newWorld();
    const session = { state: 'playing' as 'playing' | 'title', world, savePoint: {}, practice: false, pause: vi.fn(), resume: vi.fn(), quitToTitle: vi.fn() };
    const options = {
      modals: new ModalController(), session, audio: { setPaused: vi.fn() }, slots: () => null, muted: () => true, mute: vi.fn(), view: { get: () => ({ backgroundDim: 0.4, touchOpacity: 0.7 }), change: vi.fn() }, opening: vi.fn(), openSettings: vi.fn(), say: vi.fn(),
      backToTitle: vi.fn(() => Promise.resolve()), ...over,
    };
    const view = new PauseWindow(options as unknown as PauseWindowOptions);
    return { options, session, view, dialog: byId('dlg-pause', HTMLDialogElement) };
  };

  it('shows the run, mutes, and goes on', async () => {
    const { options, session, view, dialog } = setup();
    view.open();
    expect(byId('pause-facts', HTMLElement).textContent).toContain('Lives3');
    const muted = byId('pause-muted', HTMLInputElement);
    expect(muted.checked).toBe(true);
    muted.checked = false;
    muted.dispatchEvent(new Event('change'));
    expect(options.mute).toHaveBeenCalledWith(false);
    button('pause-settings').click();
    expect(options.openSettings).toHaveBeenCalledOnce();
    dialog.close('');
    await settle();
    expect(session.resume).toHaveBeenCalledOnce();
    expect(options.audio.setPaused).toHaveBeenLastCalledWith(false);
  });

  it('says why a practice run has no Save button', () => {
    const { session, view } = setup();
    session.practice = true;
    view.open();
    expect(byId('pause-saved', HTMLElement).textContent).toBe('Practice run: it cannot be saved and sets no high score.');
  });

  it('shows only the slider in hand, so its effect on the run is seen', () => {
    vi.useFakeTimers();
    try {
      const { options, view, dialog } = setup();
      view.open();
      const dim = byId('pause-dim', HTMLInputElement);
      const touch = byId('pause-touch-opacity', HTMLInputElement);
      const rows = [dim, touch].map((input) => input.closest('.holo-row'));
      const moving = (): boolean[] => [dialog, ...rows].map((node) => node?.hasAttribute('data-moving') ?? false);
      expect([dim.value, dim.min, dim.max, touch.value, touch.min, touch.max]).toEqual(['40', '0', '80', '70', '40', '100']);
      // By hand: until the finger leaves.
      dim.dispatchEvent(new Event('pointerdown'));
      expect(moving()[0]).toBe(false);
      dim.value = '60';
      dim.dispatchEvent(new Event('input'));
      expect(options.view.change).toHaveBeenLastCalledWith({ backgroundDim: 0.6 });
      vi.advanceTimersByTime(5000);
      expect(moving()).toEqual([true, true, false]);
      dim.dispatchEvent(new Event('pointerup'));
      expect(moving()[0]).toBe(false);
      // By key: a moment after the last step.
      touch.value = '65';
      touch.dispatchEvent(new Event('input'));
      expect(options.view.change).toHaveBeenLastCalledWith({ touchOpacity: 0.65 });
      expect(moving()).toEqual([true, false, true]);
      vi.advanceTimersByTime(1000);
      expect(moving()[0]).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows what the settings window over it changed', () => {
    let now = { backgroundDim: 0.4, touchOpacity: 0.7, muted: true };
    const { view, dialog } = setup({ muted: () => now.muted, view: { get: () => now, change: vi.fn() } });
    view.open();
    now = { backgroundDim: 0.1, touchOpacity: 1, muted: false };
    dialog.dispatchEvent(new Event('focusin'));
    expect([byId('pause-muted', HTMLInputElement).checked, byId('pause-dim', HTMLInputElement).value, byId('pause-touch-opacity', HTMLInputElement).value]).toEqual([false, '10', '100']);
  });

  it('counts the hull in Survival', () => {
    expect(runFacts(newWorld({ mode: 'endless' })).map(([name]) => name)).toEqual(['Level', 'Time', 'Score', 'Hull']);
  });

  it('leaves a run through the window or without it, and does nothing outside a run', async () => {
    const { options, session, view, dialog } = setup();
    view.open();
    expect(view.leave()).toBe(true);
    await settle();
    expect(dialog.open).toBe(false);
    expect(view.leave()).toBe(true);
    expect(session.quitToTitle).toHaveBeenCalledTimes(2);
    expect(options.backToTitle).toHaveBeenCalledTimes(2);
    session.state = 'title';
    view.open();
    expect(dialog.open).toBe(false);
    expect(view.leave()).toBe(false);
  });

  it('saves the run and says where', async () => {
    const slots = { renderSaveButton: vi.fn(), save: vi.fn(() => Promise.resolve('manual-2' as const)) };
    const { options, view } = setup({ slots: () => slots });
    view.open();
    button('pause-save').click();
    await settle();
    expect(options.say).toHaveBeenCalledWith(byId('pause-saved', HTMLElement).textContent);
    expect(byId('pause-saved', HTMLElement).textContent).toContain('2');
    expect(slots.renderSaveButton).toHaveBeenCalledTimes(2);
  });
});
