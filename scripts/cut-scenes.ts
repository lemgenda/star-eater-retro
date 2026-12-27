/**
 * Browser gate: the scenes at the start of a run and around a boss, in every
 * style. A scene covers the page, holds the game still and ends with a key or
 * its button; then the run goes on.
 */
import { join } from 'node:path';
import type { Page } from 'playwright';
import { endOpening } from './opening.ts';
import { declineSanta } from './santa-invitation.ts';
import { startCampaign } from './start-screen.ts';

interface SceneWindow extends Window {
  readonly __STAR_EATER_TEST__: {
    world(): { readonly run: { readonly playTime: number }; readonly flow: { readonly phase: string }; readonly bosses: { hp: number; readonly maxHp: number }[] } | null;
  };
}

export interface CutSceneTools {
  readonly shots: string;
  readonly origin: string;
  readonly audit: (page: Page, label: string) => Promise<void>;
  readonly check: (condition: boolean, message: string) => void;
  readonly choose: (page: Page, style: SceneStyle) => Promise<void>;
}

export const SCENE_STYLES = ['retro', 'modern', 'futuristic'] as const;
export type SceneStyle = (typeof SCENE_STYLES)[number];

/** Longer than the time in which a press does not skip yet. */
const LOOK_MS = 900;

/** Wait for the next scene, look at it and see that the game stands still behind it. */
async function look(page: Page, style: SceneStyle, name: string, label: string, tools: CutSceneTools): Promise<void> {
  const where = `${label} ${style} ${name}`;
  const picture = style === 'futuristic' ? 'video' : 'canvas';
  const shown = await page.waitForSelector(`#scene:not([hidden]) ${picture}`, { timeout: 15_000 }).then(() => true, () => false);
  tools.check(shown, `${where}: the scene did not show`);
  const time = (): Promise<number> => page.evaluate(() => (window as unknown as SceneWindow).__STAR_EATER_TEST__.world()?.run.playTime ?? 0);
  const before = await time();
  await page.waitForTimeout(LOOK_MS);
  tools.check(await time() === before, `${where}: the game went on behind the scene`);
  if (style === 'futuristic') tools.check(await page.evaluate(() => (document.querySelector<HTMLVideoElement>('#scene video')?.currentTime ?? 0) > 0.3), `${where}: the film does not move`);
  tools.check(await page.evaluate(() => {
    const box = document.querySelector('#scene')?.getBoundingClientRect();
    const skip = document.querySelector('#scene-skip')?.getBoundingClientRect();
    const reached = skip === undefined ? null : document.elementFromPoint(skip.x + skip.width / 2, skip.y + skip.height / 2);
    return box?.width === innerWidth && box.height === innerHeight && reached?.id === 'scene-skip';
  }), `${where}: the scene does not cover the page, or its button is out of reach`);
  await page.screenshot({ path: join(tools.shots, `${where.replace(/\W+/gu, '-')}.png`) });
}

async function gone(page: Page, where: string, tools: CutSceneTools): Promise<void> {
  const hidden = await page.waitForSelector('#scene', { state: 'hidden', timeout: 3000 }).then(() => true, () => false);
  tools.check(hidden, `${where}: the scene did not end`);
}

export async function cutScenes(page: Page, style: SceneStyle, label: string, tools: CutSceneTools): Promise<void> {
  const where = `${label} ${style} scenes`;
  await page.goto(`${tools.origin}?invincible&level=15`, { waitUntil: 'networkidle' });
  await endOpening(page);
  await declineSanta(page);
  await page.waitForSelector('#dlg-intro[open]');
  await tools.choose(page, style);
  await startCampaign(page);
  await look(page, style, 'main intro', label, tools);
  await tools.audit(page, where);
  await page.keyboard.press('Escape');
  await gone(page, where, tools);

  await look(page, style, 'boss intro', label, tools);
  await page.click('#scene-skip');
  await gone(page, where, tools);

  await page.waitForFunction(() => (window as unknown as SceneWindow).__STAR_EATER_TEST__.world()?.flow.phase === 'bossFight');
  await page.evaluate(() => {
    for (const boss of (window as unknown as SceneWindow).__STAR_EATER_TEST__.world()?.bosses ?? []) boss.hp = boss.maxHp * 0.04;
  });
  await look(page, style, 'boss last stand', label, tools);
  await page.keyboard.press('Escape');
  await gone(page, where, tools);
  tools.check(!(await page.isVisible('#dlg-pause')), `${where}: the key that ends a scene also paused the game`);
  const time = await page.evaluate(() => (window as unknown as SceneWindow).__STAR_EATER_TEST__.world()?.run.playTime ?? 0);
  const goesOn = await page.waitForFunction((from) => ((window as unknown as SceneWindow).__STAR_EATER_TEST__.world()?.run.playTime ?? 0) > from, time, { timeout: 5000 }).then(() => true, () => false);
  tools.check(goesOn, `${where}: the run did not go on after the scene`);
}
