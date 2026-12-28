/**
 * Browser gate: the notice on a device the game was not tested on. A browser
 * that names Apple as its vendor, as all on an iPhone or iPad do, is asked before
 * the film; the answer is kept.
 */
import { join } from 'node:path';
import type { Browser } from 'playwright';
import { NEUTRAL_ZONE } from './first-language.ts';
import { endOpening, type OpeningTools } from './opening.ts';

const NOTICE = '#dlg-device[open]';

export async function deviceNotice(browser: Browser, tools: OpeningTools): Promise<void> {
  const where = `${tools.label} untested device`;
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
    tools.check(await page.locator(NOTICE).isVisible(), `${where}: no notice`);
    tools.check(await page.evaluate(() => document.querySelector<HTMLVideoElement>('#dlg-opening[open] video')?.paused === true), `${where}: the film does not wait`);
    tools.check(await page.evaluate(() => [...document.querySelectorAll('#dlg-device :is(h2, p, button, a, label)')].every((part) => {
      const box = part.getBoundingClientRect();
      return box.y >= 0 && box.bottom <= innerHeight && part.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    })), `${where}: a part of the notice is covered or off the screen`);
    await tools.audit(page, where);
    await page.screenshot({ path: join(tools.shots, `${where.replace(/\W+/gu, '-')}.png`) });
    await page.click('#device-muted');
    await page.click('#device-go');
    const plays = await page.waitForFunction(() => (document.querySelector<HTMLVideoElement>('#dlg-opening[open] video')?.currentTime ?? 0) > 0.1, undefined, { timeout: 5000 }).then(() => true, () => false);
    tools.check(plays, `${where}: no film after the answer`);
    tools.check(await page.locator('#opening-sound').isHidden(), `${where}: offers sound although a press allowed it`);
    await endOpening(page);
    tools.check(await page.locator('#btn-mute').getAttribute('aria-pressed') === 'true', `${where}: the game is not muted`);
    await page.reload({ waitUntil: 'networkidle' });
    tools.check(await page.locator(NOTICE).count() === 0, `${where}: asks again`);
  } finally {
    await context.close();
  }
}
