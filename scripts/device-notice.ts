/**
 * Browser gate: an iPhone, an iPad or Safari. A browser that names Apple as its
 * vendor opens the game like any other: no notice, first the film, then the
 * start screen.
 */
import { join } from 'node:path';
import type { Browser } from 'playwright';
import { NEUTRAL_ZONE } from './first-language.ts';
import { endOpening, type OpeningTools } from './opening.ts';

const NOTICE = '#dlg-device[open]';

export async function deviceNotice(browser: Browser, tools: OpeningTools): Promise<void> {
  const where = `${tools.label} apple device`;
  // The smallest iPhone, held sideways.
  const context = await browser.newContext({ locale: tools.locale, timezoneId: NEUTRAL_ZONE, viewport: { width: 667, height: 375 }, bypassCSP: true });
  try {
    await tools.serve(context);
    await context.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'vendor', { get: () => 'Apple Computer, Inc.' });
    });
    const page = await context.newPage();
    tools.watch(page, where);
    await page.goto(tools.origin, { waitUntil: 'networkidle' });
    tools.check(await page.locator(NOTICE).count() === 0, `${where}: a notice stands before the film`);
    const plays = await page.waitForFunction(() => (document.querySelector<HTMLVideoElement>('#dlg-opening[open] video')?.currentTime ?? 0) > 0.1, undefined, { timeout: 5000 }).then(() => true, () => false);
    tools.check(plays, `${where}: the film does not play`);
    await page.screenshot({ path: join(tools.shots, `${where.replace(/\W+/gu, '-')}.png`) });
    await endOpening(page);
    tools.check(await page.locator('#dlg-intro[open]').isVisible(), `${where}: no start screen after the film`);
  } finally {
    await context.close();
  }
}
