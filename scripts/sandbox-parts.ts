/** Browser gate: opens the part of a sandbox page that holds a control, and walks the round menu as a person would. */
import type { Page } from 'playwright';

/** Shows the part with a control, by its address. */
export async function showControl(page: Page, id: string): Promise<void> {
  const control = page.locator(`#${id}`);
  await control.evaluate((element) => {
    const part = element.closest<HTMLElement>('[data-part]');
    if (part?.hidden === true) window.location.hash = part.dataset['part'] ?? '';
  });
  await page.waitForFunction((wanted) => document.getElementById(wanted)?.closest('[data-part][hidden]') === null, id);
}

/** Presses a button in a part of a page. */
export async function pressControl(page: Page, id: string): Promise<void> {
  await showControl(page, id);
  await page.locator(`#${id}`).click();
}

/** Opens a part through the round menu; its page must be told when it is not the one on show. */
export async function throughMenu(page: Page, area: string, part: string): Promise<void> {
  await page.getByRole('button', { name: 'Open the menu' }).click();
  await page.getByRole('button', { name: area, exact: true }).click();
  await page.getByRole('link', { name: part, exact: true }).click();
}
