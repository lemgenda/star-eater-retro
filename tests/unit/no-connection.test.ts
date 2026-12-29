import { describe, expect, it, vi } from 'vitest';
import { answer, dropOldPages, isKept, keepOfflinePage, type CacheDoor, type PageStore } from '../../js/modules/offline/no-connection.ts';
import { registerOffline } from '../../js/modules/offline/register.ts';

const SITE = 'https://game.test/folder/';
const PAGE = '<link rel="icon" href="icon.webp"><link rel="stylesheet" href="css/offline-abc.css">';
const down = (): Promise<Response> => Promise.reject(new TypeError('Failed to fetch'));

class Caches implements CacheDoor {
  readonly stores = new Map<string, Map<string, Response>>();

  open(name: string): Promise<PageStore> {
    const store = this.stores.get(name) ?? new Map<string, Response>();
    this.stores.set(name, store);
    const address = (request: RequestInfo | URL): string => (request instanceof Request ? request.url : String(request));
    return Promise.resolve({
      match: (request) => Promise.resolve(store.get(address(request))),
      put: (request, response) => Promise.resolve(void store.set(address(request), response)),
      addAll: (requests) => {
        for (const request of requests) store.set(address(request), new Response('css'));
        return Promise.resolve();
      },
    });
  }

  keys(): Promise<string[]> {
    return Promise.resolve([...this.stores.keys()]);
  }

  delete(name: string): Promise<boolean> {
    return Promise.resolve(this.stores.delete(name));
  }
}

const navigation = (url: string): Request => {
  const request = new Request(url);
  // A script cannot build a navigation request.
  Object.defineProperty(request, 'mode', { value: 'navigate' });
  return request;
};

describe('the page for no connection', () => {
  it('is kept with its stylesheet, and nothing else is', async () => {
    const caches = new Caches();
    await keepOfflinePage(caches, () => Promise.resolve(new Response(PAGE)), SITE);
    expect([...caches.stores.values()].flatMap((store) => [...store.keys()])).toEqual([`${SITE}css/offline-abc.css`, `${SITE}offline.html`]);
  });

  it('is not kept when the server has none', async () => {
    await expect(keepOfflinePage(new Caches(), () => Promise.resolve(new Response('', { status: 404 })), SITE)).rejects.toThrow('404');
  });

  it('stays out of the way with a connection', async () => {
    const fresh = new Response('the game');
    expect(await answer(navigation(SITE), () => Promise.resolve(fresh), new Caches(), SITE)).toBe(fresh);
  });

  it('comes up for every page without a connection', async () => {
    const caches = new Caches();
    await keepOfflinePage(caches, () => Promise.resolve(new Response(PAGE)), SITE);
    const moved = await answer(navigation(`${SITE}src/docs/game-spec.html`), down, caches, SITE);
    expect([moved.status, moved.headers.get('location')]).toEqual([302, `${SITE}offline.html`]);
    expect(await (await answer(navigation(`${SITE}offline.html`), down, caches, SITE)).text()).toBe(PAGE);
    await expect(answer(new Request(`${SITE}css/other.css`), down, caches, SITE)).rejects.toThrow(TypeError);
  });

  it('answers for pages and stylesheets only', () => {
    expect(isKept({ mode: 'navigate', destination: 'document' })).toBe(true);
    expect(isKept({ mode: 'no-cors', destination: 'style' })).toBe(true);
    expect(isKept({ mode: 'cors', destination: '' })).toBe(false);
  });

  it('throws away older ones, and leaves other caches alone', async () => {
    const caches = new Caches();
    for (const name of ['star-eater-offline-v0', 'star-eater-offline-v1', 'other']) await caches.open(name);
    await dropOldPages(caches);
    expect(await caches.keys()).toEqual(['star-eater-offline-v1', 'other']);
  });
});

describe('its service worker', () => {
  it('starts at the root of the site', async () => {
    const register = vi.fn<ServiceWorkerContainer['register']>(() => Promise.reject(new DOMException('blocked', 'SecurityError')));
    await registerOffline({ serviceWorker: { register } }, SITE);
    expect(String(register.mock.calls[0]?.[0])).toBe(`${SITE}service-worker.js`);
    await expect(registerOffline({}, SITE)).resolves.toBeUndefined();
  });
});
