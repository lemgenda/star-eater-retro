/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '../../shared/accounts-contract.ts';
import { reportSchema } from '../../shared/tester-contract.ts';
import { TesterDesk } from '../../js/modules/app/tester-desk.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { stringsEn } from '../../js/modules/ui/strings-en.ts';
import type { World } from '../../js/modules/world/types.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { FakeBackend, me } from '../helpers/fake-backend.ts';
import { newWorld } from '../helpers/world.ts';

const TESTER = me({ role: 'tester' });

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

function setup(over: { account?: Me | null; world?: World | null; santa?: boolean; offline?: boolean } = {}) {
  const backend = new FakeBackend().on('POST', '/me/reports', { ok: true }, 201);
  const desk = new TesterDesk({
    transport: over.offline === true ? null : backend.api().transport,
    account: () => (over.account === undefined ? TESTER : over.account),
    modals: new ModalController(),
    intro: byId('dlg-intro', HTMLDialogElement),
    session: { world: over.world ?? null, practice: true },
    style: () => 'modern',
    santa: () => over.santa === true,
  });
  return { backend, desk };
}

const reportHidden = (): boolean => byId('pause-report', HTMLButtonElement).hasAttribute('hidden');

async function placeSent(over: Parameters<typeof setup>[0]) {
  const { backend, desk } = setup(over);
  desk.paused();
  byId('pause-report', HTMLButtonElement).click();
  byId('report-text', HTMLTextAreaElement).value = 'The boss flew out of the screen';
  byId('report-form', HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
  await vi.waitFor(() => {
    expect(backend.sent('POST', '/me/reports')).toHaveLength(1);
  });
  // What the server checks.
  return reportSchema.parse(backend.sent('POST', '/me/reports')[0]?.body).place;
}

describe('the desk of the beta testers', () => {
  it('offers reports to testers only, and only where there is a server', () => {
    setup().desk.paused();
    expect(reportHidden()).toBe(false);
    for (const other of [{ account: me() }, { account: null }, { offline: true }]) {
      setup(other).desk.paused();
      expect(reportHidden()).toBe(true);
    }
  });

  it('says where the run is, in whole numbers', async () => {
    const world = newWorld({ mode: 'endless', startLevel: 90 });
    world.run.score = 1200.4;
    world.run.playTime = 65.9;
    expect(await placeSent({ world })).toMatchObject({ mode: 'endless', level: 90, score: 1200, playTimeS: 65, practice: true, style: 'modern' });
  });

  it('names Santa Adventure and the level of a test ship', async () => {
    const world = newWorld({ mode: 'endless', startLevel: 90 });
    world.run.testShip = 7;
    expect(await placeSent({ world, santa: true })).toMatchObject({ mode: 'santa', testShip: 7 });
  });

  it('asks for the pictures of the survey reached, once the start screen has asked for it', async () => {
    const { backend, desk } = setup({ world: newWorld() });
    backend.on('GET', '/me/surveys', { due: null, stage: 'first-flight' });
    byId('dlg-intro', HTMLDialogElement).showModal();
    expect(await desk.offerSurvey()).toBe(false);
    byId('pause-report', HTMLButtonElement).click();
    expect(byId('dlg-report', HTMLDialogElement).textContent).toContain(stringsEn['survey.first-flight.picture']);
  });
});
