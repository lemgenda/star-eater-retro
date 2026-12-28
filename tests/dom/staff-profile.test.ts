/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Role } from '../../shared/roles.ts';
import { StaffApi } from '../../js/modules/accounts/staff-api.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { StaffPanel } from '../../js/modules/ui/staff-panel.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { FakeBackend, me } from '../helpers/fake-backend.ts';

const USER = {
  id: 'u1', nickname: 'Comet', role: 'player', tier: 'pilot', givenRank: null, status: 'active', createdAt: 0, email: null,
  tokens: null, ban: null, bans: [], scores: [],
};
const PRIVATE = { nickname: 'Comet', public: false, tier: null, avatarSeed: null, country: null, joinedAt: null, stats: null };
const STATS = { kills: 12, activeS: 7200, bosses: 1, streak: { current: 2, best: 5 }, badges: [] };
const WHOLE = {
  ...PRIVATE,
  tier: 'pilot',
  avatarSeed: 7,
  country: 'HR',
  joinedAt: Date.UTC(2026, 0, 2, 12),
  stats: STATS,
  locale: 'hr',
  visualStyle: 'modern',
  mine: { stats: { 'kills.total': 12, 'time.active': 7200 }, streak: STATS.streak, longestSessionS: 60, achievements: [] },
  pictures: { modern: 'p1' },
};

const text = (id: string): string => byId(id, HTMLElement).textContent;
const click = (id: string): void => {
  byId(id, HTMLButtonElement).click();
};

async function opened(role: Role, backend: FakeBackend, user: Partial<Record<keyof typeof USER, unknown>> = {}): Promise<void> {
  backend.on('GET', '/me/mfa', { state: 'enrolled', verified: true }).on('GET', '/admin/users?q=', { users: [{ ...USER, ...user }] }).on('GET', '/admin/users/u1', { ...USER, ...user });
  const api = backend.api();
  await new StaffPanel(new StaffApi(api.transport, api.prover), new ModalController(), { draw: vi.fn() }).open(me({ nickname: 'Root', role }));
  byId('staff-search-form', HTMLFormElement).requestSubmit();
  await vi.waitFor(() => {
    byId('staff-results', HTMLUListElement).querySelector('button')?.click();
    expect(byId('staff-detail', HTMLElement).hidden).toBe(false);
  });
}

async function shown(button: string): Promise<void> {
  click(button);
  await vi.waitFor(() => {
    expect(byId('staff-profile-page', HTMLElement).hidden).toBe(false);
  });
}

const revoke = vi.fn();

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
  revoke.mockClear();
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:picture'), revokeObjectURL: revoke }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a profile in Staff tools', () => {
  it('shows a moderator only what other players see', async () => {
    const backend = new FakeBackend().on('GET', '/profiles/Comet', PRIVATE);
    await opened('moderator', backend);
    expect(byId('staff-profile-full', HTMLButtonElement).hidden).toBe(true);
    await shown('staff-profile-open');
    expect(text('staff-profile-name')).toBe('Comet');
    expect(text('staff-profile-note')).toBe('This profile is private: other players see only the nickname.');
    expect(byId('staff-profile-facts', HTMLElement).children).toHaveLength(0);
    expect(backend.sent('GET', '/admin/users/u1/profile')).toHaveLength(0);
  });

  it('shows the numbers of a public profile', async () => {
    await opened('moderator', new FakeBackend().on('GET', '/profiles/Comet', { ...PRIVATE, public: true, country: 'HR', stats: STATS }));
    await shown('staff-profile-open');
    expect(text('staff-profile-note')).toBe('This is what other players see.');
    expect(text('staff-profile-facts')).toContain('CountryCroatia');
    expect(text('staff-profile-facts')).toContain('Enemies destroyed12');
  });

  it('shows an admin everything with the portraits, and leaves nothing of it on the next one', async () => {
    const backend = new FakeBackend().on('GET', '/admin/users/u1/profile', WHOLE).on('GET', '/admin/users/u1/pictures/p1', {}).on('GET', '/profiles/Comet', PRIVATE);
    await opened('admin', backend);
    await shown('staff-profile-full');
    expect(text('staff-profile-note')).toContain('The player keeps it private.');
    const facts = text('staff-profile-facts');
    for (const fact of ['CountryCroatia', 'JoinedJan 2, 2026', 'Daily streak2 days (best 5)', 'LanguageCroatian', 'StyleModern 2D', 'Enemies destroyed12']) expect(facts).toContain(fact);
    expect(byId('staff-profile-portrait', HTMLElement).querySelector('img')?.alt).toBe('Portrait, Modern 2D');
    click('staff-profile-open');
    await vi.waitFor(() => {
      expect(text('staff-profile-note')).toContain('This profile is private');
    });
    expect(byId('staff-profile-portrait', HTMLElement).children).toHaveLength(0);
    expect(revoke).toHaveBeenCalledWith('blob:picture');
  });

  it('offers neither for a deleted account', async () => {
    await opened('admin', new FakeBackend(), { status: 'deleted' });
    expect([byId('staff-profile-open', HTMLButtonElement).hidden, byId('staff-profile-full', HTMLButtonElement).hidden]).toEqual([true, true]);
  });
});
