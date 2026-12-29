/** Starts the service worker that keeps the page for no connection. The game runs without it too. */
import { errorContext, logger } from '../core/logger.ts';

/** Named without a hash, at the root of the site: its folder is what it may answer for. */
const WORKER = 'service-worker.js';

export async function registerOffline(browser: { readonly serviceWorker?: Pick<ServiceWorkerContainer, 'register'> }, site: string): Promise<void> {
  const container = browser.serviceWorker;
  // Missing without https, and in a private window of some browsers.
  if (container === undefined) return;
  try {
    await container.register(new URL(WORKER, site), { type: 'module', updateViaCache: 'none' });
  } catch (error) {
    // Browsers without workers in modules, or with storage blocked.
    if (!(error instanceof TypeError || error instanceof DOMException)) throw error;
    logger.warning('offline.registerFailed', errorContext(error));
  }
}
