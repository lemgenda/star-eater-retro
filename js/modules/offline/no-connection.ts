/**
 * What the service worker does (js/service-worker.ts): it keeps one page for the
 * moments without a connection, and nothing else. Every page and file still
 * comes from the network, so nobody plays an old version. The app in the store
 * would close with an error without it.
 */
import { errorContext, logger } from '../core/logger.ts';

const OFFLINE_PAGE = 'offline.html';
const CACHE_FAMILY = 'star-eater-offline-';
/** A higher number throws away what an older version kept. */
const OFFLINE_CACHE = `${CACHE_FAMILY}v1`;
const STYLESHEET = /<link\b(?=[^>]*\brel="stylesheet")[^>]*\bhref="([^"]+)"/g;

export type Network = (request: Request) => Promise<Response>;
export type PageStore = Pick<Cache, 'match' | 'put' | 'addAll'>;

export interface CacheDoor {
  open(name: string): Promise<PageStore>;
  keys(): Promise<string[]>;
  delete(name: string): Promise<boolean>;
}

/** Keeps the page with its stylesheets, fresh from the network. */
export async function keepOfflinePage(caches: CacheDoor, network: Network, scope: string): Promise<void> {
  const address = new URL(OFFLINE_PAGE, scope).href;
  const page = await network(new Request(address, { cache: 'reload' }));
  if (!page.ok) throw new Error(`The page for no connection answered ${String(page.status)}`);
  const html = await page.clone().text();
  const store = await caches.open(OFFLINE_CACHE);
  await store.addAll([...html.matchAll(STYLESHEET)].map(([, href = '']) => new URL(href, address).href));
  await store.put(address, page);
}

export async function dropOldPages(caches: CacheDoor): Promise<void> {
  const old = (await caches.keys()).filter((name) => name.startsWith(CACHE_FAMILY) && name !== OFFLINE_CACHE);
  await Promise.all(old.map((name) => caches.delete(name)));
}

/** Only pages and stylesheets: everything else goes past the service worker. */
export const isKept = (request: Pick<Request, 'mode' | 'destination'>): boolean => request.mode === 'navigate' || request.destination === 'style';

/**
 * The answer of the network. Without a connection a page turns into the kept one,
 * by a redirect, so that its relative addresses hold in every folder.
 */
export async function answer(request: Request, network: Network, caches: CacheDoor, scope: string): Promise<Response> {
  try {
    return await network(request);
  } catch (error) {
    // `fetch` rejects with a TypeError when there is no connection.
    if (!(error instanceof TypeError)) throw error;
    logger.warning('offline.noConnection', errorContext(error));
    const kept = await (await caches.open(OFFLINE_CACHE)).match(request.url);
    if (kept !== undefined) return kept;
    if (request.mode !== 'navigate') throw error;
    return Response.redirect(new URL(OFFLINE_PAGE, scope).href);
  }
}
