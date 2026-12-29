/** Browser gate: the staff tools work as built files of the website, under its security policy. */
import { join } from 'node:path';
import type { Page, Request } from 'playwright';
import { gameSetup } from '../tests/helpers/game-setup.ts';
import { sandboxDifficulty } from './sandbox-difficulty.ts';
import { sandboxSounds } from './sandbox-sounds.ts';
import { VISUAL_STYLE_IDS } from '../shared/visual-styles.ts';
import { serveGameSetup } from './serve-game-setup.ts';

type Check = (condition: boolean, message: string) => void;

/** Lets the page finish what it is loading: leaving earlier would cancel a picture, which counts as a failed request. */
function loads(page: Page): () => Promise<void> {
  const open = new Set<Request>();
  page.on('request', (request) => { open.add(request); });
  page.on('requestfinished', (request) => { open.delete(request); });
  page.on('requestfailed', (request) => { open.delete(request); });
  return async () => {
    while (open.size > 0) await Promise.race([page.waitForEvent('requestfinished'), page.waitForEvent('requestfailed')]);
  };
}

export async function sandboxSite(page: Page, origin: string, shots: string, check: Check): Promise<void> {
  await serveGameSetup(page, gameSetup({ maxSpeed: 420 }));
  const loaded = loads(page);
  const saved: unknown[] = [];
  await page.route('**/api/v1/admin/game-setups', async (route) => {
    saved.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ versions: [{ id: 1, by: 'BROWSERTEST', createdAt: Date.now(), restoredFrom: null, original: false }] }) });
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
  await page.getByRole('tab', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Save for the game' }).click();
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.locator('.setup-versions li').waitFor();
  const [sent] = saved as [{ setup: { flight: { maxSpeed: number } } }?];
  check(sent?.setup.flight.maxSpeed === 420, 'the built sandbox should save the setup on show for the game.');
  await page.screenshot({ path: join(shots, 'site-sandbox-saver.png') });

  // A phone, upright and on its side: the arena keeps its room, and the ship flies by touch. On its side
  // the bar with the tools takes 44 px of the height.
  for (const [name, width, height, room] of [['upright', 390, 844, 380], ['side', 844, 390, 340]] as const) {
    // From the middle, because a ship at the edge cannot speed up; a phone does not show the button for it.
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.getByRole('button', { name: 'Centre and repair' }).click();
    await page.setViewportSize({ width, height });
    const arena = await page.locator('#arena').boundingBox();
    check(arena !== null && arena.width >= 380 && arena.height >= room, `the arena should have room on a phone (${name}): ${JSON.stringify(arena)}.`);
    check(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight), `the sandbox should turn cards on a phone, not scroll (${name}).`);
    // `hover` waits until the button rests after the turn.
    await page.locator('.flight-key', { hasText: 'Thrust' }).hover();
    await page.mouse.down();
    await page.waitForFunction(() => Number(/Speed: (\d+)/u.exec(document.getElementById('telemetry')?.textContent ?? '')?.[1]) > 50);
    await page.mouse.up();
    await page.screenshot({ path: join(shots, `site-sandbox-${name}.png`) });
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  await loaded();
  await page.locator('a[href="./showroom.html"]').evaluate((link) => { (link as HTMLAnchorElement).click(); });
  await page.waitForFunction(() => 'showroom' in window);
  for (const style of VISUAL_STYLE_IDS) {
    await page.locator('#show-style').selectOption(style);
    await page.waitForFunction((wanted) => document.body.dataset['style'] === wanted, style);
    await loaded();
  }
  await page.screenshot({ path: join(shots, 'site-showroom.png') });
  check(await page.locator('#show-who option').count() === 21, 'the built showroom should offer every boss and enemy.');

  await loaded();
  await page.goBack({ waitUntil: 'load' });
  await page.locator('a[href="./sounds.html"]').evaluate((link) => { (link as HTMLAnchorElement).click(); });
  await sandboxSounds(page, shots, check);
  await sandboxDifficulty(page, origin, shots, check);
}
