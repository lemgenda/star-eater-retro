/**
 * The HUD and the background of the game inside the workbench.
 */
import { SHOTS } from '../evidence.ts';
import { join } from 'node:path';
import type { Page } from 'playwright';

/** The HUD and the background of the game, shown in frames over and under the canvas of the sandbox. */
export async function stageOfTheGame(page: Page, check: (condition: boolean, message: string) => void): Promise<void> {
  const set = (values: Record<string, string | boolean>): Promise<void> => page.evaluate((all) => {
    for (const [id, value] of Object.entries(all)) {
      const control = document.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`);
      if (control === null) throw new Error(`The sandbox has no #${id}`);
      if (control instanceof HTMLInputElement && typeof value === 'boolean') control.checked = value;
      else control.value = String(value);
      control.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, values);
  const hud = page.frameLocator('#stage-hud');
  const background = page.frameLocator('#stage-background');
  for (const [option, style] of [['8bit', 'retro'], ['2d', 'modern'], ['3d', 'futuristic']] as const) {
    for (const mode of ['campaign', 'endless'] as const) {
      await set({ visualStyle: option, showBackground: true, hudMode: mode, hudMission: 'hunt', hudStarTimers: true, hudBoss: mode === 'campaign' });
      await hud.locator(`body[data-style="${style}"]`).waitFor({ timeout: 15000 });
      await background.locator(`body[data-style="${style}"] .starfield`).waitFor({ state: 'attached', timeout: 15000 });
      await hud.locator('#mission').waitFor({ state: mode === 'endless' ? 'visible' : 'hidden', timeout: 15000 });
      const score = await hud.locator('#hud-score').textContent();
      check(score?.trim() === '1250', `the ${style} HUD of the game should show the score of the sandbox in ${mode}, but shows "${score ?? ''}".`);
      await page.screenshot({ path: join(SHOTS, `sandbox-hud-${style}-${mode}.png`) });
    }
  }
  await set({ showBackground: false, hudMode: 'off' });
  // The sandbox hides them with its next frame.
  for (const id of ['stage-hud', 'stage-background']) await page.locator(`#${id}`).waitFor({ state: 'hidden', timeout: 15000 });
}
