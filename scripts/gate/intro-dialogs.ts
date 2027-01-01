/**
 * The windows that open from the start screen, in one style.
 */
import { eachPage, misplaced } from '../holo-windows.ts';
import { problems } from './evidence.ts';
import { audit, type CheckedStyle, opened, styled } from './page-checks.ts';
import type { Page } from 'playwright';

export const INTRO_DIALOGS = [
  ['#intro-rules', '#dlg-rules'],
  ['#intro-scores', '#dlg-scores'],
  ['#intro-settings', '#dlg-settings'],
  ['#intro-profile', '#dlg-profile'],
] as const;

/** The hangar: a part stops the ship and opens its card; Escape closes the card first. */
async function hangarBay(page: Page, label: string, style: CheckedStyle): Promise<void> {
  await page.click('#bay-part-lasers');
  const shown = await page.waitForSelector('#bay-bubble:not([hidden])', { timeout: 10_000 }).then(() => true, () => false);
  if (!shown) problems.push(`${label}: a part of the hangar opened no information`);
  if (style === 'futuristic' && !(await page.evaluate(() => document.querySelector<HTMLVideoElement>('.bay-ship')?.paused))) problems.push(`${label}: the ship still turns behind the information`);
  await audit(page, `${label} ${style} #dlg-bay with a card`);
  await page.keyboard.press('Escape');
  if (await page.isVisible('#bay-bubble')) problems.push(`${label}: Escape left the information open`);
  if (!(await opened(page, '#dlg-bay'))) problems.push(`${label}: Escape closed the hangar with the information`);
}

/** Opens each intro dialog in turn on the axe page, auditing and checking it in `style`. */
export async function dialogsIn(page: Page, label: string, style: CheckedStyle): Promise<void> {
  // Opening the profile applies the saved style, so the mocked profile gets it too.
  await page.evaluate(async (s) => {
    await fetch('/api/v1/me/profile', { method: 'PATCH', body: JSON.stringify({ visualStyle: s }) });
    document.body.dataset['style'] = s;
  }, style);
  await styled(page, label, '#dlg-intro', style);
  for (const [button, dialog] of INTRO_DIALOGS) {
    await page.click(button);
    if (await opened(page, dialog)) {
      await eachPage(page, dialog, async (name) => {
        const where = `${label} ${style} ${dialog} ${name}`;
        await audit(page, where);
        await styled(page, label, dialog, style, name);
        for (const part of await misplaced(page, dialog)) problems.push(`${where}: outside the window: ${part}`);
      });
    }
    await page.keyboard.press('Escape');
    await opened(page, '#dlg-intro');
  }
  await page.click('#intro-hangar');
  if (await opened(page, '#dlg-bay')) {
    await audit(page, `${label} ${style} #dlg-bay`);
    await styled(page, label, '#dlg-bay', style);
    await hangarBay(page, label, style);
  } else problems.push(`${label} ${style}: the hangar did not open`);
  await page.keyboard.press('Escape');
  await opened(page, '#dlg-intro');
  // The notices of a phone held upright and of an untested device, with every button in use.
  for (const notice of ['#dlg-turn', '#dlg-device']) {
    await page.evaluate((selector) => {
      const dialog = document.querySelector<HTMLDialogElement>(selector);
      for (const button of dialog?.querySelectorAll('button') ?? []) {
        button.hidden = false;
        button.disabled = false;
      }
      dialog?.showModal();
    }, notice);
    await audit(page, `${label} ${style} ${notice}`);
    await page.evaluate((selector) => {
      document.querySelector<HTMLDialogElement>(selector)?.close();
    }, notice);
  }
}
