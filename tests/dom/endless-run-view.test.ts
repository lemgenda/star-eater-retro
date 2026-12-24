/**
 * @vitest-environment jsdom
 *
 * The start screen's Endless buttons and the new-run dialog (spec 20.2).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hasEndlessRun, saveEndlessRun } from '../../js/modules/endless/endless-run.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { captureRun } from '../../js/modules/saves/run-snapshot.ts';
import { byId, labelOf } from '../../js/modules/ui/dom.ts';
import { EndlessRunView } from '../../js/modules/ui/endless-run-view.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { SurvivalGate } from '../../js/modules/ui/survival-gate.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { newWorld } from '../helpers/world.ts';

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

function setup(withRun: boolean, campaignFinished = true, signedIn = true) {
  const storage = new VersionedStorage(new MemoryStore());
  if (withRun) saveEndlessRun(storage, captureRun(newWorld({ mode: 'endless' })));
  const intro = byId('dlg-intro', HTMLDialogElement);
  intro.showModal();
  const account = { signedIn };
  const modals = new ModalController();
  const register = vi.fn();
  const signIn = vi.fn();
  const gate = new SurvivalGate({ modals, isGuest: () => !account.signedIn, register, signIn });
  const view = new EndlessRunView({ storage, modals, intro, gate });
  view.sync(campaignFinished);
  return { storage, view, intro, gate, account, register, signIn };
}

const start = (): HTMLButtonElement => byId('intro-endless', HTMLButtonElement);
const fresh = (): HTMLButtonElement => byId('intro-new-endless', HTMLButtonElement);
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('Endless run buttons', () => {
  it('offers Start Endless and no new-run action while no run exists', () => {
    setup(false);
    expect(start().hidden).toBe(false);
    expect(start().textContent).toBe('Start Survival');
    expect(fresh().hidden).toBe(true);
  });

  it('offers Resume and New Endless run once a run exists', () => {
    setup(true);
    expect(start().textContent).toBe('Resume Survival run');
    expect(labelOf(start()).dataset['i18n']).toBe('intro.endlessResume');
    expect(fresh().hidden).toBe(false);
  });

  it('resumes a run without asking again when the campaign is not finished', () => {
    const { view } = setup(true, false);
    expect(start().textContent).toBe('Resume Survival run');
    start().click();
    expect(view.optOut.open).toBe(false);
  });
});

describe('skipping the campaign', () => {
  it('starts at once when the campaign is finished', () => {
    const { view } = setup(false);
    start().click();
    expect(view.optOut.open).toBe(false);
  });

  it('says that the bonus perk is missing, and starts only on confirmation', async () => {
    const { view, intro } = setup(false, false);
    expect(start().hidden).toBe(false);
    for (const value of ['cancel', '']) {
      start().click();
      expect(view.optOut.open).toBe(true);
      expect(view.optOut.textContent).toContain('without the bonus perk');
      view.optOut.close(value);
      await settle();
      expect(intro.open).toBe(true);
    }
    start().click();
    view.optOut.close('confirm');
    await settle();
    expect(intro.open).toBe(false);
    expect(intro.returnValue).toBe('endless');
  });
});

describe('Survival for a guest', () => {
  it('lets the guest skip the campaign, then asks for an account and does not start', async () => {
    const { view, intro, gate, register } = setup(false, false, false);
    start().click();
    expect(view.optOut.open).toBe(true);
    view.optOut.close('confirm');
    await settle();
    expect(gate.dialog.open).toBe(true);
    expect(intro.open).toBe(true);
    gate.dialog.close('register');
    await settle();
    expect(register).toHaveBeenCalledOnce();
    expect(intro.open).toBe(true);
  });

  it('starts without a second question once the guest has signed in', async () => {
    const { view, gate, account, signIn } = setup(false, false, false);
    start().click();
    view.optOut.close('confirm');
    await settle();
    gate.dialog.close('signin');
    await settle();
    expect(signIn).toHaveBeenCalledOnce();
    account.signedIn = true;
    const click = new MouseEvent('click', { cancelable: true });
    start().dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
    expect(view.optOut.open).toBe(false);
    expect(gate.dialog.open).toBe(false);
  });

  it('neither resumes nor drops a stored run without an account', () => {
    const { storage, view, intro, gate, account } = setup(true, true, false);
    for (const button of [start(), fresh()]) {
      button.click();
      expect(gate.dialog.open).toBe(true);
      expect(view.dialog.open).toBe(false);
      gate.dialog.close('cancel');
    }
    expect(hasEndlessRun(storage)).toBe(true);
    expect(intro.open).toBe(true);
    start().click();
    account.signedIn = true;
    gate.sync();
    expect(gate.dialog.open).toBe(false);
  });
});

describe('new-run dialog', () => {
  it('names what is reset and what is kept, with Cancel first and focused', () => {
    const { view } = setup(true);
    const text = view.dialog.textContent;
    for (const word of ['ship upgrades', 'capacities', 'weapon unlocks', 'perks', 'weapon mastery', 'badges', 'achievements', 'statistics', 'scores']) {
      expect(text).toContain(word);
    }
    const buttons = [...view.dialog.querySelectorAll<HTMLButtonElement>('.modal-actions button')];
    expect(buttons.map((b) => b.value)).toEqual(['cancel', 'confirm']);
    expect(buttons[0]?.hasAttribute('autofocus')).toBe(true);
  });

  it('changes nothing on Cancel or Escape', async () => {
    const { storage, view, intro } = setup(true);
    for (const value of ['cancel', '']) {
      fresh().click();
      expect(view.dialog.open).toBe(true);
      view.dialog.close(value);
      await settle();
      expect(hasEndlessRun(storage)).toBe(true);
      expect(intro.open).toBe(true);
    }
  });

  it('drops the run and starts Endless on confirmation', async () => {
    const { storage, view, intro } = setup(true);
    fresh().click();
    view.dialog.close('confirm');
    await settle();
    expect(hasEndlessRun(storage)).toBe(false);
    expect(intro.open).toBe(false);
    expect(intro.returnValue).toBe('endless');
    expect(fresh().hidden).toBe(true);
  });
});
