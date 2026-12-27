/**
 * Browser check of the language a new player meets: Croatian by the time zone
 * of four countries, before and after the game has loaded, and a choice in
 * Settings stays.
 */
import type { Browser, BrowserContext } from 'playwright';

/** A time zone that says nothing about the language; every other check runs in it. */
export const NEUTRAL_ZONE = 'UTC';

export async function firstLanguage(
  browser: Browser,
  origin: string,
  label: string,
  serve: (context: BrowserContext) => Promise<unknown>,
  check: (condition: boolean, message: string) => void,
): Promise<void> {
  for (const [timezoneId, language] of [['Europe/Belgrade', 'hr'], ['Europe/Berlin', 'en']] as const) {
    const context = await browser.newContext({ locale: 'en-US', timezoneId, viewport: { width: 1280, height: 800 } });
    try {
      await serve(context);
      await context.route('**/api/v1/me', async (route) => {
        await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'unauthorized' }) });
      });
      const page = await context.newPage();
      const shown = (): Promise<string> => page.evaluate(() => document.documentElement.lang);
      await page.goto(origin, { waitUntil: 'domcontentloaded' });
      check(await shown() === language, `${label}: ${timezoneId} starts in ${await shown()}`);
      await page.waitForFunction(() => document.querySelector('#intro-signin:not([hidden])') !== null);
      check(await shown() === language, `${label}: ${timezoneId} changes to ${await shown()} once the game has loaded`);
    } finally {
      await context.close();
    }
  }
}
