/** The service worker of the site: one page for the moments without a connection (modules/offline/no-connection.ts). */
import { answer, dropOldPages, isKept, keepOfflinePage } from './modules/offline/no-connection.ts';

/** The part of a service worker used here; the types of the DOM have none. */
interface WorkerEvent extends Event {
  waitUntil(work: Promise<unknown>): void;
}
interface FetchEvent extends WorkerEvent {
  readonly request: Request;
  respondWith(response: Promise<Response>): void;
}
interface WorkerScope {
  readonly registration: { readonly scope: string };
  skipWaiting(): Promise<void>;
  addEventListener(type: 'install' | 'activate', listener: (event: WorkerEvent) => void): void;
  addEventListener(type: 'fetch', listener: (event: FetchEvent) => void): void;
}

const worker = globalThis as unknown as WorkerScope;
const network = (request: Request): Promise<Response> => fetch(request);

worker.addEventListener('install', (event) => {
  event.waitUntil(Promise.all([keepOfflinePage(caches, network, worker.registration.scope), worker.skipWaiting()]));
});
worker.addEventListener('activate', (event) => {
  event.waitUntil(dropOldPages(caches));
});
worker.addEventListener('fetch', (event) => {
  if (isKept(event.request)) event.respondWith(answer(event.request, network, caches, worker.registration.scope));
});
