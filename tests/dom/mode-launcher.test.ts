/**
 * @vitest-environment jsdom
 *
 * From a game mode on the console to a run (spec 20.2; owner, 2026-12-26).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveSummary } from '../../shared/progress-contract.ts';
import { hasEndlessRun, loadEndlessRun, saveEndlessRun } from '../../js/modules/endless/endless-run.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { captureRun } from '../../js/modules/saves/run-snapshot.ts';
import type { SaveState } from '../../js/modules/saves/save-writer.ts';
import { ChoicePopup } from '../../js/modules/ui/choice-popup.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { ModeLauncher } from '../../js/modules/ui/mode-launcher.ts';
import { startOptions } from '../../js/modules/ui/start-options.ts';
import { SurvivalGate } from '../../js/modules/ui/survival-gate.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { config, newWorld } from '../helpers/world.ts';

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const saved = (slot: SaveSummary['slot'], over: Partial<SaveSummary> = {}): SaveSummary => ({
  slot, mode: 'campaign', revision: 1, format: 1, gameVer: '0.0.0', level: 16, score: 900, savedAt: 1, ...over,
});
const NOTHING: SaveState = { saves: [], tokens: { save: 0, load: 0, pilot: 0 } };

interface Setup {
  readonly run?: boolean;
  /** The run on this device is on level 94, past its checkpoint at level 91. */
  readonly pastCheckpoint?: boolean;
  readonly finished?: boolean;
  readonly signedIn?: boolean;
  readonly phone?: boolean;
  readonly ready?: boolean;
  readonly testing?: boolean;
  readonly saves?: SaveState;
}

function setup(o: Setup = {}) {
  const storage = new VersionedStorage(new MemoryStore());
  if (o.run === true) saveEndlessRun(storage, captureRun(newWorld({ mode: 'endless' })));
  if (o.pastCheckpoint === true) {
    const world = newWorld({ mode: 'endless', startLevel: 94 });
    world.run.checkpoint = { level: 91, score: 5000 };
    saveEndlessRun(storage, captureRun(world));
  }
  const intro = byId('dlg-intro', HTMLDialogElement);
  intro.showModal();
  const account = { signedIn: o.signedIn ?? true };
  const modals = new ModalController();
  const register = vi.fn();
  const gate = new SurvivalGate({ modals, isGuest: () => !account.signedIn, register, signIn: vi.fn() });
  const popup = new ChoicePopup(modals);
  const launcher = new ModeLauncher({
    storage, modals, popup, intro, gate,
    config: config(),
    saves: () => o.saves ?? NOTHING,
    campaignFinished: () => o.finished ?? true,
    phone: () => o.phone ?? false,
    ready: () => o.ready ?? true,
    testing: () => o.testing ?? false,
  });
  launcher.wire();
  return { launcher, storage, intro, gate, popup, account, register };
}

const press = async (id: 'intro-start' | 'intro-endless'): Promise<void> => {
  byId(id, HTMLButtonElement).click();
  await settle();
};
const answers = (): HTMLInputElement[] => [...document.querySelectorAll<HTMLInputElement>('#choice-list input')];
const pick = (value: string): void => {
  const input = answers().find((node) => node.value === value);
  if (input === undefined) throw new Error(`No answer "${value}"`);
  input.checked = true;
  input.dispatchEvent(new Event('change'));
};
const answer = async (popup: ChoicePopup, value = 'ok'): Promise<void> => {
  popup.dialog.close(value);
  await settle();
};
const optOut = (): HTMLDialogElement => byId('dlg-opt-out', HTMLDialogElement);

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('LemNet on the console', () => {
  const button = (): HTMLButtonElement => byId('console-lemnet', HTMLButtonElement);

  it('starts nothing while it is still coming', async () => {
    const { intro } = setup();
    button().click();
    await settle();
    expect(intro.open).toBe(true);
    expect(button().textContent).toBe('LemNet, coming later');
  });

  it('starts at once for an admin and closes again without one', async () => {
    const { launcher, intro } = setup();
    launcher.openLemnet(true);
    expect(button().hasAttribute('aria-disabled')).toBe(false);
    expect(button().textContent).toBe('LemNet');
    button().click();
    await settle();
    expect(intro.returnValue).toBe('lemnet');
    launcher.openLemnet(false);
    expect(button().getAttribute('aria-disabled')).toBe('true');
    expect(button().textContent).toBe('LemNet, coming later');
  });
});

