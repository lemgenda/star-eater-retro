/**
 * Browser gate: the invitation to Santa Adventure, which every signed-in player
 * gets over the start screen while the event runs. A stand-in answers for the
 * server. Outside the season no invitation comes, and nothing is checked.
 */
import { join } from 'node:path';
import type { BrowserContext, Page } from 'playwright';
import type { SantaStatus } from '../shared/santa-contract.ts';
import { SANTA_2026, isSantaEventActive, nextSantaLivesResetAt, santaSkillAt } from '../shared/santa-season-2026.ts';
import { VISUAL_STYLE_IDS } from '../shared/visual-styles.ts';
import { misplaced } from './holo-windows.ts';
import type { StartScreenTools } from './start-screen.ts';

export async function serveSanta(context: BrowserContext): Promise<void> {
  await context.route('**/api/v1/santa', async (route) => {
    const status: SantaStatus = {
      lives: SANTA_2026.startLives,
      presents: 12,
      skill: santaSkillAt(Date.now()),
      started: true,
      livesResetAt: nextSantaLivesResetAt(),
      endsAt: SANTA_2026.endsAt,
      board: [{ rank: 1, name: 'BROWSERTEST', presents: 12, level: 80 }],
    };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(status) });
  });
}

/** Wait for the invitation and say "Not now". */
export async function declineSanta(page: Page): Promise<void> {
  if (!isSantaEventActive()) return;
  await page.waitForSelector('#dlg-santa[open]');
  await page.waitForFunction(() => document.querySelector<HTMLButtonElement>('#santa-modern')?.disabled === false);
  await page.click('#santa-later');
  await page.waitForSelector('#dlg-santa', { state: 'hidden' });
}

/** The invitation in every style, on a computer and on a phone. */
export async function lookAtSanta(page: Page, label: string, { shots, audit, check }: StartScreenTools): Promise<void> {
  if (!isSantaEventActive()) return;
  await page.waitForSelector('#dlg-santa[open]');
  for (const style of VISUAL_STYLE_IDS) {
    await page.evaluate((wanted) => {
      document.body.dataset['style'] = wanted;
    }, style);
    for (const [width, height] of [[1366, 768], [844, 390], [568, 320]] as const) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(250);
      const where = `${label} invitation ${style} ${String(width)}`;
      const lost = await misplaced(page, '#dlg-santa');
      check(lost.length === 0, `${where}: outside the window: ${lost.join(', ')}`);
      await page.screenshot({ path: join(shots, `${where.replace(/\W+/gu, '-')}.png`) });
      await audit(page, where);
    }
  }
  await page.setViewportSize({ width: 1366, height: 768 });
}
