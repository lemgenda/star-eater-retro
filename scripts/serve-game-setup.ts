/** What the server answers about the saved ship setup; each page of the game and the sandbox asks it first. */
import type { BrowserContext, Page } from 'playwright';

export async function serveGameSetup(target: BrowserContext | Page, setup: unknown = null): Promise<void> {
  await target.route('**/api/v1/game-setup', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      // The development pages have another port than the server.
      headers: { 'access-control-allow-origin': new URL(route.request().frame().url()).origin, 'access-control-allow-credentials': 'true' },
      body: JSON.stringify({ setup }),
    });
  });
}
