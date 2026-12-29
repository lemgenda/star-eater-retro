/** Browser gate: opens the tab of the ship page that holds a control, as a person would. */
import type { Page } from 'playwright';

export async function showControl(page: Page, id: string): Promise<void> {
  const tab = await page.locator(`#${id}`).evaluate((control) => control.closest('[role="tabpanel"]')?.getAttribute('aria-labelledby') ?? null);
  if (tab !== null) await page.locator(`#${tab}`).click();
}

/** Presses a button of the ship page. */
export async function pressControl(page: Page, id: string): Promise<void> {
  await showControl(page, id);
  await page.locator(`#${id}`).click();
}
