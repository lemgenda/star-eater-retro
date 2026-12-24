/**
 * @vitest-environment jsdom
 *
 * The start screen's Endless buttons and the new-run dialog (spec 20.2).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { hasEndlessRun, saveEndlessRun } from '../../js/modules/endless/endless-run.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { captureRun } from '../../js/modules/saves/run-snapshot.ts';
import { byId, labelOf } from '../../js/modules/ui/dom.ts';
import { EndlessRunView } from '../../js/modules/ui/endless-run-view.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { newWorld } from '../helpers/world.ts';

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

function setup(withRun: boolean): { storage: VersionedStorage; view: EndlessRunView; intro: HTMLDialogElement } {
  const storage = new VersionedStorage(new MemoryStore());
  if (withRun) saveEndlessRun(storage, captureRun(newWorld({ mode: 'endless' })));
  const intro = byId('dlg-intro', HTMLDialogElement);
  intro.showModal();
  const view = new EndlessRunView({ storage, modals: new ModalController(), intro });
  view.sync(true);
  return { storage, view, intro };
}

const start = (): HTMLButtonElement => byId('intro-endless', HTMLButtonElement);
const fresh = (): HTMLButtonElement => byId('intro-new-endless', HTMLButtonElement);
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('Endless run buttons', () => {
  it('offers Start Endless and no new-run action while no run exists', () => {
    setup(false);
    expect(start().hidden).toBe(false);
    expect(start().textContent).toBe('Start Endless');
    expect(fresh().hidden).toBe(true);
  });

  it('offers Resume and New Endless run once a run exists', () => {
    setup(true);
    expect(start().textContent).toBe('Resume Endless run');
    expect(labelOf(start()).dataset['i18n']).toBe('intro.endlessResume');
    expect(fresh().hidden).toBe(false);
  });

  it('hides every Endless button while Endless is locked', () => {
    const { view } = setup(true);
    view.sync(false);
    expect(start().hidden).toBe(true);
    expect(fresh().hidden).toBe(true);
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
