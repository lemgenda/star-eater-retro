/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Me } from '../../shared/accounts-contract.ts';
import type { RunTicket } from '../../shared/leaderboard-contract.ts';
import { emptyProgress, type SaveSummary } from '../../shared/progress-contract.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { captureRun, SNAPSHOT_FORMAT } from '../../js/modules/saves/run-snapshot.ts';
import { CloudProgressView, isSaveSlot } from '../../js/modules/ui/cloud-progress-view.ts';
import { ChoicePopup } from '../../js/modules/ui/choice-popup.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { FakeBackend, me } from '../helpers/fake-backend.ts';
import { newWorld } from '../helpers/world.ts';
import { logRecords } from '../setup.ts';

const ACE = me({
  tier: 'ace',
  rights: ['playCampaign', 'playEndless', 'cloudProgress', 'campaignAutosave', 'endlessAutosave', 'saveTokens', 'profile'],
});
const TICKET: RunTicket = { runId: '00000000-0000-4000-8000-000000000001', seed: 99, mode: 'campaign', issuedAt: 0, expiresAt: 1 };

const summary = (slot: SaveSummary['slot'], over: Partial<SaveSummary> = {}): SaveSummary => ({
  slot,
  mode: 'campaign',
  revision: 1,
  format: SNAPSHOT_FORMAT,
  gameVer: '0.0.0',
  level: 4,
  score: 900,
  savedAt: 1,
  ...over,
});

interface Harness {
  readonly backend: FakeBackend;
  readonly view: CloudProgressView;
  readonly merged: string[];
}

const make = (account: Me | null, saves: SaveSummary[] = [], tokens = { save: 2, load: 1 }): Harness => {
  const backend = new FakeBackend().on('GET', '/me/saves', { saves, tokens }).on('POST', '/me/progress', emptyProgress());
  const merged: string[] = [];
  const modals = new ModalController();
  const view = new CloudProgressView({
    transport: backend.api().transport,
    storage: new VersionedStorage(new MemoryStore()),
    modals,
    popup: new ChoicePopup(modals),
    account: () => account,
    onMerged: () => merged.push('merged'),
  });
  return { backend, view, merged };
};

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('CloudProgressView', () => {
  it('holds the saved games and tokens of an Ace', async () => {
    const h = make(ACE, [summary('auto-campaign'), summary('auto-endless', { mode: 'endless', level: 12 }), summary('manual-2')]);
    await h.view.accountChanged(ACE);
    expect(h.merged).toEqual(['merged']);
    expect(h.view.saves.saves.map((save) => save.slot)).toEqual(['auto-campaign', 'auto-endless', 'manual-2']);
    expect(h.view.tokensForRun()).toEqual({ save: 2, load: 1, pilot: 1 });
    expect([isSaveSlot('manual-3'), isSaveSlot('elsewhere')]).toEqual([true, false]);
  });

  it('holds nothing when signed out, and after a failed refresh', async () => {
    const h = make(null);
    await h.view.accountChanged(null);
    expect(h.view.saves.saves).toEqual([]);
    expect(h.view.tokensForRun()).toBeUndefined();

    const broken = make(ACE, [summary('manual-1')]);
    await broken.view.accountChanged(ACE);
    broken.backend.fail('GET', '/me/saves', 'unavailable', 503);
    await broken.view.accountChanged(ACE);
    expect(broken.view.saves.saves).toEqual([]);
    expect(logRecords.some((r) => r.event === 'cloudProgress.refreshFailed')).toBe(true);
  });

  it('resumes a slot into a new ticket and a parsed snapshot', async () => {
    const h = make(ACE);
    await h.view.accountChanged(ACE);
    const snapshot = captureRun(newWorld());
    h.backend.on('POST', '/me/saves/auto-campaign/resume', { ticket: TICKET, format: SNAPSHOT_FORMAT, data: JSON.stringify(snapshot) });
    const resumed = await h.view.resume('auto-campaign');
    expect(resumed?.ticket).toEqual(TICKET);
    expect(resumed?.snapshot.level).toBe(snapshot.level);
    expect(resumed?.tokens).toEqual({ save: 2, load: 1, pilot: 1 });
  });

  it('refuses an unknown format, a broken snapshot and a failed request', async () => {
    const h = make(ACE);
    h.backend.on('POST', '/me/saves/manual-1/resume', { ticket: TICKET, format: 999, data: '{}' });
    expect(await h.view.resume('manual-1')).toBeNull();
    h.backend.on('POST', '/me/saves/manual-1/resume', { ticket: TICKET, format: SNAPSHOT_FORMAT, data: '{"level":"x"}' });
    expect(await h.view.resume('manual-1')).toBeNull();
    h.backend.fail('POST', '/me/saves/manual-1/resume', 'notFound', 404);
    expect(await h.view.resume('manual-1')).toBeNull();
    expect(logRecords.map((r) => r.event)).toEqual(expect.arrayContaining(['saves.unknownFormat', 'saves.invalidSnapshot', 'saves.resumeFailed']));
  });

  it('writes a save of an Ace with the revision the server knows', async () => {
    const h = make(ACE);
    await h.view.accountChanged(ACE);
    h.backend.on('PUT', '/me/saves/manual-1', { revision: 1 });
    expect(await h.view.slots.save({ ticket: TICKET, snapshot: captureRun(newWorld()) })).toBe('manual-1');
    expect(h.backend.sent('PUT', '/me/saves/manual-1')[0]?.body).toMatchObject({ revision: 0, format: SNAPSHOT_FORMAT });
  });

  it('offers saving only to Aces', async () => {
    const pilot = make(me());
    await pilot.view.accountChanged(me());
    expect(pilot.view.slots.available).toBe(false);
  });
});
