/** What the server answers about the published ship setup and difficulty; the pages ask for them first. */
import type { BrowserContext, Page } from 'playwright';

async function serve(target: BrowserContext | Page, path: string, body: object): Promise<void> {
  await target.route(`**/api/v1/${path}`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      // The development pages have another port than the server.
      headers: { 'access-control-allow-origin': new URL(route.request().frame().url()).origin, 'access-control-allow-credentials': 'true' },
      body: JSON.stringify(body),
    });
  });
}

export async function serveGameSetup(target: BrowserContext | Page, setup: unknown = null): Promise<void> {
  await serve(target, 'game-setup', { setup });
  await serve(target, 'difficulty', { settings: null });
}
