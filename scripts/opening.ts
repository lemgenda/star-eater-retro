/**
 * Browser gate: the film before the start screen. It covers the page on a
 * computer, on a phone it waits until the device is sideways. It ends with a key,
 * a tap or by itself, plays once until the game is closed, and stays away with
 * less motion.
 */
import { join } from 'node:path';
import type { Browser, BrowserContext, Page } from 'playwright';
import { NEUTRAL_ZONE } from './first-language.ts';
import { declineSanta } from './santa-invitation.ts';
import { defaultSettings } from '../js/modules/persistence/settings.ts';
import { STORAGE_KEYS, STORAGE_VERSION } from '../js/modules/persistence/storage-keys.ts';

export interface OpeningTools {
  readonly origin: string;
  readonly locale: string;
  readonly label: string;
  readonly shots: string;
  /** Answer for the server, which the gate does not run. */
  readonly serve: (context: BrowserContext) => Promise<void>;
  readonly watch: (page: Page, label: string) => void;
  readonly audit: (page: Page, label: string) => Promise<void>;
  readonly check: (condition: boolean, message: string) => void;
}

const OPEN = '#dlg-opening[open]';
/** The film lasts 8 s; a slow browser gets some more. */
const WHOLE_FILM_MS = 14_000;

const ended = (page: Page, timeout: number): Promise<boolean> =>
  page.waitForSelector(OPEN, { state: 'detached', timeout }).then(() => true, () => false);

/** End the opening where it is not what is being looked at. */
export async function endOpening(page: Page): Promise<void> {
  if (await page.locator(OPEN).count() > 0) await page.keyboard.press('Escape');
  await ended(page, 3000);
}

async function look(page: Page, where: string, tools: OpeningTools): Promise<void> {
  const moves = await page.waitForFunction(() => (document.querySelector<HTMLVideoElement>('#dlg-opening[open] video')?.currentTime ?? 0) > 0.3, undefined, { timeout: 5000 }).then(() => true, () => false);
  tools.check(moves, `${where}: the film does not play`);
  tools.check(await page.evaluate(() => {
    const box = document.querySelector('#dlg-opening')?.getBoundingClientRect();
    const skip = document.querySelector('.opening-skip')?.getBoundingClientRect();
    const reached = skip === undefined ? null : document.elementFromPoint(skip.x + skip.width / 2, skip.y + skip.height / 2);
    return box?.width === innerWidth && box.height === innerHeight && reached?.className === 'opening-skip';
  }), `${where}: the film does not cover the page, or its button is out of reach`);
  await page.screenshot({ path: join(tools.shots, `${where.replace(/\W+/gu, '-')}.png`) });
}

async function onComputer(browser: Browser, tools: OpeningTools): Promise<void> {
  const where = `${tools.label} opening`;
  const context = await browser.newContext({ locale: tools.locale, timezoneId: NEUTRAL_ZONE, viewport: { width: 1280, height: 800 }, bypassCSP: true, reducedMotion: 'no-preference' });
  try {
    await tools.serve(context);
    const page = await context.newPage();
    tools.watch(page, where);
    await page.goto(tools.origin, { waitUntil: 'load' });
    await look(page, where, tools);
    await tools.audit(page, where);
    // Without a press the browser is silent; whether it is depends on the browser, so only the button is checked.
    if (await page.locator('#opening-sound').isVisible()) {
      await page.click('#opening-sound');
      tools.check(await page.locator(OPEN).count() === 1, `${where}: the sound button ends the film`);
      tools.check(await page.locator('#opening-sound').isHidden(), `${where}: the sound button stays`);
    }
    tools.check(await ended(page, WHOLE_FILM_MS), `${where}: the film did not end by itself`);
    tools.check(await page.isVisible('#dlg-intro'), `${where}: no start screen after the film`);
    // The account was known during the film; the invitation comes after it.
    await declineSanta(page);

    await page.reload({ waitUntil: 'load' });
    await look(page, `${where} refreshed`, tools);
    await page.keyboard.press('Enter');
    tools.check(await ended(page, 1000), `${where}: a key does not end the film after a refresh`);

    // A new tab is a new opening of the game.
    const calm = await context.newPage();
    tools.watch(calm, `${where} calm`);
    await calm.emulateMedia({ reducedMotion: 'reduce' });
    await calm.goto(tools.origin, { waitUntil: 'load' });
    tools.check(await calm.locator(OPEN).count() === 0, `${where}: the film plays with less motion`);
    await calm.evaluate(({ key, record }) => {
      sessionStorage.clear();
      localStorage.setItem(key, record);
    }, { key: STORAGE_KEYS.settings, record: JSON.stringify({ v: STORAGE_VERSION, data: defaultSettings() }) });
    await calm.reload({ waitUntil: 'load' });
    await look(calm, `${where} own setting`, tools);
    await calm.keyboard.press('Enter');
    tools.check(await ended(calm, 1000), `${where}: a key does not end the film`);
  } finally {
    await context.close();
  }
}

async function onPhone(browser: Browser, tools: OpeningTools): Promise<void> {
  const where = `${tools.label} opening on a phone`;
  const context = await browser.newContext({ locale: tools.locale, timezoneId: NEUTRAL_ZONE, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' });
  try {
    await tools.serve(context);
    const page = await context.newPage();
    tools.watch(page, where);
    // The question is there before the game has loaded, and no picture of the film with it.
    let load = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      load = resolve;
    });
    await page.route('**/js/modules/main-*.js', async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(tools.origin, { waitUntil: 'commit' });
    const first = await page.waitForSelector('#dlg-turn[open]', { timeout: 8000 }).then(() => true, () => false);
    tools.check(first, `${where}: no request to turn before the film`);
    tools.check(await page.locator('#turn-stay').isDisabled(), `${where}: the game had loaded before the request to turn`);
    tools.check(await page.locator('.opening-film').isHidden(), `${where}: a picture of the film shows before the turn`);
    await page.screenshot({ path: join(tools.shots, `${where.replace(/\W+/gu, '-')}-question.png`) });
    load();
    await page.waitForSelector('#turn-stay:enabled', { timeout: 8000 });
    tools.check(await page.evaluate(() => document.querySelector<HTMLVideoElement>('#dlg-opening[open] video')?.paused === true), `${where}: the film does not wait for the turn`);
    await page.setViewportSize({ width: 844, height: 390 });
    await look(page, where, tools);
    tools.check(await page.locator('#dlg-turn[open]').count() === 0, `${where}: the request to turn covers the film`);
    await page.touchscreen.tap(420, 195);
    tools.check(await ended(page, 1000), `${where}: a tap does not end the film`);
    // The tap also filled the screen, and such a window keeps its size.
    await page.waitForFunction(() => document.fullscreenElement !== null, undefined, { timeout: 3000 });
    await page.evaluate(() => document.exitFullscreen());
    await page.setViewportSize({ width: 390, height: 844 });
    const asked = await page.waitForSelector('#dlg-turn[open]', { timeout: 8000 }).then(() => true, () => false);
    tools.check(asked, `${where}: no request to turn after the film`);
    await page.reload({ waitUntil: 'load' });
    tools.check(await page.locator(OPEN).count() === 0, `${where}: the film plays again before the game is closed`);
  } finally {
    await context.close();
  }
}

export async function openingFilm(browser: Browser, tools: OpeningTools): Promise<void> {
  await onComputer(browser, tools);
  await onPhone(browser, tools);
}
