/** Browser gate: the difficulty panel forecasts, tests and publishes. */
import { join } from 'node:path';
import type { Page } from 'playwright';
import { difficultySettingsSchema } from '../shared/difficulty-settings.ts';
import { throughMenu } from './sandbox-parts.ts';

type Check = (condition: boolean, message: string) => void;

/** The panel stands open on `page`; the server of the test keeps what is published. */
export async function sandboxDifficulty(page: Page, origin: string, shots: string, check: Check): Promise<void> {
  let settings: unknown = null;
  const versions: object[] = [];
  await page.route(/\/api\/v1\/(?:admin\/)?difficulty$/u, async (route) => {
    const request = route.request();
    if (request.method() === 'POST') {
      settings = (request.postDataJSON() as { settings: unknown }).settings;
      versions.unshift({ id: versions.length + 1, by: 'Gate', createdAt: 0, restoredFrom: null, original: settings === null });
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' },
      body: JSON.stringify(request.url().endsWith('/admin/difficulty') ? { versions } : { settings }),
    });
  });
  await page.goto(new URL('sandbox/difficulty.html', origin).href, { waitUntil: 'networkidle' });
  await page.locator('.chart-line').first().waitFor({ state: 'attached' });
  const strong = (): Promise<string | null> => page.locator('.chart-line.is-strong').getAttribute('points');
  const before = await strong();
  await page.locator('#field-budget-perScore').fill('45');
  await page.waitForFunction((was) => document.querySelector('.chart-line.is-strong')?.getAttribute('points') !== was, before);
  await page.screenshot({ path: join(shots, 'sandbox-difficulty.png'), fullPage: true });
  await page.locator('#difficulty-publish').click();
  await page.screenshot({ path: join(shots, 'sandbox-difficulty-ask.png') });
  await page.getByRole('button', { name: 'Yes' }).click();
  await throughMenu(page, 'Survival difficulty', 'Versions');
  await page.locator('#difficulty-versions li').waitFor();
  const sent = difficultySettingsSchema.safeParse(settings);
  check(sent.success && sent.data.numbers['budget.perScore'] === 45, 'the difficulty panel should publish the number of its slider.');
  check(await page.locator('#difficulty-publish').isDisabled(), 'nothing should be left to publish.');
  await page.locator('#difficulty-start').fill('165');
  const [game] = await Promise.all([page.waitForEvent('popup'), page.locator('#difficulty-test').click()]);
  check(game.url().endsWith('index.html#difficulty-test=165'), `the test should open the game at its level, not ${game.url()}.`);
  await game.close();
  await page.setViewportSize({ width: 390, height: 844 });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(wide <= 0, `the difficulty panel should not scroll sideways on a phone, but is ${String(wide)} px too wide.`);
  await page.screenshot({ path: join(shots, 'sandbox-difficulty-phone.png'), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 720 });
}
