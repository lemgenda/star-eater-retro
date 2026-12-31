/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me, Profile } from '../../shared/accounts-contract.ts';
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { AccountsError } from '../../js/modules/accounts/api-transport.ts';
import { AccountBar } from '../../js/modules/ui/account-bar.ts';
import { AuthDialogs, authErrorText } from '../../js/modules/ui/auth-dialogs.ts';
import { renderAvatar } from '../../js/modules/ui/avatar-view.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { ProfileDialog } from '../../js/modules/ui/profile-dialog.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { FakeBackend, me, profile } from '../helpers/fake-backend.ts';
import { logRecords } from '../setup.ts';

const retro = (): VisualStyleId => 'retro';
const look = { style: retro, pictures: { draw: () => undefined } };
const SECRET = 'a'.repeat(43);
const text = (id: string): string => byId(id, HTMLElement).textContent;
const isOpen = (id: string): boolean => byId(id, HTMLDialogElement).open;
/** One page of the sign-in window is on show. */
const shows = (page: string): boolean => isOpen('dlg-account') && !byId(page, HTMLElement).hidden;
const submit = (id: string): void => {
  byId(id, HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
};
const type = (id: string, value: string): void => {
  byId(id, HTMLInputElement).value = value;
};
const click = (id: string): void => {
  byId(id, HTMLButtonElement).click();
};

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('authErrorText', () => {
  it('reads ban notices, known codes and anything else', () => {
    expect(authErrorText(new AccountsError('banned', null, 'cheating'))).toContain('cheating');
    expect(authErrorText(new AccountsError('banned', 3600, 'spam'))).toContain('spam');
    expect(authErrorText(new AccountsError('offline'))).not.toBe(authErrorText(new AccountsError('internal')));
    expect(authErrorText(new Error('boom'))).toBe(authErrorText(new AccountsError('internal')));
  });
});

describe('renderAvatar', () => {
  it('draws a decorative pixel grid', () => {
    const host = document.createElement('div');
    renderAvatar(host, 42);
    const svg = host.querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.querySelectorAll('rect').length).toBeGreaterThan(1);
  });
});