describe('starting a game mode', () => {
  it('starts at once on a desktop when there is nothing to decide', async () => {
    const { intro } = setup();
    await press('intro-start');
    expect([intro.open, intro.returnValue]).toEqual([false, 'campaign']);
  });

  it('always asks on a phone, with the name of the mode and assist mode', async () => {
    const { intro, popup } = setup({ phone: true });
    await press('intro-start');
    expect(popup.dialog.open).toBe(true);
    expect(byId('choice-title', HTMLElement).textContent).toBe('Campaign');
    expect(byId('choice-assist', HTMLElement).hidden).toBe(false);
    byId('choice-assist-on', HTMLInputElement).click();
    expect(byId('intro-assist', HTMLInputElement).checked).toBe(true);
    await answer(popup);
    expect(intro.returnValue).toBe('campaign');
  });

  it('chooses going on beforehand, and does nothing when the player goes back', async () => {
    const { intro, popup } = setup({ saves: { saves: [saved('auto-campaign')], tokens: { save: 0, load: 0, pilot: 0 } } });
    await press('intro-start');
    expect(answers().map((node) => [node.value, node.checked])).toEqual([['auto-campaign', true], ['fresh', false]]);
    expect(byId('choice-assist', HTMLElement).hidden).toBe(true);
    await answer(popup, '');
    expect(intro.open).toBe(true);
    await press('intro-start');
    await answer(popup);
    expect(intro.returnValue).toBe('auto-campaign');
  });

  it('does not start while the name of the pilot cannot be used', async () => {
    const { intro, popup } = setup({ ready: false });
    await press('intro-start');
    expect([intro.open, popup.dialog.open]).toEqual([true, false]);
  });
});

describe('loading a saved game', () => {
  const tokens = { save: 1, load: 2, pilot: 0 };

  it('loads the only saved game of the mode without a second question', async () => {
    const { intro, popup } = setup({ saves: { saves: [saved('manual-2'), saved('manual-3', { mode: 'endless' })], tokens } });
    await press('intro-start');
    expect(byId('choice-list', HTMLElement).textContent).toContain('uses 1 of 2 Load Tokens');
    pick('load');
    await answer(popup);
    expect(intro.returnValue).toBe('manual-2');
  });

  it('lists several saved games, the newest first and chosen, and goes back to the first question', async () => {
    const { intro, popup } = setup({ saves: { saves: [saved('manual-1', { savedAt: 5 }), saved('manual-4', { savedAt: 9, level: 31 })], tokens } });
    await press('intro-start');
    pick('load');
    await answer(popup);
    expect(answers().map((node) => [node.value, node.checked])).toEqual([['manual-4', true], ['manual-1', false]]);
    expect(byId('choice-list', HTMLElement).textContent).toContain('Campaign, level 31');
    await answer(popup, '');
    expect(answers().find((node) => node.checked)?.value).toBe('load');
    await answer(popup);
    pick('manual-1');
    await answer(popup);
    expect(intro.returnValue).toBe('manual-1');
  });

  it('switches loading off without a token and says why', () => {
    const [load] = startOptions('campaign', { storedLevel: null, checkpoint: null, saves: [saved('manual-1')], tokens: { save: 1, load: 0, pilot: 0 } });
    expect([load?.value, load?.off]).toEqual(['load', true]);
    expect(load?.note).toContain('no Load Token');
  });
});

