/** Browser gate: the start screen in every style and shape of window, and the way from it into a run. */
import { join } from 'node:path';
import type { Page } from 'playwright';

const STYLES = ['retro', 'modern', 'futuristic'] as const;
/** Desktop, two phones held sideways, and an upright phone, which gets the plain list. */
const WINDOWS = [
  { width: 1366, height: 768, view: 'desk' },
  { width: 844, height: 390, view: 'phone' },
  { width: 667, height: 375, view: 'phone' },
  { width: 390, height: 844, view: 'list' },
] as const;

export interface StartScreenTools {
  readonly shots: string;
  readonly audit: (page: Page, label: string) => Promise<void>;
  readonly check: (condition: boolean, message: string) => void;
}

/** Press Campaign and, where the popup asks, take what it has chosen beforehand. */
export async function startCampaign(page: Page): Promise<void> {
  await page.click('#intro-start');
  await page.waitForFunction(() => document.querySelector('#dlg-choice[open]') !== null || document.querySelector('#dlg-intro[open]') === null);
  if (await page.locator('#dlg-choice').isVisible()) await page.click('#choice-confirm');
}

/** What is wrong with the screen as it stands: buttons off the window or covered, text cut off. */
function faults(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    const root = document.querySelector<HTMLElement>('#dlg-intro');
    if (root === null) return ['no start screen'];
    const list = root.dataset['view'] === 'list';
    const buttons = [...root.querySelectorAll<HTMLElement>('.console-button')].filter((button) => button.checkVisibility());
    if (buttons.length < 15) found.push(`only ${String(buttons.length)} buttons`);
    for (const button of buttons) {
      if (list) button.scrollIntoView({ block: 'center' });
      const box = button.getBoundingClientRect();
      const inside = box.left >= -1 && box.right <= window.innerWidth + 1 && box.top >= -1 && box.bottom <= window.innerHeight + 1;
      if (!inside) found.push(`#${button.id} leaves the window`);
      else if (!button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))) found.push(`#${button.id} is covered`);
      if (Math.min(box.width, box.height) < 36) found.push(`#${button.id} is too small`);
      const label = button.querySelector<HTMLElement>('.button-label');
      if (list && label !== null && label.scrollWidth > label.clientWidth + 1) found.push(`the name of #${button.id} is cut off`);
    }
    if (list && root.scrollWidth > root.clientWidth) found.push('the list scrolls sideways');
    const page = root.querySelector<HTMLElement>('.start-page:not([hidden])');
    if (page !== null && page.scrollWidth > page.clientWidth + 1) found.push('the start window cuts text off at the side');
    if (page !== null && !list && page.scrollHeight > page.clientHeight + 1) found.push(`${String(page.scrollHeight - page.clientHeight)} px of the start window are below its edge`);
    if (list) root.scrollTo(0, 0);
    return found;
  });
}

/** How many pictures of the logo are seen whole: on the name plate and in the front window. */
function logos(page: Page): Promise<number> {
  return page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.cockpit-plate > *, .cockpit-logo > *')].filter((logo) => {
    const box = logo.getBoundingClientRect();
    const loaded = !(logo instanceof HTMLImageElement) || logo.naturalWidth > 0;
    return loaded && box.width > 0 && box.top >= 0 && logo.checkVisibility({ visibilityProperty: true });
  }).length);
}

async function byKeyboard(page: Page, label: string, check: StartScreenTools['check']): Promise<void> {
  const focused = (): Promise<string> => page.evaluate(() => document.activeElement?.id ?? '');
  await page.focus('#start-tab-pilot');
  await page.keyboard.press('ArrowRight');
  check(await page.locator('#start-map').isVisible() && await focused() === 'start-tab-map', `${label}: the arrow keys do not turn the page of the start window`);
  check(await logos(page) === 0, `${label}: the logo shows beside the open start window`);
  await page.keyboard.press('Escape');
  check(await logos(page) === 2, `${label}: the logo is not on the plate and in the front window`);
  check(!(await page.locator('#start-window').isVisible()) && await focused() === 'cockpit-map', `${label}: Escape does not close the start window and return the focus`);
  await page.keyboard.press('Enter');
  check(await page.locator('#start-window').isVisible(), `${label}: the side screen does not open the start window again`);
  await page.click('#start-tab-pilot');
  await page.focus('#start-tab-pilot');
  const reached: string[] = [];
  for (let step = 0; step < 6; step += 1) {
    await page.keyboard.press('Tab');
    reached.push(await focused());
  }
  check(reached.includes('intro-start'), `${label}: Tab does not lead from the start window to the game modes (${reached.join(', ')})`);
}

