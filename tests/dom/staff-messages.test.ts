/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StaffApi } from '../../js/modules/accounts/staff-api.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { StaffPanel } from '../../js/modules/ui/staff-panel.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { FakeBackend, me } from '../helpers/fake-backend.ts';

const MSG_ID = '00000000-0000-4000-8000-000000000099';
const PLAYER_ID = '00000000-0000-4000-8000-000000000011';

const click = (id: string): void => {
  byId(id, HTMLButtonElement).click();
};

const submit = (id: string): void => {
  byId(id, HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
};

async function openAsAdmin(backend: FakeBackend): Promise<void> {
  backend.on('GET', '/me/mfa', { state: 'enrolled', verified: true });
  const api = backend.api();
  await new StaffPanel(new StaffApi(api.transport, api.prover), new ModalController(), { draw: vi.fn() }).open(
    me({ nickname: 'Root', role: 'admin', tier: 'admin', rights: ['moderate', 'manageUsers'] }),
  );
}

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('Staff messages', () => {
  it('posts a role/rank-targeted announcement, reloads the list, and archives it', async () => {
    const listed = {
      id: MSG_ID,
      kind: 'announcement',
      targetRoles: ['tester'],
      targetRanks: ['ace'],
      targetMatch: 'any',
      recipientId: null,
      recipientName: null,
      titleEn: 'Patch live',
      bodyEn: 'Beams are shorter.',
      titleHr: 'Zakrpa aktivna',
      bodyHr: 'Zrake su kraće.',
      pinned: true,
      active: true,
      readCount: 2,
      publishAt: null,
      createdAt: Date.UTC(2026, 11, 30),
      expiresAt: null,
    };
    const backend = new FakeBackend()
      .on('GET', '/admin/messages', { messages: [] })
      .on('POST', '/admin/messages', { id: MSG_ID }, 201)
      .on('POST', `/admin/messages/${MSG_ID}/archive`, { ok: true });

    await openAsAdmin(backend);
    click('staff-tab-messages');
    await vi.waitFor(() => {
      expect(byId('staff-messages-error', HTMLElement).textContent).toBe('No messages posted yet.');
    });

    backend.on('GET', '/admin/messages', { messages: [listed] });
    click('staff-announce-open');
    byId('staff-msg-title-en', HTMLInputElement).value = 'Patch live';
    byId('staff-msg-body-en', HTMLTextAreaElement).value = 'Beams are shorter.';
    click('staff-announce-next');
    byId('staff-msg-role-tester', HTMLInputElement).checked = true;
    byId('staff-msg-rank-ace', HTMLInputElement).checked = true;
    byId('staff-msg-match-any', HTMLInputElement).checked = true;
    byId('staff-msg-pinned', HTMLInputElement).checked = true;
    submit('staff-announce-form');

    await vi.waitFor(() => {
      expect(backend.sent('POST', '/admin/messages')).toHaveLength(1);
      expect(byId('staff-messages-rows', HTMLUListElement).textContent).toContain('Patch live');
    });
    expect(backend.sent('POST', '/admin/messages')[0]?.body).toEqual({
      kind: 'announcement',
      targetRoles: ['tester'],
      targetRanks: ['ace'],
      targetMatch: 'any',
      titleEn: 'Patch live',
      bodyEn: 'Beams are shorter.',
      pinned: true,
      publishAt: null,
      expiresInDays: null,
    });
    expect(byId('staff-messages-error', HTMLElement).textContent).toBe('Announcement posted.');

    const archive = byId('staff-messages-rows', HTMLUListElement).querySelector('button');
    archive?.click();
    await vi.waitFor(() => {
      expect(backend.sent('POST', `/admin/messages/${MSG_ID}/archive`)).toHaveLength(1);
    });
  });

  it('sends a direct message from player detail', async () => {
    const backend = new FakeBackend()
      .on('GET', '/admin/users?q=Nova', {
        users: [
          {
            id: PLAYER_ID,
            nickname: 'Nova',
            role: 'tester',
            tier: 'ace',
            givenRank: null,
            status: 'active',
            createdAt: Date.UTC(2026, 0, 1),
          },
        ],
      })
      .on('GET', `/admin/users/${PLAYER_ID}`, {
        id: PLAYER_ID,
        nickname: 'Nova',
        email: 'nova@example.com',
        role: 'tester',
        tier: 'ace',
        givenRank: null,
        status: 'active',
        createdAt: Date.UTC(2026, 0, 1),
        ban: null,
        bans: [],
        tokens: null,
        scores: [],
      })
      .on('POST', '/admin/messages', { id: MSG_ID }, 201);

    await openAsAdmin(backend);
    byId('staff-query', HTMLInputElement).value = 'Nova';
    submit('staff-search-form');
    await vi.waitFor(() => {
      expect(byId('staff-results', HTMLUListElement).querySelector('button')).not.toBeNull();
    });
    byId('staff-results', HTMLUListElement).querySelector('button')?.click();
    await vi.waitFor(() => {
      expect(byId('staff-detail-title', HTMLElement).textContent).toBe('Nova');
      expect(byId('staff-dm-open', HTMLButtonElement).hidden).toBe(false);
    });
    click('staff-dm-open');
    byId('staff-dm-title-en', HTMLInputElement).value = 'Thanks';
    byId('staff-dm-body-en', HTMLTextAreaElement).value = 'Your feedback helped.';
    submit('staff-dm-form');
    await vi.waitFor(() => {
      expect(backend.sent('POST', '/admin/messages')).toHaveLength(1);
    });
    expect(backend.sent('POST', '/admin/messages')[0]?.body).toEqual({
      kind: 'direct',
      recipientId: PLAYER_ID,
      titleEn: 'Thanks',
      bodyEn: 'Your feedback helped.',
      pinned: false,
    });
  });
});
