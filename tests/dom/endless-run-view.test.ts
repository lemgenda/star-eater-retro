/**
 * @vitest-environment jsdom
 *
 * The one Endless run on the title screen (spec 20.2): the New Endless run
 * button shows only with a run, the dialog says what is reset and what is
 * kept, Cancel is first (the default focus) and changes nothing, Escape
 * changes nothing, and only "Start new run" resets the run.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { byId } from '../../js/modules/ui/dom.ts';
import { EndlessRunView } from '../../js/modules/ui/endless-run-view.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

afterEach(() => {
  vi.restoreAllMocks();
});

interface Harness {
  readonly view: EndlessRunView;
  readonly reset: Mock<() => Promise<void>>;
  readonly startNew: Mock<() => void>;
  level: number | null;
}

function make(level: number | null, reset: () => Promise<void> = () => Promise.resolve()): Harness {
  const state = { level };
  const calls = { reset: vi.fn(reset), startNew: vi.fn<() => void>() };
  const view = new EndlessRunView({
    modals: new ModalController(),
    unlocked: () => true,
    runLevel: () => state.level,
    reset: async () => {
      await calls.reset();
      state.level = null;
    },
    startNew: () => {
      calls.startNew();
    },
  });
  return {
    view,
    ...calls,
    get level() {
      return state.level;
    },
    set level(value: number | null) {
      state.level = value;
    },
  };
}

const button = (id: string): HTMLButtonElement => byId(id, HTMLButtonElement);
const dialog = (): HTMLDialogElement => byId('dlg-new-endless', HTMLDialogElement);

describe('Endless run on the title screen', () => {
  it('starts Endless with no run, and continues the run when there is one', () => {
    const h = make(null);
    h.view.render();
    expect(button('intro-endless').hidden).toBe(false);
    expect(button('intro-endless').textContent).toBe('Start Endless');
    expect(button('intro-new-endless').hidden).toBe(true);
    h.level = 91;
    h.view.render();
    expect(button('intro-endless').textContent).toContain('91');
    expect(button('intro-endless').dataset['i18n']).toBeUndefined();
    expect(button('intro-new-endless').hidden).toBe(false);
    expect(h.view.hasRun()).toBe(true);
  });

  it('names what is reset and what is kept, with Cancel first', () => {
    const text = dialog().textContent;
    for (const word of ['upgrades', 'capacities', 'unlocks', 'perks', 'mastery', 'badges', 'achievements', 'statistics', 'scores']) {
      expect(text).toContain(word);
    }
    const buttons = [...dialog().querySelectorAll('button')];
    expect(buttons.map((b) => b.value)).toEqual(['cancel', 'confirm']);
  });

  it('changes nothing on Cancel or Escape', async () => {
    const h = make(91);
    h.view.render();
    const cancelled = h.view.confirmNewRun();
    dialog().close('cancel');
    expect(await cancelled).toBe(false);
    const escaped = h.view.confirmNewRun();
    dialog().dispatchEvent(new Event('cancel'));
    dialog().close();
    expect(await escaped).toBe(false);
    expect(h.reset).not.toHaveBeenCalled();
    expect(h.level).toBe(91);
  });

  it('resets the run on confirmation and starts a new one', async () => {
    const h = make(91);
    h.view.render();
    button('intro-new-endless').click();
    await vi.waitFor(() => {
      expect(dialog().open).toBe(true);
    });
    dialog().close('confirm');
    await vi.waitFor(() => {
      expect(h.startNew).toHaveBeenCalledOnce();
    });
    expect(h.reset).toHaveBeenCalledOnce();
    expect(button('intro-new-endless').hidden).toBe(true);
  });

  it('keeps the run and says so when the account save cannot be removed', async () => {
    const h = make(91, () => Promise.reject(new Error('offline')));
    const pending = h.view.confirmNewRun();
    dialog().close('confirm');
    expect(await pending).toBe(false);
    expect(h.level).toBe(91);
    expect(byId('intro-saves-error', HTMLElement).textContent).toContain('online');
  });
});
