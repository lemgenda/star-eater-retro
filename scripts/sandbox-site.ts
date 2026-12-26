/** Browser gate: the staff tools work as built files of the website, under its security policy. */
import { join } from 'node:path';
import type { Page } from 'playwright';
import { gameSetup } from '../tests/helpers/game-setup.ts';
import { VISUAL_STYLE_IDS } from '../shared/visual-styles.ts';
import { serveGameSetup } from './serve-game-setup.ts';

type Check = (condition: boolean, message: string) => void;

export async function sandboxSite(page: Page, origin: string, shots: string, check: Check): Promise<void> {
  await serveGameSetup(page, gameSetup({ maxSpeed: 420 }));
  const saved: unknown[] = [];
  await page.route('**/api/v1/admin/game-setups', async (route) => {
    saved.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ versions: [{ id: 1, by: 'BROWSERTEST', createdAt: Date.now(), restoredFrom: null, original: false }] }) });
  });
  page.on('dialog', (dialog) => {
    dialog.accept().catch((error: unknown) => {
      check(false, `the question before saving should be answered: ${String(error)}`);
    });
  });
  await page.goto(new URL('sandbox/starship-sandbox.html', origin).href, { waitUntil: 'networkidle' });
  await page.locator('#visualStyle').selectOption('3d');
  await page.waitForFunction(() => document.getElementById('telemetry')?.textContent.includes('_topdown.webp') === true);
  const sheets = await page.evaluate(() => performance.getEntriesByType('resource').filter(({ name }) => /_topdown-[\w-]+\.webp$/u.test(name)).length);
  check(sheets === 6, `the built sandbox should load the pictures of 6 ships, not ${String(sheets)}.`);
  check(await page.locator('#missingSheets').isHidden(), 'the built sandbox should find the pictures of all ships.');
  const hud = page.frameLocator('#stage-hud').locator('#game');
  check(await hud.count() === 1, 'the built sandbox should hold the HUD of the game.');
  await page.screenshot({ path: join(shots, 'site-sandbox.png') });
  check(await page.locator('#flightMaxSpeed').inputValue() === '420', 'the built sandbox should open with the setup saved on the server.');
  await page.locator('.acc-head', { hasText: 'Save for the Game' }).click();
  await page.locator('#setupSaver button', { hasText: 'Save for the Game' }).click();
  await page.locator('.setup-versions li').waitFor();
  const [sent] = saved as [{ setup: { flight: { maxSpeed: number } } }?];
  check(sent?.setup.flight.maxSpeed === 420, 'the built sandbox should save the setup on show for the game.');
  await page.screenshot({ path: join(shots, 'site-sandbox-saver.png') });

  await page.locator('a[href="./showroom.html"]').evaluate((link) => { (link as HTMLAnchorElement).click(); });
  await page.waitForFunction(() => 'showroom' in window);
  for (const style of VISUAL_STYLE_IDS) {
    await page.locator('#show-style').selectOption(style);
    await page.waitForFunction((wanted) => document.body.dataset['style'] === wanted, style);
  }
  await page.screenshot({ path: join(shots, 'site-showroom.png') });
  check(await page.locator('#show-who option').count() === 21, 'the built showroom should offer every boss and enemy.');
}
