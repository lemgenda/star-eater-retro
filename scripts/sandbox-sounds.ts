/** Browser gate: the listening page of the sandbox plays every sound of the game. */
import { join } from 'node:path';
import type { Page } from 'playwright';
import { LOOP_IDS, SOUND_IDS } from '../js/modules/config/schemas.ts';

type Check = (condition: boolean, message: string) => void;

export async function sandboxSounds(page: Page, shots: string, check: Check): Promise<void> {
  const names = page.locator('[data-sound]');
  await names.first().waitFor({ state: 'attached' });
  const all = SOUND_IDS.length + LOOP_IDS.length;
  check(await names.count() === all, `the listening page should offer all ${String(all)} sounds.`);
  // A sound that cannot be computed or played throws, which the watch on the page reports.
  await names.evaluateAll((buttons) => { for (const button of buttons) (button as HTMLButtonElement).click(); });
  check(await page.locator('[data-sound][aria-pressed="true"]').count() === LOOP_IDS.length, 'a sound that goes on should show that it plays.');
  await page.screenshot({ path: join(shots, 'sandbox-sounds.png'), fullPage: true });
  await page.locator('#sounds-stop').click();
  check(await page.locator('[aria-pressed="true"]').count() === 0, 'Stop all should end every sound that goes on.');
  await page.evaluate(() => { window.location.hash = 'weapons'; });
  await page.getByRole('checkbox', { name: 'Change: StarBlaster shot' }).check();
  check((await page.locator('#sounds-wishes').inputValue()).includes('player-blaster'), 'a marked sound should stand in the list.');
  await page.setViewportSize({ width: 390, height: 844 });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(wide <= 0, `the listening page should not scroll sideways on a phone, but is ${String(wide)} px too wide.`);
  await page.setViewportSize({ width: 1280, height: 720 });
}