describe('Survival', () => {
  it('goes on with the run on this device, or restarts it after naming the losses', async () => {
    const { storage, intro, popup } = setup({ run: true, finished: false });
    await press('intro-endless');
    expect(optOut().open).toBe(false);
    expect(byId('choice-warning', HTMLElement).textContent).toBe('');
    pick('fresh');
    for (const word of ['level', 'score', 'perks', 'Upgrades', 'weapon mastery', 'badges', 'achievements', 'statistics', 'scores']) {
      expect(byId('choice-warning', HTMLElement).textContent).toContain(word);
    }
    await answer(popup, '');
    expect(hasEndlessRun(storage)).toBe(true);
    await press('intro-endless');
    await answer(popup);
    expect([intro.returnValue, hasEndlessRun(storage)]).toEqual(['endless', true]);
    intro.showModal();
    await press('intro-endless');
    pick('fresh');
    await answer(popup);
    expect([intro.returnValue, hasEndlessRun(storage)]).toEqual(['endless', false]);
  });

  it('goes back to the latest checkpoint after naming what is lost', async () => {
    const { storage, intro, popup } = setup({ pastCheckpoint: true });
    await press('intro-endless');
    expect(answers().map((node) => [node.value, node.checked])).toEqual([['resume', true], ['checkpoint', false], ['fresh', false]]);
    expect(byId('choice-list', HTMLElement).textContent).toContain('Back to the last checkpoint: level 91');
    pick('checkpoint');
    for (const part of ['level 94', '5000', 'Upgrades']) expect(byId('choice-warning', HTMLElement).textContent).toContain(part);
    await answer(popup, '');
    expect(loadEndlessRun(storage)?.level).toBe(94);
    await press('intro-endless');
    pick('checkpoint');
    await answer(popup);
    expect(intro.returnValue).toBe('endless');
    expect(loadEndlessRun(storage)).toMatchObject({ level: 91, score: 5000 });
  });

  it('offers no checkpoint at the checkpoint itself or at the start of Survival', async () => {
    const { storage, popup } = setup({ run: true });
    await press('intro-endless');
    expect(answers().map((node) => node.value)).toEqual(['resume', 'fresh']);
    const world = newWorld({ mode: 'endless', startLevel: 91 });
    world.run.checkpoint = { level: 91, score: 5000 };
    saveEndlessRun(storage, captureRun(world));
    await answer(popup, '');
    await press('intro-endless');
    expect(answers().map((node) => node.value)).toEqual(['resume', 'fresh']);
  });

  it('offers the run of the account beside another one on this device', () => {
    const inAccount = saved('auto-endless', { mode: 'endless', level: 90 });
    const values = (storedLevel: number | null): string[] =>
      startOptions('endless', { storedLevel, checkpoint: null, saves: [inAccount], tokens: { save: 0, load: 0, pilot: 0 } }).map((choice) => choice.value);
    expect(values(81)).toEqual(['resume', 'auto-endless', 'fresh']);
    expect(values(90)).toEqual(['resume', 'fresh']);
    expect(values(null)).toEqual(['auto-endless', 'fresh']);
  });

  it('says that the bonus perk is missing before the campaign is finished, once', async () => {
    const { intro } = setup({ finished: false });
    await press('intro-endless');
    expect(optOut().textContent).toContain('without the bonus perk');
    optOut().close('cancel');
    await settle();
    expect(intro.open).toBe(true);
    await press('intro-endless');
    optOut().close('confirm');
    await settle();
    expect(intro.returnValue).toBe('endless');
    intro.showModal();
    await press('intro-endless');
    expect(optOut().open).toBe(false);
  });

  it('asks a guest for an account and keeps a stored run', async () => {
    const { storage, intro, gate, account, popup, register } = setup({ run: true, signedIn: false });
    await press('intro-endless');
    expect([gate.dialog.open, popup.dialog.open]).toEqual([true, false]);
    gate.dialog.close('register');
    await settle();
    expect(register).toHaveBeenCalledOnce();
    expect([intro.open, hasEndlessRun(storage)]).toEqual([true, true]);
    account.signedIn = true;
    await press('intro-endless');
    expect(popup.dialog.open).toBe(true);
  });

  it('starts a test of difficulty settings at once and keeps the stored run', async () => {
    const { storage, intro } = setup({ run: true, testing: true });
    await press('intro-endless');
    expect(intro.returnValue).toBe('endless');
    expect(hasEndlessRun(storage)).toBe(true);
  });
});