describe('AuthDialogs', () => {
  const make = (backend: FakeBackend): { dialogs: AuthDialogs; accounts: (Me | null)[] } => {
    const accounts: (Me | null)[] = [];
    const dialogs = new AuthDialogs({
      api: backend.api(),
      modals: new ModalController(),
      locale: () => 'en',
      onAccount: (m) => accounts.push(m),
    });
    return { dialogs, accounts };
  };

  it('signs in and switches between the sign-in, sign-up and forgot forms', async () => {
    const backend = new FakeBackend().on('POST', '/auth/login', me());
    const { dialogs, accounts } = make(backend);
    dialogs.openSignIn();
    expect(shows('login-page')).toBe(true);
    click('account-tab-signup');
    expect(shows('signup-page')).toBe(true);
    click('account-tab-login');
    click('login-forgot');
    expect(shows('forgot-page')).toBe(true);
    byId('dlg-account', HTMLDialogElement).close();
    dialogs.openSignIn();
    type('login-email', 'comet@example.com');
    type('login-password', 'correct horse battery');
    submit('login-form');
    await vi.waitFor(() => {
      expect(accounts).toEqual([me()]);
    });
    expect(shows('login-page')).toBe(false);
    expect(byId('login-password', HTMLInputElement).value).toBe('');
  });

  it('shows the Worker error in the form and re-enables its buttons', async () => {
    const backend = new FakeBackend().fail('POST', '/auth/login', 'unauthorized', 401);
    const { dialogs } = make(backend);
    dialogs.openSignIn();
    type('login-email', 'comet@example.com');
    type('login-password', 'wrong password here');
    submit('login-form');
    await vi.waitFor(() => {
      expect(text('login-error')).toBe(authErrorText(new AccountsError('unauthorized')));
    });
    expect([...byId('login-form', HTMLFormElement).querySelectorAll('button')].every((b) => !b.disabled)).toBe(true);
  });

  it('registers, asks for a reset link and sends a sign-in link', async () => {
    const backend = new FakeBackend()
      .on('POST', '/auth/register', { next: 'checkEmail' })
      .on('POST', '/auth/forgot', { next: 'checkEmail' })
      .on('POST', '/auth/login-link', { next: 'checkEmail' });
    const { dialogs } = make(backend);
    dialogs.openSignUp();
    type('signup-email', 'new@example.com');
    submit('signup-form');
    await vi.waitFor(() => {
      expect(isOpen('dlg-auth-message')).toBe(true);
    });
    expect(backend.sent('POST', '/auth/register')[0]?.body).toMatchObject({ email: 'new@example.com', consent: true });
    byId('dlg-auth-message', HTMLDialogElement).close();

    dialogs.openSignIn();
    click('login-forgot');
    type('forgot-email', 'new@example.com');
    submit('forgot-form');
    await vi.waitFor(() => {
      expect(isOpen('dlg-auth-message')).toBe(true);
    });
    expect(backend.sent('POST', '/auth/forgot')).toHaveLength(1);
    byId('dlg-auth-message', HTMLDialogElement).close();

    dialogs.openSignIn();
    type('login-email', 'new@example.com');
    click('login-link');
    await vi.waitFor(() => {
      expect(shows('login-page')).toBe(false);
    });
    expect(backend.sent('POST', '/auth/login-link')).toHaveLength(1);
  });

  it('opens the setup form from a setup link and finishes the setup', async () => {
    const backend = new FakeBackend()
      .on('POST', '/auth/link', { next: 'setup', needsConsent: true })
      .on('POST', '/auth/setup', { next: 'signedIn' });
    const { dialogs } = make(backend);
    await dialogs.handleLink({ purpose: 'setup', token: SECRET });
    expect(shows('setup-page')).toBe(true);
    expect(byId('setup-consents', HTMLElement).hidden).toBe(false);
    expect(byId('setup-consent', HTMLInputElement).required).toBe(true);
    type('setup-nickname', 'Comet');
    type('setup-password', 'correct horse battery');
    submit('setup-form');
    await vi.waitFor(() => {
      expect(isOpen('dlg-auth-message')).toBe(true);
    });
    expect(backend.sent('POST', '/auth/setup')[0]?.body).toMatchObject({ nickname: 'Comet', consent: true, age16: true });
    byId('dlg-auth-message', HTMLDialogElement).close();
    await vi.waitFor(() => {
      expect(shows('login-page')).toBe(true);
    });
  });

  it('offers an accepted beta tester the nickname of the application', async () => {
    const backend = new FakeBackend().on('POST', '/auth/link', { next: 'setup', needsConsent: true, nickname: 'NovaKid' });
    await make(backend).dialogs.handleLink({ purpose: 'setup', token: SECRET });
    expect(byId('setup-nickname', HTMLInputElement).value).toBe('NovaKid');
  });

  it('signs in from a login link, resets a password and confirms an email change', async () => {
    const backend = new FakeBackend()
      .on('POST', '/auth/link', me())
      .on('POST', '/auth/reset', { next: 'signedOut' })
      .on('POST', '/auth/email-change', { next: 'signedIn' });
    const { dialogs, accounts } = make(backend);
    type('login-email', 'new@example.com');
    await dialogs.handleLink({ purpose: 'login', token: SECRET });
    expect(accounts).toEqual([me()]);

    await dialogs.handleLink({ purpose: 'reset', token: SECRET });
    expect(shows('reset-page')).toBe(true);
    expect(byId('reset-username', HTMLInputElement).value).toBe('new@example.com');
    expect(byId('reset-username', HTMLInputElement).autocomplete).toBe('username');
    type('reset-password', 'correct horse battery');
    submit('reset-form');
    await vi.waitFor(() => {
      expect(isOpen('dlg-auth-message')).toBe(true);
    });
    expect(accounts.at(-1)).toBeNull();
    expect(backend.sent('POST', '/auth/reset')[0]?.body).toMatchObject({ token: SECRET });
    byId('dlg-auth-message', HTMLDialogElement).close();
    await vi.waitFor(() => {
      expect(shows('login-page')).toBe(true);
    });
    byId('dlg-account', HTMLDialogElement).close();

    const confirmed = dialogs.handleLink({ purpose: 'email-change', token: SECRET });
    await vi.waitFor(() => {
      expect(isOpen('dlg-auth-message')).toBe(true);
    });
    byId('dlg-auth-message', HTMLDialogElement).close();
    await confirmed;
    expect(backend.sent('POST', '/auth/email-change')).toHaveLength(1);
  });

  it('shows a link error as a message and signs out even when the Worker fails', async () => {
    const backend = new FakeBackend().fail('POST', '/auth/link', 'linkInvalid').fail('POST', '/auth/logout', 'internal', 500);
    const { dialogs, accounts } = make(backend);
    const handled = dialogs.handleLink({ purpose: 'login', token: SECRET });
    await vi.waitFor(() => {
      expect(text('auth-message')).toBe(authErrorText(new AccountsError('linkInvalid')));
    });
    byId('dlg-auth-message', HTMLDialogElement).close();
    await handled;
    await dialogs.signOut();
    expect(accounts).toEqual([null]);
    expect(logRecords.some((r) => r.event === 'accounts.signOutFailed')).toBe(true);
  });
});

