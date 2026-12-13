/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '../../shared/accounts-contract.ts';
import type { RunTicket } from '../../shared/leaderboard-contract.ts';
import { emptyProgress, type SaveSummary } from '../../shared/progress-contract.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { captureRun, SNAPSHOT_FORMAT } from '../../js/modules/saves/run-snapshot.ts';
import { CloudProgressView, isSaveSlot } from '../../js/modules/ui/cloud-progress-view.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { slotNumber } from '../../js/modules/ui/save-slots-view.ts';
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

const text = (id: string): string => byId(id, HTMLElement).textContent;
const slotButton = (n: number): HTMLButtonElement => byId(`slot-manual-${String(n)}`, HTMLButtonElement);
const dialogOpen = (id: string): boolean => byId(id, HTMLDialogElement).open;

interface Harness {
  readonly backend: FakeBackend;
  readonly view: CloudProgressView;
  readonly merged: string[];
}

const make = (account: Me | null, saves: SaveSummary[] = [], tokens = { save: 2, load: 1 }): Harness => {
  const backend = new FakeBackend().on('GET', '/me/saves', { saves, tokens }).on('POST', '/me/progress', emptyProgress());
  const merged: string[] = [];
  const view = new CloudProgressView({
    transport: backend.api().transport,
    storage: new VersionedStorage(new MemoryStore()),
    modals: new ModalController(),
    account: () => account,
    onMerged: () => merged.push('merged'),
    onSaves: () => merged.push('saves'),
  });
  return { backend, view, merged };
};

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('CloudProgressView', () => {
  it('shows the continue buttons and the Load button for an Ace with saves', async () => {
    const h = make(ACE, [summary('auto-campaign'), summary('auto-endless', { mode: 'endless', level: 12 }), summary('manual-2')]);
    await h.view.accountChanged(ACE);
    expect(h.merged).toContain('merged');
    expect(h.merged).toContain('saves');
    expect(byId('intro-saves', HTMLElement).hidden).toBe(false);
    expect(byId('intro-continue-campaign', HTMLButtonElement).hidden).toBe(false);
    // The Endless autosave is the one Endless run, shown on the Endless button.
    expect(h.view.endlessLevel()).toBe(12);
    expect(byId('intro-load', HTMLButtonElement).hidden).toBe(false);
    expect(h.view.tokensForRun()).toEqual({ save: 2, load: 1 });
    expect(isSaveSlot('manual-3')).toBe(true);
    expect(isSaveSlot('elsewhere')).toBe(false);
  });

  it('hides everything when signed out, and after a failed refresh', async () => {
    const h = make(null);
    await h.view.accountChanged(null);
    expect(byId('intro-saves', HTMLElement).hidden).toBe(true);
    expect(h.view.tokensForRun()).toBeUndefined();

    const broken = make(ACE);
    broken.backend.fail('GET', '/me/saves', 'unavailable', 503);
    await broken.view.accountChanged(ACE);
    expect(byId('intro-saves', HTMLElement).hidden).toBe(true);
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
    expect(resumed?.tokens).toEqual({ save: 2, load: 1 });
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

  it('closes the title dialog with the slot picked from Load', async () => {
    const h = make(ACE, [summary('manual-3')]);
    await h.view.accountChanged(ACE);
    const modals = new ModalController();
    const intro = modals.open(byId('dlg-intro', HTMLDialogElement), { dismissable: false });
    byId('intro-load', HTMLButtonElement).click();
    expect(dialogOpen('dlg-slots')).toBe(true);
    expect(slotButton(1).disabled).toBe(true);
    expect(slotButton(3).disabled).toBe(false);
    byId('dlg-slots', HTMLDialogElement).close('manual-3');
    expect(await intro).toBe('manual-3');
  });
});

describe('SaveSlotsView', () => {
  const point = () => ({ ticket: TICKET, snapshot: captureRun(newWorld()) });

  it('numbers the slots and offers them only to Aces', async () => {
    expect(slotNumber('manual-5')).toBe(5);
    const pilot = make(me());
    await pilot.view.accountChanged(me());
    expect(pilot.view.slots.available).toBe(false);
    expect(pilot.view.slots.anySaved).toBe(false);
  });

  it('saves into an empty slot', async () => {
    const h = make(ACE);
    await h.view.accountChanged(ACE);
    h.backend.on('PUT', '/me/saves/manual-1', { revision: 1 });
    const saving = h.view.slots.save(point());
    expect(text('slots-tokens')).toContain('2');
    byId('dlg-slots', HTMLDialogElement).close('manual-1');
    expect(await saving).toBe('manual-1');
    expect(h.backend.sent('PUT', '/me/saves/manual-1')[0]?.body).toMatchObject({ revision: 0, format: SNAPSHOT_FORMAT });
  });

  it('asks before overwriting a filled slot, and lets the player pick again', async () => {
    const h = make(ACE, [summary('manual-2')]);
    await h.view.accountChanged(ACE);
    h.backend.on('PUT', '/me/saves/manual-2', { revision: 2 });
    const saving = h.view.slots.save(point());
    byId('dlg-slots', HTMLDialogElement).close('manual-2');
    await vi.waitFor(() => {
      expect(dialogOpen('dlg-overwrite')).toBe(true);
    });
    expect(text('overwrite-body')).toContain('2');
    byId('dlg-overwrite', HTMLDialogElement).close('no');
    await vi.waitFor(() => {
      expect(dialogOpen('dlg-slots')).toBe(true);
    });
    byId('dlg-slots', HTMLDialogElement).close('manual-2');
    await vi.waitFor(() => {
      expect(dialogOpen('dlg-overwrite')).toBe(true);
    });
    byId('dlg-overwrite', HTMLDialogElement).close('yes');
    expect(await saving).toBe('manual-2');
    expect(h.backend.sent('PUT', '/me/saves/manual-2')[0]?.body).toMatchObject({ revision: 1 });
  });

  it('shows why a save failed and returns null when the player gives up', async () => {
    const h = make(ACE);
    await h.view.accountChanged(ACE);
    h.backend.fail('PUT', '/me/saves/manual-4', 'noToken', 409);
    const saving = h.view.slots.save(point());
    byId('dlg-slots', HTMLDialogElement).close('manual-4');
    await vi.waitFor(() => {
      expect(dialogOpen('dlg-slots')).toBe(true);
    });
    const noToken = text('slots-error');
    expect(noToken).not.toBe('');

    h.backend.fail('PUT', '/me/saves/manual-4', 'conflict', 409);
    byId('dlg-slots', HTMLDialogElement).close('manual-4');
    await vi.waitFor(() => {
      expect(text('slots-error')).not.toBe(noToken);
    });
    const conflict = text('slots-error');

    h.backend.fail('PUT', '/me/saves/manual-4', 'internal', 500).fail('GET', '/me/saves', 'internal', 500);
    await vi.waitFor(() => {
      expect(dialogOpen('dlg-slots')).toBe(true);
    });
    byId('dlg-slots', HTMLDialogElement).close('manual-4');
    await vi.waitFor(() => {
      expect(text('slots-error')).not.toBe(conflict);
    });
    await vi.waitFor(() => {
      expect(dialogOpen('dlg-slots')).toBe(true);
    });
    expect(logRecords.some((r) => r.event === 'slots.refreshFailed')).toBe(true);
    byId('dlg-slots', HTMLDialogElement).close();
    expect(await saving).toBeNull();
  });

  it('disables every slot when no token is left', async () => {
    const h = make(ACE, [summary('manual-1')], { save: 0, load: 0 });
    await h.view.accountChanged(ACE);
    h.view.slots.render('save');
    expect([1, 2, 3, 4, 5].every((n) => slotButton(n).disabled)).toBe(true);
    expect(text('slots-error')).not.toBe('');
  });
});
