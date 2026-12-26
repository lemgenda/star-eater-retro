/** Browser gate: what goes out of the ship sandbox comes back in, pictures of the user too. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright';
import { reloadSandbox } from './sandbox-reload.ts';

const STORAGE_KEY = 'star-eater-sandbox-preset-config-v1';
const OWN = 'gate_topdown.webp';

interface Session {
  readonly assignments: Record<string, { readonly top: string; readonly own?: boolean }>;
  readonly partLayouts: Record<string, { readonly order: readonly string[]; readonly offsets: Record<string, { readonly x: number }> }>;
}

/** Starts from the settings of the game and leaves the sandbox with them. */
export async function sandboxRoundTrip(page: Page, root: string, check: (condition: boolean, message: string) => void): Promise<void> {
  const choose = async (id: string, value: string): Promise<void> => {
    await page.locator(`#${id}`).evaluate((element, next) => {
      const control = element as HTMLSelectElement | HTMLInputElement;
      control.value = next;
      control.dispatchEvent(new Event('input', { bubbles: true }));
      control.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
  };
  const session = async (): Promise<Session> => JSON.parse(await page.evaluate((key) => localStorage.getItem(key) ?? 'null', STORAGE_KEY)) as Session;
  const giveJson = async (config: object, status: string): Promise<void> => {
    await page.locator('#presetConfigInput').setInputFiles({ name: 'config.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(config)) });
    await page.waitForFunction((text) => document.querySelector('#presetConfigStatus')?.textContent === text, status, { timeout: 5000 });
  };
  const giveOwnPicture = async (): Promise<void> => {
    await page.locator('#presetConfigInput').setInputFiles({ name: OWN, mimeType: 'image/webp', buffer: readFileSync(join(root, 'assets/images/styles/futuristic/ships/player/shadow_topdown.webp')) });
    await page.waitForFunction((name) => document.querySelector('#file-list .mini-btn.active')?.previousElementSibling?.textContent === `player/${name}`, OWN, { timeout: 20000 });
  };
  const asksFor = (): Promise<string> => page.locator('#missingSheets').evaluate((element) => ((element as HTMLElement).hidden ? '' : element.textContent));
  const appearance = JSON.parse(readFileSync(join(root, 'data/ship-appearance.json'), 'utf8')) as object;
  await giveJson(appearance, 'Production appearance settings imported');

  await choose('hullColor', '#112233');
  await choose('visualStyle', '3d');
  await choose('chassisPreset', 'striker');
  check(await page.locator('#hullColor').inputValue() === '#112233', 'choosing a Futuristic design must leave the colours of the drawn ships alone.');
  // In one go, before a frame is drawn: the change must reach the new ship on a slow computer too.
  await page.evaluate(() => {
    const change = (id: string, value: string, kind: string): void => {
      const control = document.getElementById(id) as HTMLSelectElement | HTMLInputElement;
      control.value = value;
      control.dispatchEvent(new Event(kind, { bubbles: true }));
    };
    change('chassisPreset', 'comet', 'change');
    change('chassisPreset', 'striker', 'change');
    change('part-engine-x', '-0.1', 'input');
  });
  await page.locator('#part-hull-front').evaluate((button) => { (button as HTMLButtonElement).click(); });
  await giveOwnPicture();
  const exported = await session();
  check(exported.partLayouts['striker']?.offsets['engine']?.x === -0.1 && exported.partLayouts['striker'].order[3] === 'hull', 'moved parts should be kept for the ship on show.');
  check(exported.assignments['striker']?.top === `player/${OWN}` && exported.assignments['striker'].own === true, 'a picture of the user should be kept by name for the design on show.');

  await reloadSandbox(page);
  check((await asksFor()).includes(`${OWN} (Striker)`), 'after a reload the sandbox should ask for the picture of the user again.');
  await giveJson(appearance, 'Production appearance settings imported');
  check(await asksFor() === '', 'nothing should be asked for when every design has its picture.');
  check((await session()).partLayouts['striker']?.order[2] === 'hull', 'the settings of the game should put the parts back.');
  await giveJson(exported, 'Configuration imported');
  check(JSON.stringify((await session()).partLayouts) === JSON.stringify(exported.partLayouts), 'moved parts should come back with an import.');
  check((await asksFor()).includes(`${OWN} (Striker)`), 'after an import the sandbox should ask for the picture of the user again.');
  await giveOwnPicture();
  check(await asksFor() === '', 'the question should go once the picture is given.');
  check(JSON.stringify((await session()).assignments) === JSON.stringify(exported.assignments), 'the picture should go back to its own design and no other.');
  await giveJson(appearance, 'Production appearance settings imported');
}
