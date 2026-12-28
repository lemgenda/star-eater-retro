/**
 * An iPhone held sideways: its camera covers a strip at the side. The windows
 * as wide as the screen and the hangar keep their controls beside it.
 */
import { declineSanta } from './santa-invitation.ts';
import type { BrowserContext, Page } from 'playwright';

/** An iPhone 17 Pro in Safari, in CSS pixels. */
export const CAMERA_SCREEN = { width: 874, height: 338 };
const STRIP = 62;

/** What the camera covers of the controls and the words in `inside`. */
const covered = (page: Page, inside: string): Promise<string[]> =>
  page.evaluate(({ selector, strip }) => {
    const root = document.querySelector(selector);
    if (root === null) return [`${selector} is missing`];
    return [...root.querySelectorAll<HTMLElement>('button, input, select, a, h2, label')].flatMap((element) => {
      const box = element.getBoundingClientRect();
      if (box.width <= 1 || !element.checkVisibility({ visibilityProperty: true })) return [];
      return box.left < strip - 1 || box.right > window.innerWidth - strip + 1
        ? [`the camera covers ${element.id === '' ? element.className : element.id} in ${selector}`]
        : [];
    });
  }, { selector: inside, strip: STRIP });

/** The faults found, in words. The player of `context` is signed in: a guest has no hangar. */
export async function checkCameraCutout(context: BrowserContext, url: string): Promise<string[]> {
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: STRIP, right: STRIP } });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('#dlg-intro[open]');
  // Shown once the account is known.
  await page.waitForSelector('#intro-profile', { state: 'visible' });
  await declineSanta(page);
  const faults: string[] = [];
  for (const style of ['retro', 'modern', 'futuristic']) {
    await page.evaluate((id) => {
      document.body.dataset['style'] = id;
    }, style);
    // A change of style puts every window in its place again: the sheet comes after it.
    await page.evaluate(() => {
      const account = document.querySelector<HTMLDialogElement>('#dlg-account');
      account?.showModal();
      account?.removeAttribute('style');
      account?.setAttribute('data-view', 'sheet');
    });
    faults.push(...(await covered(page, '#dlg-account')).map((fault) => `${style}: ${fault}`));
    await page.evaluate(() => {
      document.querySelector<HTMLDialogElement>('#dlg-account')?.close();
      document.querySelector<HTMLElement>('#intro-hangar')?.click();
    });
    await page.waitForSelector('.hangar-bay[open]');
    faults.push(...(await covered(page, '.hangar-bay')).map((fault) => `${style}: ${fault}`));
    await page.locator('.bay-close').click();
    await page.waitForSelector('.hangar-bay[open]', { state: 'hidden' });
  }
  return faults;
}