describe('ProfileDialog', () => {
  const sessions = {
    sessions: [
      { id: 'here', userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0', createdAt: 1, lastSeen: Date.UTC(2026, 5, 1), current: true },
      { id: 'phone', userAgent: null, createdAt: 1, lastSeen: Date.UTC(2026, 5, 2), current: false },
    ],
  };

  interface Harness {
    readonly backend: FakeBackend;
    readonly dialog: ProfileDialog;
    readonly messages: string[];
    readonly events: string[];
    readonly profiles: Profile[];
  }

  const make = (backend: FakeBackend): Harness => {
    const messages: string[] = [];
    const events: string[] = [];
    const profiles: Profile[] = [];
    const dialog = new ProfileDialog({
      api: backend.api(),
      modals: new ModalController(),
      style: retro,
      message: (m) => {
        messages.push(m);
        return Promise.resolve();
      },
      onSignedOut: () => events.push('signedOut'),
      onRenamed: (name) => events.push(`renamed:${name}`),
      onOpened: () => events.push('opened'),
      onProfile: (p) => profiles.push(p),
    });
    return { backend, dialog, messages, events, profiles };
  };

  const opened = async (backend: FakeBackend): Promise<Harness> => {
    backend.on('GET', '/me/profile', profile()).on('GET', '/me/sessions', sessions);
    const h = make(backend);
    await h.dialog.open();
    return h;
  };

  it('shows the profile and the signed-in devices', async () => {
    document.body.dataset['style'] = 'modern';
    const h = await opened(new FakeBackend());
    expect(isOpen('dlg-profile')).toBe(true);
    expect(h.events).toEqual(['opened']);
    expect(h.profiles).toHaveLength(1);
    expect(text('profile-name')).toBe('Comet');
    expect(text('profile-email')).toBe('comet@example.com');
    for (const id of ['password-username', 'email-username', 'mfa-username', 'delete-username']) {
      expect(byId(id, HTMLInputElement).value).toBe('comet@example.com');
    }
    expect(byId('profile-country', HTMLSelectElement).value).toBe('HR');
    expect(byId('profile-nickname', HTMLInputElement).readOnly).toBe(false);
    const items = byId('profile-sessions', HTMLUListElement).querySelectorAll('li');
    expect(items).toHaveLength(2);
    expect(items[0]?.querySelector('button')).toBeNull();
    expect(items[1]?.querySelector('button')).not.toBeNull();
    expect(text('profile-device-count')).toBe('2');
    byId('dlg-profile', HTMLDialogElement).close();
    expect(isOpen('dlg-profile')).toBe(false);
  });

  it('keeps the nickname read-only while a change waits, and reports a failed load', async () => {
    const backend = new FakeBackend().on('GET', '/me/profile', profile({ nicknameChangeAt: Date.UTC(2027, 0, 1), tier: 'pilot' }));
    backend.on('GET', '/me/sessions', { sessions: [] });
    const h = make(backend);
    await h.dialog.open();
    expect(byId('profile-nickname', HTMLInputElement).readOnly).toBe(true);
    h.dialog.dialog.close();

    const broken = make(new FakeBackend().fail('GET', '/me/profile', 'unavailable', 503));
    await broken.dialog.open();
    expect(broken.messages).toEqual([authErrorText(new AccountsError('unavailable'))]);
    expect(broken.events).toEqual([]);
  });

  it('saves the profile with a new nickname, avatar and country', async () => {
    const backend = new FakeBackend();
    backend.on('PATCH', '/me/profile', (body: unknown) => profile({ ...(body as Partial<Profile>) }));
    const h = await opened(backend);
    const before = byId('profile-avatar', HTMLElement).innerHTML;
    click('profile-reroll');
    type('profile-nickname', 'Nova');
    byId('profile-country', HTMLSelectElement).value = '';
    expect(byId('profile-avatar', HTMLElement).innerHTML).not.toBe(before);
    setLocale('hr');
    submit('profile-form');
    await vi.waitFor(() => {
      expect(h.events).toContain('renamed:Nova');
    });
    const body = backend.sent('PATCH', '/me/profile')[0]?.body;
    expect(body).toMatchObject({ nickname: 'Nova', country: null, locale: 'hr', public: true });
    expect(byId('profile-error', HTMLElement).dataset['ok']).toBe('true');
  });

  it('saves age group and gender, which stay hidden unless shown', async () => {
    const backend = new FakeBackend();
    backend.on('PATCH', '/me/profile', (body: unknown) => profile({ ...(body as Partial<Profile>) }));
    await opened(backend);
    const age = byId('profile-age', HTMLSelectElement);
    const gender = byId('profile-gender', HTMLSelectElement);
    expect([age.value, gender.value, byId('profile-show-about', HTMLInputElement).checked]).toEqual(['', '', false]);
    age.value = '35-44';
    gender.value = 'non-binary';
    expect(byId('profile-portrait-about', HTMLInputElement).checked).toBe(false);
    byId('profile-portrait-about', HTMLInputElement).checked = true;
    submit('profile-form');
    await vi.waitFor(() => {
      expect(byId('profile-error', HTMLElement).dataset['ok']).toBe('true');
    });
    expect(backend.sent('PATCH', '/me/profile')[0]?.body).toMatchObject({ ageGroup: '35-44', gender: 'non-binary', showAbout: false, portraitAbout: true });
    expect([age.value, gender.value]).toEqual(['35-44', 'non-binary']);
  });

  it('changes the password and the email, ends a device and exports the data', async () => {
    const backend = new FakeBackend()
      .on('POST', '/me/password', { next: 'signedIn' })
      .on('POST', '/me/email', { next: 'checkEmail' })
      .on('DELETE', '/me/sessions/phone', { next: 'signedOut' })
      .on('GET', '/me/export', { nickname: 'Comet' });
    const h = await opened(backend);

    type('password-current', 'old password words');
    type('password-next', 'new password words');
    submit('password-form');
    await vi.waitFor(() => {
      expect(byId('password-error', HTMLElement).dataset['ok']).toBe('true');
    });
    expect(byId('password-current', HTMLInputElement).value).toBe('');

    type('email-new', 'nova@example.com');
    type('email-password', 'new password words');
    submit('email-form');
    await vi.waitFor(() => {
      expect(byId('email-error', HTMLElement).dataset['ok']).toBe('true');
    });
    expect(backend.sent('POST', '/me/email')[0]?.body).toMatchObject({ email: 'nova@example.com', locale: 'en' });

    byId('profile-sessions', HTMLUListElement).querySelector('button')?.click();
    await vi.waitFor(() => {
      expect(backend.sent('DELETE', '/me/sessions/phone')).toHaveLength(1);
    });

    const created = vi.fn(() => 'blob:export');
    const revoked = vi.fn();
    // jsdom has no object URLs; this file's environment is discarded after its run.
    Object.assign(URL, { createObjectURL: created, revokeObjectURL: revoked });
    const clicks = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    click('profile-export');
    await vi.waitFor(() => {
      expect(revoked).toHaveBeenCalledWith('blob:export');
    });
    expect(clicks).toHaveBeenCalledOnce();
    expect(h.events).toEqual(['opened']);
  });

  it('reads 401 inside the profile as a wrong password', async () => {
    const backend = new FakeBackend().fail('POST', '/me/password', 'unauthorized', 401);
    await opened(backend);
    type('password-current', 'old password words');
    type('password-next', 'new password words');
    submit('password-form');
    await vi.waitFor(() => {
      expect(text('password-error')).not.toBe('');
    });
    expect(byId('password-error', HTMLElement).dataset['ok']).toBeUndefined();
  });

  it('signs out everywhere, and deletes the account after the confirmation', async () => {
    const backend = new FakeBackend().on('POST', '/auth/logout', { next: 'signedOut' }).on('DELETE', '/me', { next: 'signedOut' });
    const h = await opened(backend);
    click('profile-signout-all');
    await vi.waitFor(() => {
      expect(h.events).toContain('signedOut');
    });
    expect(backend.sent('POST', '/auth/logout')[0]?.body).toEqual({ everywhere: true });
    expect(isOpen('dlg-profile')).toBe(false);

    await h.dialog.open();
    click('profile-delete');
    expect(byId('delete-page', HTMLElement).hidden).toBe(false);
    click('delete-cancel');
    expect(byId('delete-page', HTMLElement).hidden).toBe(true);
    expect(text('profile-title')).toBe('Profile');
    click('profile-delete');
    type('delete-password', 'old password words');
    submit('delete-form');
    await vi.waitFor(() => {
      expect(h.messages).toHaveLength(1);
    });
    expect(isOpen('dlg-profile')).toBe(false);
    expect(h.events.filter((e) => e === 'signedOut')).toHaveLength(2);
  });
});

describe('AccountBar', () => {
  const withFetch = (backend: FakeBackend): void => {
    vi.stubGlobal('fetch', backend.fetch);
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('restores the session, shows the account and loads the profile', async () => {
    const moderator = me({ role: 'moderator', tier: 'moderator', rights: ['profile', 'moderate'] });
    const backend = new FakeBackend().on('GET', '/me', moderator).on('GET', '/me/profile', profile());
    withFetch(backend);
    const changes: (Me | null)[] = [];
    const profiles: (Profile | null)[] = [];
    const bar = new AccountBar('https://lb.test', new ModalController(), look, (m) => changes.push(m), (p) => profiles.push(p));
    expect(bar.transport).toBeDefined();
    await bar.start();
    expect(bar.account).toEqual(moderator);
    expect(byId('intro-account', HTMLElement).hidden).toBe(false);
    expect(byId('intro-signin', HTMLButtonElement).hidden).toBe(true);
    expect(byId('intro-staff', HTMLButtonElement).hidden).toBe(false);
    expect(text('intro-account')).toContain('Comet');
    await vi.waitFor(() => {
      expect(profiles).toEqual([profile()]);
    });
    bar.render();
    expect(changes).toEqual([moderator]);
  });

  it('tells a new beta tester once, after the player read it', async () => {
    const tester = me({ role: 'tester', tier: 'ace', rights: [], testerNotice: true });
    const backend = new FakeBackend().on('GET', '/me', tester).on('POST', '/me/tester-notice', { ...tester, testerNotice: false });
    withFetch(backend);
    await new AccountBar('https://lb.test', new ModalController(), look).start();
    expect(text('intro-account')).toContain('Beta Tester');
    expect(isOpen('dlg-auth-message')).toBe(true);
    expect(text('auth-message')).toContain('Welcome to the beta test!');
    expect(backend.sent('POST', '/me/tester-notice')).toHaveLength(0);
    byId('dlg-auth-message', HTMLDialogElement).close();
    await vi.waitFor(() => {
      expect(backend.sent('POST', '/me/tester-notice')).toHaveLength(1);
    });
  });

  it('loads the staff tools at the first click and opens them', async () => {
    withFetch(new FakeBackend().on('GET', '/me', me({ role: 'moderator', tier: 'moderator', rights: ['moderate'] })));
    const bar = new AccountBar('https://lb.test', new ModalController(), look, () => undefined, () => undefined);
    await bar.start();
    byId('intro-staff', HTMLButtonElement).click();
    await vi.waitFor(() => {
      expect(byId('dlg-staff', HTMLDialogElement).open).toBe(true);
    }, 4000);
  });

  it('signs out from the bar and opens the sign-in form', async () => {
    const backend = new FakeBackend().on('GET', '/me', me({ rights: [] })).on('POST', '/auth/logout', { next: 'signedOut' });
    withFetch(backend);
    const profiles: (Profile | null)[] = [];
    const bar = new AccountBar('https://lb.test', new ModalController(), look, undefined, (p) => profiles.push(p));
    await bar.start();
    expect(profiles).toEqual([null]);
    click('intro-signout');
    await vi.waitFor(() => {
      expect(bar.account).toBeNull();
    });
    expect(byId('intro-signin', HTMLButtonElement).hidden).toBe(false);
    click('intro-signin');
    expect(shows('login-page')).toBe(true);
  });

  it('offers Sign up beside Sign in while nobody is signed in', async () => {
    withFetch(new FakeBackend().fail('GET', '/me', 'unauthorized', 401));
    const bar = new AccountBar('https://lb.test', new ModalController(), look);
    await bar.start();
    expect(byId('intro-register', HTMLButtonElement).hidden).toBe(false);
    expect(byId('intro-profile', HTMLButtonElement).hidden).toBe(true);
    click('intro-register');
    expect(shows('signup-page')).toBe(true);
  });

  it('lets the emails follow the language chosen in Settings', async () => {
    const backend = new FakeBackend().on('GET', '/me', me({ rights: ['profile'] })).on('GET', '/me/profile', profile({ locale: 'en' }));
    withFetch(backend);
    const loaded = vi.fn();
    const bar = new AccountBar('https://lb.test', new ModalController(), look, undefined, loaded);
    await bar.start();
    await vi.waitFor(() => {
      expect(loaded).toHaveBeenCalled();
    });
    await bar.syncEmailLocale(null);
    await bar.syncEmailLocale('en');
    expect(backend.sent('PATCH', '/me/profile')).toHaveLength(0);
    // A refused change is tried again with the next one.
    backend.fail('PATCH', '/me/profile', 'unavailable', 503);
    await bar.syncEmailLocale('hr');
    backend.on('PATCH', '/me/profile', profile({ locale: 'hr' }));
    await bar.syncEmailLocale('hr');
    await bar.syncEmailLocale('hr');
    expect(backend.sent('PATCH', '/me/profile').map((call) => call.body)).toEqual([{ locale: 'hr' }, { locale: 'hr' }]);
  });

  it('shows the newest unread pinned announcement once and marks it read on dismiss', async () => {
    const id = '00000000-0000-4000-8000-000000000042';
    const backend = new FakeBackend()
      .on('GET', '/me', me({ rights: ['profile'] }))
      .on('GET', '/me/profile', profile())
      .on('GET', '/me/messages', {
        messages: [
          {
            id,
            kind: 'announcement',
            titleEn: 'Beta Update',
            bodyEn: 'Beams are shorter now.',
            titleHr: 'Beta ažuriranje',
            bodyHr: 'Zrake su sada kraće.',
            pinned: true,
            read: false,
            createdAt: Date.UTC(2026, 11, 30),
            expiresAt: null,
          },
        ],
        unread: 1,
      })
      .on('POST', `/me/messages/${id}/read`, { ok: true });
    withFetch(backend);
    await new AccountBar('https://lb.test', new ModalController(), look).start();
    await vi.waitFor(() => {
      expect(isOpen('dlg-auth-message')).toBe(true);
    });
    expect(backend.sent('GET', '/me/messages')).toHaveLength(1);
    expect(text('auth-message-title')).toBe('Beta Update');
    expect(text('auth-message')).toContain('Beams are shorter now.');
    expect(byId('intro-profile', HTMLButtonElement).dataset['unread']).toBe('1');
    expect(byId('profile-messages-badge', HTMLElement).hidden).toBe(false);
    expect(text('profile-messages-badge')).toBe('1');
    expect(byId('cockpit-unread', HTMLElement).hidden).toBe(false);
    expect(text('cockpit-unread')).toBe('1 unread message');
    expect(backend.sent('POST', `/me/messages/${id}/read`)).toHaveLength(0);
    byId('dlg-auth-message', HTMLDialogElement).close();
    await vi.waitFor(() => {
      expect(backend.sent('POST', `/me/messages/${id}/read`)).toHaveLength(1);
    });
    expect(byId('intro-profile', HTMLButtonElement).dataset['unread']).toBe('');
    expect(byId('profile-messages-badge', HTMLElement).hidden).toBe(true);
    expect(byId('cockpit-unread', HTMLElement).hidden).toBe(true);
  });

  it('shows a compact message list in Profile and opens the detail page on click', async () => {
    const id1 = '00000000-0000-4000-8000-000000000101';
    const id2 = '00000000-0000-4000-8000-000000000102';
    const backend = new FakeBackend()
      .on('GET', '/me', me({ rights: ['profile'] }))
      .on('GET', '/me/profile', profile())
      .on('GET', '/me/sessions', { sessions: [] })
      .on('GET', '/me/stats', { stats: {}, streak: { current: 0, best: 0 }, longestSessionS: 0, achievements: [] })
      .on('GET', '/me/messages', {
        messages: [
          {
            id: id1,
            kind: 'announcement',
            titleEn: 'First note',
            bodyEn: 'Details:\n- Line one',
            titleHr: 'Prva bilješka',
            bodyHr: 'Detalji:\n- Redak jedan',
            pinned: false,
            read: false,
            createdAt: Date.UTC(2026, 11, 30),
            expiresAt: null,
          },
          {
            id: id2,
            kind: 'direct',
            titleEn: 'Second note',
            bodyEn: 'Already read body.',
            titleHr: 'Druga bilješka',
            bodyHr: 'Već pročitano.',
            pinned: false,
            read: true,
            createdAt: Date.UTC(2026, 11, 29),
            expiresAt: null,
          },
        ],
        unread: 1,
      })
      .on('POST', `/me/messages/${id1}/read`, { ok: true });
    withFetch(backend);
    await new AccountBar('https://lb.test', new ModalController(), look).start();
    await vi.waitFor(() => {
      expect(byId('profile-messages-list', HTMLUListElement).children).toHaveLength(2);
    });
    expect(text('profile-messages-list')).not.toContain('Line one');
    byId('profile-messages-list', HTMLUListElement).querySelector('button')?.click();
    expect(text('profile-message-title')).toBe('First note');
    expect(text('profile-message-body')).toContain('Line one');
    expect(byId('profile-message-mark', HTMLButtonElement).hidden).toBe(false);
    byId('profile-message-mark', HTMLButtonElement).click();
    await vi.waitFor(() => {
      expect(byId('profile-message-mark', HTMLButtonElement).hidden).toBe(true);
    });
    expect(byId('profile-messages-badge', HTMLElement).hidden).toBe(true);
    expect(byId('cockpit-unread', HTMLElement).hidden).toBe(true);
  });

  it('acts on an email link in the address bar', async () => {
    history.replaceState(null, '', `/#auth=login:${SECRET}`);
    const backend = new FakeBackend().fail('GET', '/me', 'unauthorized', 401).on('POST', '/auth/link', me({ rights: [] }));
    withFetch(backend);
    const bar = new AccountBar('https://lb.test', new ModalController(), look);
    await bar.start();
    expect(bar.account?.nickname).toBe('Comet');
    expect(location.hash).toBe('');
  });
});
