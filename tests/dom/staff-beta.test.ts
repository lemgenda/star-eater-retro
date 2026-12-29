/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BetaDetail } from '../../shared/beta-contract.ts';
import { StaffApi } from '../../js/modules/accounts/staff-api.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { StaffPanel } from '../../js/modules/ui/staff-panel.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { FakeBackend, me } from '../helpers/fake-backend.ts';

const ROW = { id: 'a1', nickname: 'NovaKid', status: 'new', devices: ['iphone', 'windows'], skill: 2, hours: '3-6', confirmedAt: Date.UTC(2026, 11, 28, 12) } as const;
const detail = (over: Partial<BetaDetail> = {}): BetaDetail => ({
  ...ROW,
  devices: [...ROW.devices],
  country: 'HR',
  locale: 'hr',
  browsers: ['safari', 'chrome'],
  controls: ['touch'],
  plays: 'weekly',
  tested: 'no',
  games: '',
  reason: 'I play on the bus.',
  ageGroup: null,
  gender: null,
  hasAccount: false,
  mailed: null,
  ...over,
});
const listing = (applications: readonly unknown[] = [ROW], open = 1): unknown => ({ applications, counts: { new: open, waiting: 0, accepted: 4, rejected: 0 } });

const text = (id: string): string => byId(id, HTMLElement).textContent;
const hidden = (id: string): boolean => byId(id, HTMLElement).hidden === true;
const click = (id: string): void => {
  byId(id, HTMLButtonElement).click();
};
const rows = (): HTMLButtonElement[] => [...byId('staff-beta-rows', HTMLUListElement).querySelectorAll('button')];

async function opened(backend: FakeBackend, application: BetaDetail = detail()): Promise<void> {
  backend.on('GET', '/me/mfa', { state: 'enrolled', verified: true }).on('GET', '/admin/beta?list=new', listing()).on('GET', '/admin/beta/a1', application);
  const api = backend.api();
  await new StaffPanel(new StaffApi(api.transport, api.prover), new ModalController(), { draw: vi.fn() })
    .open(me({ nickname: 'Root', role: 'admin', tier: 'admin', rights: ['moderate', 'manageUsers'] }));
  click('staff-tab-beta');
  await vi.waitFor(() => {
    expect(rows()).toHaveLength(1);
  });
  rows()[0]?.click();
  await vi.waitFor(() => {
    expect(hidden('staff-beta-detail')).toBe(false);
  });
}

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('applications in Staff tools', () => {
  it('lists them with the count of every list, and shows one without age and gender', async () => {
    await opened(new FakeBackend());
    expect(rows()[0]?.textContent).toBe('NovaKidiPhone and Windows, skill 2, 3-6\u00a0h');
    expect([...byId('staff-beta-list', HTMLSelectElement).options].map((o) => o.text)).toEqual(['New (1)', 'Waiting list (0)', 'Accepted (4)', 'Rejected (0)']);
    expect(text('staff-beta-from')).toBe('Applied December 28, 2026. Croatia, emails in Croatian.');
    expect(text('staff-beta-gear')).toBe('iPhone and Windows. Safari and Chrome. Plays with: touch.');
    expect(text('staff-beta-habits')).toBe('Plays a few times a week. Hours a week for testing: 3-6. Skill 2 of 5. Never tested a game.');
    expect(text('staff-beta-reason')).toBe('"I play on the bus."');
    expect(text('staff-beta-state')).toBe('');
    expect(hidden('staff-beta-mail')).toBe(true);
  });

  it('writes the date once in Croatian, whose dates end with a full stop', async () => {
    setLocale('hr');
    await opened(new FakeBackend());
    expect(text('staff-beta-from')).toBe('Prijava: 28. prosinca 2026. Hrvatska, emailovi: hrvatski.');
  });

  it('accepts only after the question, and then shows age group and the email', async () => {
    const backend = new FakeBackend().on('POST', '/admin/beta/a1/decision', detail({ status: 'accepted', ageGroup: '25-34', gender: 'woman', mailed: true }));
    await opened(backend);
    click('staff-beta-accept');
    expect(text('staff-beta-ask')).toBe('Accept NovaKid?');
    expect(text('staff-beta-what')).toContain('link to choose a password');
    expect(backend.sent('POST', '/admin/beta/a1/decision')).toHaveLength(0);
    backend.on('GET', '/admin/beta?list=new', listing([], 0));
    byId('staff-beta-form', HTMLFormElement).requestSubmit();
    await vi.waitFor(() => {
      expect(hidden('staff-beta-detail')).toBe(false);
    });
    expect(backend.sent('POST', '/admin/beta/a1/decision')[0]?.body).toEqual({ decision: 'accept' });
    expect(text('staff-beta-state')).toBe('Age group 25-34, woman. The email with the answer is out.');
    expect([hidden('staff-beta-accept'), hidden('staff-beta-reject'), hidden('staff-beta-wait'), hidden('staff-beta-mail')]).toEqual([true, true, true, false]);
    expect(rows()).toHaveLength(0);
    expect(text('staff-beta-error')).toBe('No applications here.');
  });

  it('promises no password link to a player with an account', async () => {
    await opened(new FakeBackend(), detail({ hasAccount: true }));
    expect(text('staff-beta-state')).toBe('Has an account already.');
    click('staff-beta-accept');
    expect(text('staff-beta-what')).toContain('so does the game');
  });

  it('puts an application on the waiting list at once', async () => {
    const backend = new FakeBackend().on('POST', '/admin/beta/a1/decision', detail({ status: 'waiting' }));
    await opened(backend);
    click('staff-beta-wait');
    await vi.waitFor(() => {
      expect(text('staff-beta-detail-error')).toBe('On the waiting list now.');
    });
    expect([hidden('staff-beta-wait'), hidden('staff-beta-accept')]).toEqual([true, false]);
  });

  it('keeps the question open when somebody else decided first', async () => {
    const backend = new FakeBackend().fail('POST', '/admin/beta/a1/decision', 'conflict', 409);
    await opened(backend);
    click('staff-beta-reject');
    expect(text('staff-beta-ask')).toBe('Reject NovaKid?');
    byId('staff-beta-form', HTMLFormElement).requestSubmit();
    await vi.waitFor(() => {
      expect(text('staff-beta-confirm-error')).not.toBe('');
    });
    expect(hidden('staff-beta-confirm')).toBe(false);
  });

  it('sends an email again that did not go out', async () => {
    const accepted = { status: 'accepted', ageGroup: '55+', gender: null } as const;
    const backend = new FakeBackend().on('POST', '/admin/beta/a1/mail', detail({ ...accepted, mailed: true }));
    await opened(backend, detail({ ...accepted, mailed: false }));
    expect(text('staff-beta-state')).toBe('Age group 55+, gender not given. The email with the answer did not go out.');
    click('staff-beta-mail');
    await vi.waitFor(() => {
      expect(text('staff-beta-state')).toContain('is out');
    });
  });
});

it('offers moderators only the pages they may use', async () => {
  const backend = new FakeBackend().on('GET', '/me/mfa', { state: 'enrolled', verified: true });
  const api = backend.api();
  await new StaffPanel(new StaffApi(api.transport, api.prover), new ModalController(), { draw: vi.fn() })
    .open(me({ nickname: 'Mod', role: 'moderator', tier: 'moderator', rights: ['moderate'] }));
  expect(hidden('staff-tab-players')).toBe(false);
  for (const id of ['staff-tab-beta', 'staff-tab-audit']) expect(hidden(id)).toBe(true);
});
