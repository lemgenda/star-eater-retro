/**
 * Browser gate: without a connection every page of the site turns into the page
 * the service worker kept, with its stylesheet, and "Try again" works once the
 * connection is back.
 */
import { join } from 'node:path';
import type { Browser } from 'playwright';
import { NEUTRAL_ZONE } from './first-language.ts';
import type { OpeningTools } from './opening.ts';

export async function offlinePage(browser: Browser, tools: OpeningTools): Promise<void> {
  const where = `${tools.label} no connection`;
  const context = await browser.newContext({ locale: tools.locale, timezoneId: NEUTRAL_ZONE, viewport: { width: 667, height: 375 }, bypassCSP: true });
  try {
    await tools.serve(context);
    const page = await context.newPage();
    await page.goto(tools.origin, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await context.setOffline(true);
    // From a folder below, where the relative addresses of the page would point elsewhere.
    await page.goto(new URL('src/docs/game-spec.html', tools.origin).href);
    tools.check(new URL(page.url()).pathname.endsWith('/offline.html'), `${where}: shows ${page.url()}`);
    tools.check(await page.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(5, 6, 15)', `${where}: the stylesheet is missing`);
    tools.check(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${where}: does not fit on a small phone`);
    await tools.audit(page, where);
    await page.screenshot({ path: join(tools.shots, `${where.replace(/\W+/gu, '-')}.png`) });
    await context.setOffline(false);
    await page.locator('.again').first().click();
    await page.waitForSelector('#dlg-intro[open]', { state: 'attached', timeout: 10_000 });
  } finally {
    await context.close();
  }
}