/** The popup of a mode with everything it can show: a restart, what it loses, and assist mode. */
async function popup(page: Page, where: string, mode: 'campaign' | 'survival', height: number, { shots, audit, check }: StartScreenTools): Promise<void> {
  await page.click(mode === 'campaign' ? '#intro-start' : '#intro-endless');
  await page.waitForSelector('#dlg-choice[open], #dlg-opt-out[open]', { timeout: 5000 });
  // Skipping the campaign is asked once on a page.
  if (await page.locator('#dlg-opt-out').isVisible()) await page.click('#dlg-opt-out button[value="confirm"]');
  await page.waitForSelector('#dlg-choice[open]', { timeout: 5000 });
  const chosen = await page.locator('#choice-list input:checked').getAttribute('value');
  check(chosen === (mode === 'campaign' ? 'auto-campaign' : 'auto-endless'), `${where}: going on is not chosen beforehand`);
  await page.locator('#choice-list input[value="fresh"]').check();
  check(await page.locator('#choice-warning').isVisible(), `${where}: it does not say what a restart loses`);
  for (const id of ['choice-confirm', 'choice-cancel']) {
    const box = await page.locator(`#${id}`).boundingBox();
    check(box !== null && box.y >= 0 && box.y + box.height <= height, `${where}: #${id} leaves the window`);
  }
  const hidden = await page.evaluate(() => {
    const body = document.querySelector<HTMLElement>('.choice-body');
    const dialog = document.querySelector<HTMLElement>('#dlg-choice');
    if (body === null || dialog === null) return ['everything'];
    const edge = dialog.getBoundingClientRect().right;
    return [
      ...(body.scrollHeight > body.clientHeight + 1 ? [`${String(body.scrollHeight - body.clientHeight)} px below the edge`] : []),
      ...[...dialog.querySelectorAll<HTMLElement>('h2, p, label, button')].filter((node) => node.getBoundingClientRect().right > edge + 1).map((node) => node.textContent),
    ];
  });
  check(hidden.length === 0, `${where}: out of sight: ${hidden.join('; ')}`);
  await page.screenshot({ path: join(shots, `${where.replace(/\W+/gu, '-')}.png`) });
  await audit(page, where);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#dlg-choice', { state: 'hidden' });
  const opener = mode === 'campaign' ? 'intro-start' : 'intro-endless';
  const returned = await page.waitForFunction((id) => document.activeElement?.id === id, opener, { timeout: 5000 }).then(() => true, () => false);
  check(returned, `${where}: the focus does not return to #${opener}`);
}

/** `page` shows the start screen of a signed-in player who has a run of each mode and two saved games. */
export async function startScreen(page: Page, label: string, { shots, audit, check }: StartScreenTools): Promise<void> {
  check(await page.evaluate(() => getComputedStyle(document.body).overflowY === 'hidden'), `${label}: the page behind the start screen can scroll`);
  for (const style of STYLES) {
    await page.evaluate((wanted) => {
      document.body.dataset['style'] = wanted;
    }, style);
    for (const { width, height, view } of WINDOWS) {
      const where = `${label} start screen ${style} ${String(width)}x${String(height)}`;
      await page.setViewportSize({ width, height });
      const shown = await page.waitForSelector(`#dlg-intro[data-view="${view}"]`, { timeout: 5000 }).then(() => true, () => false);
      check(shown, `${where}: the view should be "${view}"`);
      await page.waitForTimeout(400);
      for (const fault of await faults(page)) check(false, `${where}: ${fault}`);
      await page.screenshot({ path: join(shots, `${where.replace(/\W+/gu, '-')}.png`) });
      await audit(page, where);
      for (const mode of ['campaign', 'survival'] as const) await popup(page, `${where} ${mode} popup`, mode, height, { shots, audit, check });
    }
    await page.setViewportSize({ width: 1366, height: 768 });
    // The page hears of its new size a moment later. Until then it is the plain list, where Escape closes nothing.
    await page.waitForSelector('#dlg-intro[data-view="desk"]', { timeout: 5000 });
    await byKeyboard(page, `${label} start screen ${style}`, check);
    // Text at twice its size, as a player can set it in the browser.
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
      window.dispatchEvent(new Event('resize'));
    });
    const large = `${label} start screen ${style} with large text`;
    check(await page.waitForSelector('#dlg-intro[data-view="list"]', { timeout: 5000 }).then(() => true, () => false), `${large}: it is not a plain list`);
    for (const fault of await faults(page)) check(false, `${large}: ${fault}`);
    await page.evaluate(() => {
      document.documentElement.style.removeProperty('font-size');
      window.dispatchEvent(new Event('resize'));
    });
  }
}
