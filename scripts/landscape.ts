/** Browser gate: phones play sideways. The request to turn the device, and typing above the keyboard. */
import { join } from 'node:path';
import type { Page } from 'playwright';
import { declineSanta } from './santa-invitation.ts';
import type { StartScreenTools } from './start-screen.ts';

const STYLES = ['retro', 'modern', 'futuristic'] as const;
/** The room that a keyboard leaves on a sideways phone. */
const ABOVE_KEYBOARD = 150;

async function wear(page: Page, style: string): Promise<void> {
  await page.evaluate((wanted) => {
    document.body.dataset['style'] = wanted;
  }, style);
  await page.waitForTimeout(200);
}

/** `page` is an upright phone that shows the start screen. */
async function turnRequest(page: Page, label: string, { shots, audit, check }: StartScreenTools): Promise<void> {
  const asked = (): Promise<boolean> => page.locator('#dlg-turn').isVisible();
  check(await asked(), `${label}: an upright phone is not asked to turn`);
  for (const style of STYLES) {
    await wear(page, style);
    const where = `${label} turn request ${style}`;
    const covered = await page.evaluate(() => [...document.querySelectorAll('#dlg-turn > *')].some((part) => {
      const box = part.getBoundingClientRect();
      return box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight;
    }));
    check(!covered, `${where}: a part is out of sight`);
    await page.screenshot({ path: join(shots, `${where.replace(/\W+/gu, '-')}.png`) });
    await audit(page, where);
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForSelector('#dlg-turn', { state: 'hidden' });
  // The invitation has waited for the turn. A press also fills the screen, and such a window keeps its size.
  await declineSanta(page);
  await page.waitForTimeout(300);
  await page.evaluate(() => (document.fullscreenElement === null ? undefined : document.exitFullscreen()));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForSelector('#dlg-turn[open]');
  await page.tap('#turn-stay');
  await page.waitForSelector('#dlg-turn', { state: 'hidden' });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  check(!(await asked()), `${label}: a player who stays upright is asked again`);
}

/** Sideways, with the keyboard up: the field and the button of its form are in the room above it. */
async function typing(page: Page, label: string, { shots, check }: StartScreenTools): Promise<void> {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.evaluate((room) => {
    const view = window.visualViewport;
    if (view === null) throw new Error('No visual viewport');
    // Playwright has no keyboard on the screen.
    Object.defineProperty(view, 'height', { value: room });
    document.querySelector<HTMLDialogElement>('#dlg-account')?.showModal();
  }, ABOVE_KEYBOARD);
  for (const style of STYLES) {
    await wear(page, style);
    for (const field of ['login-email', 'login-password']) {
      await page.focus(`#${field}`);
      await page.waitForTimeout(200);
      const seen = await page.evaluate((room) => ['#login-email', '#login-password', '#login-forgot', '#login-form [type="submit"]'].filter((selector) => {
        const node = document.querySelector(selector);
        const box = node?.getBoundingClientRect();
        return node?.checkVisibility() === true && box !== undefined && node.closest('.holo-row:not(.is-typing)') === null && box.top >= 0 && box.bottom <= room;
      }), ABOVE_KEYBOARD);
      const where = `${label} typing ${field} ${style}`;
      check(seen.join() === `#${field},#login-form [type="submit"]`, `${where}: above the keyboard stand ${seen.join()}`);
      await page.screenshot({ path: join(shots, `${where.replace(/\W+/gu, '-')}.png`) });
    }
    // "Next" on the keyboard, and Sign in with the password still empty, both lead to the password.
    for (const way of ['next', 'send'] as const) {
      await page.fill('#login-email', 'pilot@example.com');
      await page.waitForTimeout(200);
      if (way === 'next') await page.keyboard.press('Tab');
      else await page.tap('#login-form [type="submit"]');
      const reached = await page.waitForSelector('#login-password:focus', { timeout: 3000 }).then(() => true, () => false);
      check(reached, `${label} typing ${style}: ${way} does not reach the password`);
    }
  }
}

export async function landscape(page: Page, label: string, tools: StartScreenTools): Promise<void> {
  await turnRequest(page, label, tools);
  await typing(page, label, tools);
}
