/**
 * Reload the sandbox and wait until it is ready: its scripts have run and the
 * pictures of the six ships are listed. Not for a quiet network: the page asks
 * for hundreds of files, and on a slow machine that pause can fail to come.
 */
import type { Page } from 'playwright';

const SHIPS = 10;

export async function reloadSandbox(page: Page): Promise<void> {
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((ships) => document.querySelectorAll('#file-list .file-row').length === ships, SHIPS, { timeout: 30000 });
}
