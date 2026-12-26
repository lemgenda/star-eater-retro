/** Browser gate: the staff tools work as built files of the website, under its security policy. */
import { join } from 'node:path';
import type { Page } from 'playwright';
import { VISUAL_STYLE_IDS } from '../shared/visual-styles.ts';

type Check = (condition: boolean, message: string) => void;

export async function sandboxSite(page: Page, origin: string, shots: string, check: Check): Promise<void> {
  await page.goto(new URL('sandbox/starship-sandbox.html', origin).href, { waitUntil: 'networkidle' });
  await page.locator('#visualStyle').selectOption('3d');
  await page.waitForFunction(() => document.getElementById('telemetry')?.textContent.includes('_topdown.webp') === true);
  const sheets = await page.evaluate(() => performance.getEntriesByType('resource').filter(({ name }) => /_topdown-[\w-]+\.webp$/u.test(name)).length);
  check(sheets === 6, `the built sandbox should load the pictures of 6 ships, not ${String(sheets)}.`);
  check(await page.locator('#missingSheets').isHidden(), 'the built sandbox should find the pictures of all ships.');
  const hud = page.frameLocator('#stage-hud').locator('#game');
  check(await hud.count() === 1, 'the built sandbox should hold the HUD of the game.');
  await page.screenshot({ path: join(shots, 'site-sandbox.png') });

  await page.locator('a[href="./showroom.html"]').evaluate((link) => { (link as HTMLAnchorElement).click(); });
  await page.waitForFunction(() => 'showroom' in window);
  for (const style of VISUAL_STYLE_IDS) {
    await page.locator('#show-style').selectOption(style);
    await page.waitForFunction((wanted) => document.body.dataset['style'] === wanted, style);
  }
  await page.screenshot({ path: join(shots, 'site-showroom.png') });
  check(await page.locator('#show-who option').count() === 21, 'the built showroom should offer every boss and enemy.');
}
