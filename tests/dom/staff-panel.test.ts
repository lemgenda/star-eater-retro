/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StaffUserDetail } from '../../shared/accounts-contract.ts';
import { StaffApi } from '../../js/modules/accounts/staff-api.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { StaffPanel } from '../../js/modules/ui/staff-panel.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { FakeBackend, me } from '../helpers/fake-backend.ts';

const ADMIN = me({ nickname: 'Root', role: 'admin', tier: 'admin', rights: ['moderate', 'manageUsers'] });
const MODERATOR = me({ nickname: 'Mod', role: 'moderator', tier: 'moderator', rights: ['moderate'] });
const USER = '/admin/users/u1';

const detail = (over: Partial<StaffUserDetail> = {}): StaffUserDetail => ({
  id: 'u1',
  nickname: 'Comet',
  role: 'player',
  tier: 'pilot',
  givenRank: null,
  status: 'active',
  createdAt: Date.UTC(2026, 0, 2),
  email: 'comet@example.com',
  tokens: { save: 4, load: 5, nickname: 1, pilot: 0 },
  ban: null,
  bans: [],
  scores: [
    { id: 11, name: 'Comet', score: 1200, level: 4, mode: 'campaign', hidden: 0, createdAt: Date.UTC(2026, 1, 1) },
    { id: 12, name: 'Comet', score: 900, level: 3, mode: 'endless', hidden: 1, createdAt: Date.UTC(2026, 1, 2) },
    { id: 13, name: 'Comet', score: 300, level: 1, mode: 'campaign', hidden: 2, createdAt: Date.UTC(2026, 1, 3) },
  ],
  ...over,
});

