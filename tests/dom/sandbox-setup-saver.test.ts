/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SetupApi } from '../../js/modules/config/saved-setup.ts';
import { SetupSaver, type SetupSaverOptions } from '../../sandbox/setup-saver.ts';
import { FakeBackend } from '../helpers/fake-backend.ts';
import { gameSetup } from '../helpers/game-setup.ts';

const ROUTE = '/admin/game-setups';
const version = (id: number, over: object = {}): object => ({ id, by: 'Root', createdAt: Date.UTC(2026, 11, 26), restoredFrom: null, original: false, ...over });

const status = (): string => document.querySelector('[role="status"]')?.textContent ?? '';
const press = (text: string): void => {
  const found = [...document.querySelectorAll('button')].find((b) => b.textContent === text);
  if (found === undefined) throw new Error(`No button ${text}`);
  found.click();
};

function saver(backend: FakeBackend | null, over: Partial<SetupSaverOptions> = {}): void {
  new SetupSaver(document.body, { api: backend === null ? null : new SetupApi(backend.api().transport), current: () => gameSetup({ maxSpeed: 420 }), confirm: () => Promise.resolve(true), ...over });
}

beforeEach(() => {
  document.body.replaceChildren();
});

describe('Save for the Game in the sandbox', () => {
  it('saves the setup on show and lists the versions with a way back', async () => {
    const backend = new FakeBackend()
      .on('POST', ROUTE, { versions: [version(3), version(2, { original: true }), version(1, { by: null })] })
      .on('POST', `${ROUTE}/1/restore`, { versions: [version(4, { restoredFrom: 1 }), version(3)] });
    saver(backend);
    press('Save for the game');
    await vi.waitFor(() => {
      expect(status()).toContain('Saved.');
    });
    expect(backend.sent('POST', ROUTE)[0]?.body).toMatchObject({ setup: { flight: { maxSpeed: 420 } } });
    const items = [...document.querySelectorAll('li')].map((li) => li.textContent);
    expect(items[0]).toContain('In use.');
    expect(items[1]).toContain("the game's own files");
    expect(items[2]).toContain('a former admin');
    press('Use version 1');
    await vi.waitFor(() => {
      expect(document.querySelector('li')?.textContent).toContain('version 1 again');
    });
  });

  it('asks before it changes the game for every player', async () => {
    const backend = new FakeBackend();
    saver(backend, { confirm: () => Promise.resolve(false) });
    press('Save for the game');
    press("Use the game's own files");
    await Promise.resolve();
    expect(backend.sent('POST', ROUTE)).toHaveLength(0);
  });

  it('says what is missing', async () => {
    const backend = new FakeBackend().fail('POST', ROUTE, 'mfaRequired', 401).on('GET', ROUTE, { versions: [] });
    saver(backend);
    press('Save for the game');
    await vi.waitFor(() => {
      expect(status()).toContain('Staff tools');
    });
    press('Show versions');
    await vi.waitFor(() => {
      expect(status()).toContain('Nothing saved yet');
    });
  });

  it('does not send a setup the game cannot use, and has nothing to press without a server', async () => {
    const backend = new FakeBackend();
    saver(backend, {
      current: () => {
        throw new Error('The picture of comet is your own.');
      },
    });
    press('Save for the game');
    await vi.waitFor(() => {
      expect(status()).toBe('The picture of comet is your own.');
    });
    expect(backend.sent('POST', ROUTE)).toHaveLength(0);
    document.body.replaceChildren();
    saver(null);
    expect(document.querySelectorAll('button')).toHaveLength(0);
    expect(status()).toContain('no server');
  });
});
