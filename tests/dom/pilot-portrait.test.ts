/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PilotStatus } from '../../shared/pilot-contract.ts';
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { PilotApi } from '../../js/modules/accounts/pilot-api.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { PilotPortrait } from '../../js/modules/ui/pilot-portrait.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';
import { FakeBackend } from '../helpers/fake-backend.ts';

const ID = { retro: '00000000-0000-4000-8000-000000000001', modern: '00000000-0000-4000-8000-000000000002' };
const status = (over: Partial<PilotStatus> = {}): PilotStatus => ({ ready: true, left: 1, pilot: false, pictures: {}, ...over });

let backend: FakeBackend;
let style: VisualStyleId;
let revoked: string[];

const picture = (): HTMLImageElement | null => byId('profile-avatar', HTMLElement).querySelector('img');
const creature = (): string => byId('profile-avatar', HTMLElement).querySelector('svg')?.innerHTML ?? '';
const button = (): HTMLButtonElement => byId('profile-reroll', HTMLButtonElement);
const line = (): string => byId('profile-pilot-status', HTMLElement).textContent;
const make = (): PilotPortrait => {
  const portrait = new PilotPortrait(new PilotApi(backend.api().transport), () => style);
  portrait.profile(7);
  return portrait;
};

beforeEach(() => {
  loadIndexHtml();
  setLocale('en');
  style = 'retro';
  revoked = [];
  let n = 0;
  Object.assign(URL, { createObjectURL: () => `blob:${String(++n)}`, revokeObjectURL: (url: string) => revoked.push(url) });
  backend = new FakeBackend();
  for (const id of Object.values(ID)) backend.on('GET', `/me/avatar/pictures/${id}`, 'picture');
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PilotPortrait', () => {
  it('keeps the creature and its button while the server has no portraits', async () => {
    for (const answer of [null, status({ ready: false })]) {
      if (answer !== null) backend.on('GET', '/me/avatar', answer);
      const portrait = make();
      await portrait.open();
      const before = creature();
      expect(before).not.toBe('');
      expect(button().textContent).toBe('New avatar');
      button().click();
      expect(creature()).not.toBe(before);
      expect(portrait.seed).not.toBe(7);
      loadIndexHtml();
    }
    expect(backend.sent('POST', '/me/avatar')).toHaveLength(0);
  });

  it('paints a new pilot in the style on show and says how many are left', async () => {
    backend.on('GET', '/me/avatar', status());
    backend.on('POST', '/me/avatar', status({ left: 0, pilot: true, pictures: { retro: ID.retro } }));
    await make().open();
    expect(button().textContent).toBe('New pilot (1 of 1 left today)');
    expect(picture()).toBeNull();
    button().click();
    expect(button().disabled).toBe(true);
    expect(line()).toContain('Painting your pilot');
    await vi.waitFor(() => {
      expect(picture()?.alt).toBe('Portrait of your pilot');
    });
    expect(backend.sent('POST', '/me/avatar')[0]?.body).toEqual({ style: 'retro' });
    expect(button().textContent).toBe('New pilot (0 of 1 left today)');
    expect(button().disabled).toBe(true);
    expect(line()).toBe('');
  });

  it('follows the style, and asks once for the picture that is missing there', async () => {
    const both = status({ left: 0, pilot: true, pictures: ID });
    backend.on('GET', '/me/avatar', status({ left: 0, pilot: true, pictures: { retro: ID.retro } })).on('POST', '/me/avatar/pictures', both);
    const portrait = make();
    await portrait.restyle();
    await portrait.open();
    expect(picture()?.width).toBe(32);
    expect(byId('profile-avatar', HTMLElement).classList.contains('is-smooth')).toBe(false);
    style = 'modern';
    await portrait.restyle();
    expect(picture()?.width).toBe(512);
    expect(byId('profile-avatar', HTMLElement).classList.contains('is-smooth')).toBe(true);
    expect(revoked).toEqual(['blob:1']);
    style = 'retro';
    await portrait.restyle();
    await portrait.restyle();
    portrait.profile(9);
    expect(picture()?.width).toBe(32);
    expect(backend.sent('POST', '/me/avatar/pictures').map((c) => c.body)).toEqual([{ style: 'modern' }]);
  });

  it('says why there is no picture, and does not ask again by itself', async () => {
    backend.on('GET', '/me/avatar', status({ pilot: true }));
    const cases = [
      ['unavailable', 503, 'No new portraits right now'],
      ['conflict', 409, 'already being painted'],
      ['rateLimited', 429, 'You had your new pilot for today'],
      ['internal', 500, 'Your try was not used up'],
    ] as const;
    const portrait = make();
    for (const [code, http, words] of cases) {
      backend.fail('POST', '/me/avatar/pictures', code, http);
      await portrait.open();
      expect(line()).toContain(words);
      expect(creature()).not.toBe('');
      expect(button().disabled).toBe(false);
    }
    expect(backend.sent('POST', '/me/avatar/pictures')).toHaveLength(cases.length);
  });

  it('keeps showing the pilot when the day has nothing left', async () => {
    backend.on('GET', '/me/avatar', status({ ready: false, left: 1, pilot: true, pictures: { retro: ID.retro } }));
    const portrait = make();
    await portrait.open();
    expect(picture()).not.toBeNull();
    expect(button().disabled).toBe(true);
    expect(line()).toContain('No new portraits right now');
    backend.on('GET', '/me/avatar', status({ left: 0, pilot: true, pictures: { retro: ID.retro } }));
    await portrait.open();
    expect(button().disabled).toBe(true);
    expect(button().textContent).toBe('New pilot (0 of 1 left today)');
  });

  it('stays with the creature when the picture cannot be loaded', async () => {
    backend.on('GET', '/me/avatar', status({ pilot: true, pictures: { retro: ID.retro } }));
    backend.fail('GET', `/me/avatar/pictures/${ID.retro}`, 'notFound', 404);
    await make().open();
    expect(picture()).toBeNull();
    expect(creature()).not.toBe('');
  });

  it('drops a picture that arrives after the Profile was opened for another account', async () => {
    backend.on('GET', '/me/avatar', status());
    backend.on('POST', '/me/avatar', status({ left: 0, pilot: true, pictures: { retro: ID.retro } }));
    const portrait = make();
    await portrait.open();
    button().click();
    await portrait.open();
    await new Promise((done) => setTimeout(done, 20));
    expect(picture()).toBeNull();
    expect(button().textContent).toBe('New pilot (1 of 1 left today)');
  });
});
