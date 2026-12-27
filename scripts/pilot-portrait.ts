/**
 * Browser gate: the pilot's portrait on the page Pilot of the Profile. A
 * stand-in for the server counts what it is asked for; the picture it hands
 * out is one of the game's own, as no gate may spend the daily neurons.
 */
import { join } from 'node:path';
import type { BrowserContext, Page } from 'playwright';
import { PILOTS_PER_DAY, type PilotStatus } from '../shared/pilot-contract.ts';
import { VISUAL_STYLE_IDS, type VisualStyleId } from '../shared/visual-styles.ts';
import { misplaced } from './holo-windows.ts';
import type { StartScreenTools } from './start-screen.ts';

const PICTURE = join(import.meta.dirname, '../assets/images/branding/favicon-192.webp');
const idOf = (style: VisualStyleId): string => `00000000-0000-4000-8000-00000000000${String(VISUAL_STYLE_IDS.indexOf(style) + 1)}`;

/** Serves `/me/avatar`: no pilot at first; answers the styles that were painted, in order. */
export async function servePilot(context: BrowserContext): Promise<readonly VisualStyleId[]> {
  const painted: VisualStyleId[] = [];
  let status: PilotStatus = { ready: true, left: PILOTS_PER_DAY, pilot: false, pictures: {} };
  await context.route('**/api/v1/me/avatar', async (route) => {
    if (route.request().method() === 'POST') status = { ...status, pilot: true, left: status.left - 1, pictures: paint(route.request().postData()) };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(status) });
  });
  await context.route('**/api/v1/me/avatar/pictures', async (route) => {
    status = { ...status, pictures: { ...status.pictures, ...paint(route.request().postData()) } };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(status) });
  });
  await context.route('**/api/v1/me/avatar/pictures/*', async (route) => {
    await route.fulfill({ status: 200, contentType: 'image/webp', path: PICTURE });
  });
  const paint = (body: string | null): PilotStatus['pictures'] => {
    const { style } = JSON.parse(body ?? '{}') as { style: VisualStyleId };
    painted.push(style);
    return { [style]: idOf(style) };
  };
  return painted;
}

/** `page` shows the start screen of an Ace who has no pilot yet. */
export async function pilotPortrait(page: Page, painted: readonly VisualStyleId[], label: string, { shots, audit, check }: StartScreenTools): Promise<void> {
  await page.click('#intro-profile');
  await page.waitForSelector('#dlg-profile[open]');
  await page.waitForFunction((left) => document.querySelector('#profile-reroll')?.textContent.includes(left), String(PILOTS_PER_DAY));
  check(await page.locator('#profile-avatar svg').count() === 1, `${label}: no creature before the first pilot`);
  await page.click('#profile-reroll');
  await page.waitForSelector('#profile-avatar img');
  for (const style of VISUAL_STYLE_IDS) {
    await page.selectOption('#profile-style', style);
    await page.waitForFunction((wanted) => document.body.dataset['style'] === wanted, style);
    await page.waitForFunction((px) => {
      const img = document.querySelector<HTMLImageElement>('#profile-avatar img');
      return img?.width !== undefined && img.getAttribute('width') === px && img.complete && img.naturalWidth > 0;
    }, style === 'retro' ? '32' : '512');
    for (const [width, height] of [[1366, 768], [844, 390], [568, 320]] as const) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(250);
      const where = `${label} ${style} ${String(width)}`;
      const lost = await misplaced(page, '#dlg-profile');
      check(lost.length === 0, `${where}: outside the window: ${lost.join(', ')}`);
      const squeezed = await page.evaluate(() => ['#profile-name', '#profile-meta', '#profile-reroll'].filter((selector) => {
        const part = document.querySelector<HTMLElement>(selector);
        if (part === null) return true;
        const lines = document.createRange();
        lines.selectNodeContents(part);
        return new Set([...lines.getClientRects()].map((box) => Math.round(box.top))).size > 3;
      }));
      check(squeezed.length === 0, `${where}: squeezed words: ${squeezed.join(', ')}`);
      await page.screenshot({ path: join(shots, `${where.replace(/\W+/gu, '-')}.png`) });
    }
    await page.setViewportSize({ width: 1366, height: 768 });
    await audit(page, `${label} ${style}`);
  }
  check([...painted].sort().join() === [...VISUAL_STYLE_IDS].sort().join(), `${label}: painted ${painted.join(', ')} instead of each style once`);
  await page.click('#dlg-profile .holo-close');
}
