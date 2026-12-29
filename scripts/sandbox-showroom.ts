/** Browser gate: the showroom draws every boss and every enemy in all three styles. */
import { join } from 'node:path';
import type { Page } from 'playwright';
import { VISUAL_STYLE_IDS } from '../shared/visual-styles.ts';

type Check = (condition: boolean, message: string) => void;
interface Showroom {
  readonly show: () => { readonly world: { readonly bosses: readonly unknown[]; readonly enemies: readonly unknown[]; readonly flow: { readonly phase: string } } };
  readonly run: (seconds: number) => void;
}

/** Shows `value` in the control `id`, as a person who picks it. */
async function pick(page: Page, id: string, value: string): Promise<void> {
  await page.locator(`#${id}`).selectOption(value);
}

export async function sandboxShowroom(page: Page, origin: string, shots: string, check: Check): Promise<void> {
  await page.goto(`${origin}/sandbox/showroom.html#who`, { waitUntil: 'load' });
  await page.waitForFunction(() => 'showroom' in window);
  const who = await page.locator('#show-who option').evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
  check(who.length === 21, `the showroom should offer 5 bosses and 16 enemies, not ${String(who.length)}.`);
  for (const style of VISUAL_STYLE_IDS) {
    await pick(page, 'show-style', style);
    await page.waitForFunction((wanted) => document.body.dataset['style'] === wanted, style);
    for (const id of who) {
      await pick(page, 'show-who', id);
      const shown = await page.evaluate(async () => {
        const { showroom } = window as unknown as { showroom: Showroom };
        showroom.run(4);
        // Two frames: the picture of what was run is drawn.
        await new Promise((done) => { requestAnimationFrame(() => { requestAnimationFrame(done); }); });
        const { world } = showroom.show();
        return { there: world.bosses.length + world.enemies.length, phase: world.flow.phase };
      });
      check(shown.there > 0 && shown.phase === (id.includes('.') ? 'active' : 'bossFight'), `${id} should be on show in ${style}: ${JSON.stringify(shown)}`);
      if (id === 'theMachine' || id === 'destroyer.pink') await page.screenshot({ path: join(shots, `showroom-${style}-${id}.png`) });
    }
  }
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(wide <= 0, `the showroom should not scroll sideways, but is ${String(wide)} px too wide.`);
}