const text = (id: string): string => byId(id, HTMLElement).textContent;
const hidden = (id: string): boolean => byId(id, HTMLElement).hidden === true;
const submit = (id: string): void => {
  byId(id, HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
};
const type = (id: string, value: string): void => {
  byId(id, HTMLInputElement).value = value;
};
const click = (id: string): void => {
  byId(id, HTMLButtonElement).click();
};

const draw = vi.fn();

const panel = (backend: FakeBackend): StaffPanel => {
  const api = backend.api();
  return new StaffPanel(new StaffApi(api.transport, api.prover), new ModalController(), { draw });
};

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('StaffMfaView through the staff panel', () => {
  it('enrols an authenticator, shows the recovery codes and unlocks the tools', async () => {
    const backend = new FakeBackend()
      .on('GET', '/me/mfa', { state: 'none', verified: false })
      .on('POST', '/me/mfa/enrol', { secret: 'ABCDEFGHIJKL', uri: 'otpauth://totp/StarEater?secret=ABCDEFGHIJKL' })
      .on('POST', '/me/mfa/confirm', { recoveryCodes: ['one-two-three', 'four-five-six'] });
    const staff = panel(backend);
    await staff.open(ADMIN);
    expect(staff.dialog.open).toBe(true);
    expect(hidden('staff-tab-players')).toBe(true);
    expect(hidden('staff-security')).toBe(false);
    expect(hidden('mfa-enrol-form')).toBe(false);
    expect(hidden('mfa-enrol-submit')).toBe(false);

    type('mfa-password', 'correct horse battery');
    submit('mfa-enrol-form');
    await vi.waitFor(() => {
      expect(hidden('mfa-confirm-form')).toBe(false);
    });
    expect(text('mfa-secret')).toBe('ABCD EFGH IJKL');
    expect(byId('mfa-uri', HTMLAnchorElement).href).toContain('otpauth://');

    type('mfa-confirm-code', '123456');
    submit('mfa-confirm-form');
    await vi.waitFor(() => {
      expect(hidden('staff-tab-players')).toBe(false);
    });
    expect(byId('mfa-recovery-list', HTMLUListElement).querySelectorAll('code')).toHaveLength(2);
    expect(hidden('mfa-recovery')).toBe(false);
    // The codes never come back: their page stays on show until the window closes.
    expect(hidden('staff-security')).toBe(false);
    byId('dlg-staff', HTMLDialogElement).close();
    expect(staff.dialog.open).toBe(false);
  });

  it('asks an enrolled session for a code or a recovery code, and reads a wrong one', async () => {
    const backend = new FakeBackend().on('GET', '/me/mfa', { state: 'enrolled', verified: false }).fail('POST', '/me/mfa/verify', 'unauthorized', 401);
    await panel(backend).open(MODERATOR);
    expect(hidden('mfa-verify-form')).toBe(false);
    type('mfa-verify-code', '12 34 56');
    submit('mfa-verify-form');
    await vi.waitFor(() => {
      expect(text('mfa-error')).not.toBe('');
    });
    expect(backend.sent('POST', '/me/mfa/verify')[0]?.body).toEqual({ code: '123456' });

    backend.on('POST', '/me/mfa/verify', { state: 'enrolled', verified: true });
    type('mfa-verify-code', 'recovery-code-1');
    submit('mfa-verify-form');
    await vi.waitFor(() => {
      expect(hidden('staff-tab-players')).toBe(false);
    });
    expect(backend.sent('POST', '/me/mfa/verify')[1]?.body).toEqual({ recoveryCode: 'recovery-code-1' });
    expect(hidden('staff-security')).toBe(true);
  });

  it('shows an unreachable Worker as an error and keeps the tools shut', async () => {
    const backend = new FakeBackend().fail('GET', '/me/mfa', 'unavailable', 503);
    const staff = panel(backend);
    await staff.open(MODERATOR);
    expect(text('mfa-error')).not.toBe('');
    expect(hidden('staff-tab-players')).toBe(true);
    expect(staff.dialog.open).toBe(true);
  });
});

describe('StaffPanel', () => {
  const unlocked = async (backend: FakeBackend, who = ADMIN): Promise<StaffPanel> => {
    backend.on('GET', '/me/mfa', { state: 'enrolled', verified: true });
    const staff = panel(backend);
    await staff.open(who);
    return staff;
  };

  const pickFirstResult = async (backend: FakeBackend): Promise<void> => {
    backend.on('GET', '/admin/users?q=com', {
      users: [{ id: 'u1', nickname: 'Comet', role: 'player', tier: 'pilot', status: 'active', createdAt: 1 }],
    });
    type('staff-query', 'com');
    submit('staff-search-form');
    await vi.waitFor(() => {
      expect(byId('staff-results', HTMLUListElement).querySelectorAll('button')).toHaveLength(1);
    });
    byId('staff-results', HTMLUListElement).querySelector('button')?.click();
    await vi.waitFor(() => {
      expect(hidden('staff-detail')).toBe(false);
    });
  };

  it('hides admin-only parts from moderators', async () => {
    await unlocked(new FakeBackend(), MODERATOR);
    const adminParts = [...byId('dlg-staff', HTMLDialogElement).querySelectorAll<HTMLElement>('[data-admin]')];
    expect(adminParts.length).toBeGreaterThan(0);
    expect(adminParts.every((node) => node.hidden)).toBe(true);
    expect(hidden('staff-tab-players')).toBe(false);
  });

  it('searches users and reports no results', async () => {
    const backend = new FakeBackend().on('GET', '/admin/users?q=zz', { users: [] });
    await unlocked(backend);
    type('staff-query', 'zz');
    submit('staff-search-form');
    await vi.waitFor(() => {
      expect(text('staff-search-error')).not.toBe('');
    });
  });

  it('shows a user with scores, and hides and shows a score', async () => {
    const backend = new FakeBackend().on('GET', USER, detail()).on('POST', '/admin/scores/11/hide', { next: 'signedIn' });
    await unlocked(backend);
    await pickFirstResult(backend);
    expect(text('staff-detail-title')).toBe('Comet');
    expect(text('staff-detail-meta')).toContain('comet@example.com');
    expect(text('staff-detail-ban')).toBe('');
    expect(hidden('staff-ban')).toBe(false);
    expect(hidden('staff-unban')).toBe(true);
    expect(hidden('staff-reset-mfa')).toBe(true);
    const scores = byId('staff-scores', HTMLUListElement).querySelectorAll('li');
    expect(scores).toHaveLength(3);
    expect(scores[2]?.querySelector('button')).toBeNull();
    scores[0]?.querySelector('button')?.click();
    await vi.waitFor(() => {
      expect(backend.sent('GET', USER)).toHaveLength(2);
    });
    expect(backend.sent('POST', '/admin/scores/11/hide')[0]?.body).toEqual({ hidden: true });
  });

  it('bans for a number of days, then lifts the ban', async () => {
    const until = Date.UTC(2026, 11, 31);
    const backend = new FakeBackend()
      .on('GET', USER, detail())
      .on('POST', `${USER}/ban`, detail({ status: 'banned', ban: { reason: 'spam', createdAt: 1, expiresAt: until } }))
      .on('POST', `${USER}/unban`, detail({ status: 'active' }));
    await unlocked(backend);
    await pickFirstResult(backend);
    click('staff-ban');
    expect(hidden('staff-ban-page')).toBe(false);
    type('staff-ban-reason', 'spam');
    type('staff-ban-days', '7');
    submit('staff-ban-form');
    await vi.waitFor(() => {
      expect(hidden('staff-unban')).toBe(false);
    });
    expect(backend.sent('POST', `${USER}/ban`)[0]?.body).toEqual({ reason: 'spam', days: 7 });
    expect(text('staff-detail-ban')).toContain('spam');
    expect(hidden('staff-ban')).toBe(true);
    // The page of the player is back, and the button that opened the step is gone.
    expect(hidden('staff-ban-page')).toBe(true);
    expect(document.activeElement?.id).toBe('staff-tab-players');
    click('staff-unban');
    await vi.waitFor(() => {
      expect(hidden('staff-unban')).toBe(true);
    });
  });

  it('bans forever when no days are given', async () => {
    const backend = new FakeBackend()
      .on('GET', USER, detail())
      .on('POST', `${USER}/ban`, detail({ status: 'banned', ban: { reason: 'cheating', createdAt: 1, expiresAt: null } }));
    await unlocked(backend);
    await pickFirstResult(backend);
    type('staff-ban-reason', 'cheating');
    type('staff-ban-days', '');
    submit('staff-ban-form');
    await vi.waitFor(() => {
      expect(text('staff-detail-ban')).toContain('cheating');
    });
    expect(backend.sent('POST', `${USER}/ban`)[0]?.body).toEqual({ reason: 'cheating', days: null });
  });

  it('gives a rank as a moderator, then brings the earned one back', async () => {
    const backend = new FakeBackend().on('GET', USER, detail()).on('PUT', `${USER}/rank`, detail({ tier: 'ace', givenRank: 'elite' }));
    await unlocked(backend, MODERATOR);
    await pickFirstResult(backend);
    const rank = byId('staff-rank', HTMLSelectElement);
    expect(hidden('staff-rank-open')).toBe(false);
    expect(rank.value).toBe('');
    rank.value = 'elite';
    submit('staff-rank-form');
    await vi.waitFor(() => {
      expect(byId('staff-detail-error', HTMLElement).dataset['ok']).toBe('true');
    });
    expect(rank.value).toBe('elite');
    expect(text('staff-detail-meta')).toContain('Enlisted Ace');
    backend.on('PUT', `${USER}/rank`, detail());
    rank.value = '';
    submit('staff-rank-form');
    await vi.waitFor(() => {
      expect(text('staff-detail-meta')).toContain('Enlisted Pilot');
    });
    expect(backend.sent('PUT', `${USER}/rank`).map((r) => r.body)).toEqual([{ rank: 'elite' }, { rank: null }]);
  });

  it('gives tokens one at a time, up to the most a player can hold', async () => {
    const gift = `${USER}/gift`;
    const backend = new FakeBackend().on('GET', USER, detail()).on('POST', gift, detail({ tokens: { save: 5, load: 5, nickname: 1, pilot: 0 } }));
    await unlocked(backend);
    await pickFirstResult(backend);
    click('staff-gift-open');
    const page = byId('staff-gift-page', HTMLElement);
    const button = (token: string): HTMLButtonElement => {
      const found = page.querySelector<HTMLButtonElement>(`[data-token="${token}"] button`);
      if (found === null) throw new Error(token);
      return found;
    };
    const counts = (): string[] => [...page.querySelectorAll('.locker-count')].map((node) => node.textContent);
    expect(page.hidden).toBe(false);
    expect(draw).toHaveBeenLastCalledWith(page);
    expect(text('staff-gift-title')).toBe('Comet');
    expect(counts()).toEqual(['4 of 5', '5 of 5', '1 of 1', '0 of 1']);
    expect(['save', 'load', 'nickname', 'pilot'].map((token) => button(token).disabled)).toEqual([false, true, true, false]);

    button('save').focus();
    button('save').click();
    await vi.waitFor(() => {
      expect(text('staff-gift-error')).toBe('Given: Save Token.');
    });
    expect(byId('staff-gift-error', HTMLElement).dataset['ok']).toBe('true');
    expect(backend.sent('POST', gift).map((call) => call.body)).toEqual([{ token: 'save' }]);
    expect(counts()[0]).toBe('5 of 5');
    expect(button('save').disabled).toBe(true);
    expect((document.activeElement as HTMLElement).dataset['back']).toBe('staff-detail');

    // The player found one while the page was open.
    backend.fail('POST', gift, 'conflict', 409).on('GET', USER, detail({ tokens: { save: 5, load: 5, nickname: 1, pilot: 1 } }));
    button('pilot').click();
    await vi.waitFor(() => {
      expect(text('staff-gift-error')).toContain('Nothing was given');
    });
    expect(byId('staff-gift-error', HTMLElement).dataset['ok']).toBeUndefined();
    expect(counts()[3]).toBe('1 of 1');
  });

  it('offers an admin gifts for their own account', async () => {
    const backend = new FakeBackend().on('GET', USER, detail({ nickname: 'Root', role: 'admin', tier: 'admin' }));
    await unlocked(backend, ADMIN);
    await pickFirstResult(backend);
    expect(hidden('staff-gift-open')).toBe(false);
  });

  it('offers no gift to moderators, for other admins, for banned players or with an older server', async () => {
    for (const [who, over] of [
      [MODERATOR, { tokens: null }],
      [ADMIN, { role: 'admin', tier: 'admin' }],
      [ADMIN, { status: 'banned' }],
      [ADMIN, { tokens: null }],
    ] as const) {
      loadIndexHtml();
      const backend = new FakeBackend().on('GET', USER, detail(over));
      await unlocked(backend, who);
      await pickFirstResult(backend);
      expect(hidden('staff-gift-open'), JSON.stringify(over)).toBe(true);
    }
  });

  it('shows the way to the sandbox only with the tools', async () => {
    await unlocked(new FakeBackend(), MODERATOR);
    expect(hidden('staff-sandbox')).toBe(false);
    loadIndexHtml();
    await panel(new FakeBackend().on('GET', '/me/mfa', { state: 'enrolled', verified: false })).open(ADMIN);
    expect(hidden('staff-sandbox')).toBe(true);
  });

  it('changes the role, sends a reset link and resets the second factor', async () => {
    const backend = new FakeBackend()
      .on('GET', USER, detail())
      .on('PATCH', USER, detail({ role: 'moderator', tier: 'moderator' }))
      .on('POST', `${USER}/reset`, { next: 'checkEmail' })
      .on('DELETE', `${USER}/mfa`, detail({ role: 'moderator', tier: 'moderator' }));
    await unlocked(backend);
    await pickFirstResult(backend);
    byId('staff-role', HTMLSelectElement).value = 'moderator';
    submit('staff-role-form');
    await vi.waitFor(() => {
      expect(hidden('staff-reset-mfa')).toBe(false);
    });
    expect(backend.sent('PATCH', USER)[0]?.body).toEqual({ role: 'moderator' });

    click('staff-reset');
    await vi.waitFor(() => {
      expect(byId('staff-detail-error', HTMLElement).dataset['ok']).toBe('true');
    });
    click('staff-reset-mfa');
    await vi.waitFor(() => {
      expect(backend.sent('DELETE', `${USER}/mfa`)).toHaveLength(1);
    });
  });

  it('deletes a user, invites a player and loads the audit log', async () => {
    const backend = new FakeBackend()
      .on('GET', USER, detail())
      .on('DELETE', USER, { next: 'signedOut' })
      .on('POST', '/admin/users', { next: 'checkEmail' })
      .on('GET', '/admin/audit', {
        entries: [
          { action: 'ban', actor: 'Root', target: 'Comet', detail: 'spam', createdAt: Date.UTC(2026, 2, 3) },
          { action: 'purge', actor: null, target: null, detail: null, createdAt: Date.UTC(2026, 2, 4) },
        ],
      });
    await unlocked(backend);
    await pickFirstResult(backend);
    submit('staff-delete-form');
    await vi.waitFor(() => {
      expect(hidden('staff-detail')).toBe(true);
    });
    expect(text('staff-search-error')).not.toBe('');

    type('staff-invite-email', 'friend@example.com');
    submit('staff-invite-form');
    await vi.waitFor(() => {
      expect(byId('staff-invite-error', HTMLElement).dataset['ok']).toBe('true');
    });
    expect(backend.sent('POST', '/admin/users')[0]?.body).toEqual({ email: 'friend@example.com', locale: 'en' });

    click('staff-audit-load');
    await vi.waitFor(() => {
      expect(byId('staff-audit', HTMLUListElement).querySelectorAll('li')).toHaveLength(2);
    });
    expect(text('staff-audit')).toContain('Root ban');
  });

  it('acts on nobody until a user is picked', async () => {
    const backend = new FakeBackend();
    await unlocked(backend);
    click('staff-unban');
    await vi.waitFor(() => {
      expect(text('staff-detail-error')).not.toBe('');
    });
    expect(backend.calls.filter((c) => c.path.includes('unban'))).toHaveLength(0);
  });

  it('reads a conflict, and asks for the second factor again when it lapsed', async () => {
    const backend = new FakeBackend().on('GET', USER, detail()).fail('PATCH', USER, 'conflict', 409).fail('POST', `${USER}/reset`, 'mfaRequired', 403);
    await unlocked(backend);
    await pickFirstResult(backend);
    byId('staff-role', HTMLSelectElement).value = 'admin';
    submit('staff-role-form');
    await vi.waitFor(() => {
      expect(text('staff-role-error')).not.toBe('');
    });
    const conflict = text('staff-role-error');

    backend.on('GET', '/me/mfa', { state: 'enrolled', verified: false });
    click('staff-reset');
    await vi.waitFor(() => {
      expect(hidden('staff-tab-players')).toBe(true);
    });
    await vi.waitFor(() => {
      expect(hidden('mfa-verify-form')).toBe(false);
    });
    expect(text('staff-detail-error')).not.toBe(conflict);
  });
});
