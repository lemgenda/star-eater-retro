/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me, Profile } from '../../shared/accounts-contract.ts';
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

const SECRET = 'a'.repeat(43);
const text = (id: string): string => byId(id, HTMLElement).textContent;
const isOpen = (id: string): boolean => byId(id, HTMLDialogElement).open;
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
    expect(isOpen('dlg-login')).toBe(true);
    click('login-signup');
    expect(isOpen('dlg-signup')).toBe(true);
    click('signup-login');
    click('login-forgot');
    expect(isOpen('dlg-forgot')).toBe(true);
    byId('dlg-forgot', HTMLDialogElement).close();
    dialogs.openSignIn();
    type('login-email', 'comet@example.com');
    type('login-password', 'correct horse battery');
    submit('login-form');
    await vi.waitFor(() => {
      expect(accounts).toEqual([me()]);
    });
    expect(isOpen('dlg-login')).toBe(false);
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
      expect(isOpen('dlg-login')).toBe(false);
    });
    expect(backend.sent('POST', '/auth/login-link')).toHaveLength(1);
  });

  it('opens the setup form from a setup link and finishes the setup', async () => {
    const backend = new FakeBackend()
      .on('POST', '/auth/link', { next: 'setup', needsConsent: true })
      .on('POST', '/auth/setup', { next: 'signedIn' });
    const { dialogs } = make(backend);
    await dialogs.handleLink({ purpose: 'setup', token: SECRET });
    expect(isOpen('dlg-setup')).toBe(true);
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
      expect(isOpen('dlg-login')).toBe(true);
    });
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
    expect(isOpen('dlg-reset')).toBe(true);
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
      expect(isOpen('dlg-login')).toBe(true);
    });
    byId('dlg-login', HTMLDialogElement).close();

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
      message: (m) => {
        messages.push(m);
        return Promise.resolve();
      },
      onSignedOut: () => events.push('signedOut'),
      onRenamed: (name) => events.push(`renamed:${name}`),
      onOpened: () => events.push('opened'),
      onHangar: () => events.push('hangar'),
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

  it('shows the profile, the hangar button and the signed-in devices', async () => {
    document.body.dataset['style'] = 'modern';
    const h = await opened(new FakeBackend());
    expect(isOpen('dlg-profile')).toBe(true);
    expect(h.events).toEqual(['opened']);
    expect(h.profiles).toHaveLength(1);
    expect(text('profile-title')).toBe('Comet');
    expect(text('profile-meta')).toContain('comet@example.com');
    for (const id of ['password-username', 'email-username', 'mfa-username', 'delete-username']) {
      expect(byId(id, HTMLInputElement).value).toBe('comet@example.com');
    }
    expect(byId('profile-country', HTMLSelectElement).value).toBe('HR');
    expect(byId('profile-nickname', HTMLInputElement).readOnly).toBe(false);
    const items = byId('profile-sessions', HTMLUListElement).querySelectorAll('li');
    expect(items).toHaveLength(2);
    expect(items[0]?.querySelector('button')).toBeNull();
    expect(items[1]?.querySelector('button')).not.toBeNull();
    click('profile-hangar');
    expect(h.events).toEqual(['opened', 'hangar']);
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
    click('profile-reroll');
    type('profile-nickname', 'Nova');
    byId('profile-country', HTMLSelectElement).value = '';
    expect(byId('profile-avatar-new', HTMLElement).innerHTML).not.toBe(byId('profile-avatar', HTMLElement).innerHTML);
    setLocale('hr');
    submit('profile-form');
    await vi.waitFor(() => {
      expect(h.events).toContain('renamed:Nova');
    });
    const body = backend.sent('PATCH', '/me/profile')[0]?.body;
    expect(body).toMatchObject({ nickname: 'Nova', country: null, locale: 'hr', public: true });
    expect(byId('profile-error', HTMLElement).dataset['ok']).toBe('true');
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
    expect(isOpen('dlg-delete')).toBe(true);
    click('delete-cancel');
    expect(isOpen('dlg-delete')).toBe(false);
    click('profile-delete');
    type('delete-password', 'old password words');
    submit('delete-form');
    await vi.waitFor(() => {
      expect(h.messages).toHaveLength(1);
    });
    expect(isOpen('dlg-delete')).toBe(false);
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
    const bar = new AccountBar('https://lb.test', new ModalController(), (m) => changes.push(m), (p) => profiles.push(p));
    expect(bar.transport).toBeDefined();
    await bar.start();
    expect(bar.account).toEqual(moderator);
    expect(byId('intro-account-bar', HTMLElement).hidden).toBe(false);
    expect(byId('intro-signin', HTMLButtonElement).hidden).toBe(true);
    expect(byId('intro-staff', HTMLButtonElement).hidden).toBe(false);
    expect(text('intro-account')).toContain('Comet');
    await vi.waitFor(() => {
      expect(profiles).toEqual([profile()]);
    });
    bar.render();
    expect(changes).toEqual([moderator]);
  });

  it('loads the staff tools at the first click and opens them', async () => {
    withFetch(new FakeBackend().on('GET', '/me', me({ role: 'moderator', tier: 'moderator', rights: ['moderate'] })));
    const bar = new AccountBar('https://lb.test', new ModalController(), () => undefined, () => undefined);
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
    const bar = new AccountBar('https://lb.test', new ModalController(), undefined, (p) => profiles.push(p));
    await bar.start();
    expect(profiles).toEqual([null]);
    click('intro-signout');
    await vi.waitFor(() => {
      expect(bar.account).toBeNull();
    });
    expect(byId('intro-signin', HTMLButtonElement).hidden).toBe(false);
    click('intro-signin');
    expect(isOpen('dlg-login')).toBe(true);
  });

  it('offers Sign up beside Sign in while nobody is signed in', async () => {
    withFetch(new FakeBackend().fail('GET', '/me', 'unauthorized', 401));
    const bar = new AccountBar('https://lb.test', new ModalController());
    await bar.start();
    expect(byId('intro-register', HTMLButtonElement).hidden).toBe(false);
    expect(byId('intro-profile', HTMLButtonElement).hidden).toBe(true);
    click('intro-register');
    expect(isOpen('dlg-signup')).toBe(true);
  });

  it('lets the emails follow the language chosen in Settings', async () => {
    const backend = new FakeBackend().on('GET', '/me', me({ rights: ['profile'] })).on('GET', '/me/profile', profile({ locale: 'en' }));
    withFetch(backend);
    const loaded = vi.fn();
    const bar = new AccountBar('https://lb.test', new ModalController(), undefined, loaded);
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

  it('acts on an email link in the address bar', async () => {
    history.replaceState(null, '', `/#auth=login:${SECRET}`);
    const backend = new FakeBackend().fail('GET', '/me', 'unauthorized', 401).on('POST', '/auth/link', me({ rights: [] }));
    withFetch(backend);
    const bar = new AccountBar('https://lb.test', new ModalController());
    await bar.start();
    expect(bar.account?.nickname).toBe('Comet');
    expect(location.hash).toBe('');
  });
});
