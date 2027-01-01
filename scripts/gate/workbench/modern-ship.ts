/**
 * The Modern ship: its drawing, colours and designs.
 */
import { MODERN_SHIP_DESIGN_IDS } from '../../../shared/ship-designs.ts';
import { showControl } from '../../sandbox-parts.ts';
import { SHOTS } from '../evidence.ts';
import type { Workbench } from './bench.ts';
import { join } from 'node:path';

export async function modernShip(bench: Workbench): Promise<void> {
  const { page, captureMobile, hidden, choose, check, centerSandboxShip, compareProductionFixture, resetSandboxPresentation } = bench;
  await resetSandboxPresentation();
  await choose('visualStyle', '2d');
  // The Futuristic default intentionally has decals disabled. Enable them
  // explicitly before testing independent Modern hull/decal colour editing.
  await showControl(page, 'decalNone');
  await page.locator('#decalNone').uncheck();
  check(await hidden('chassisPresetRow'), 'Modern 2D must hide the 3D chassis preset.');
  check(!(await hidden('hullColorRow')) && !(await hidden('decalColorRow')), 'Modern 2D must show hull and decal colours.');
  // Inspect the live SVG output rather than relying only on the unit-tested
  // SVG builder. Exercise rank, independent colours, and rapid decal toggles.
  const readModernSvg = async (): Promise<{ wings: string; markup: string }> => page.locator('#svg-rig > svg').evaluate((svg) => ({
    wings: svg.querySelector('[data-part="hull"] g g')?.getAttribute('transform') ?? '',
    markup: svg.outerHTML,
  }));
  await showControl(page, 'hullColor');
  await page.locator('#hullColor').fill('#112233');
  await showControl(page, 'decalColor');
  await page.locator('#decalColor').fill('#445566');
  await page.keyboard.down('KeyW');
  await page.keyboard.down('AltLeft');
  await page.keyboard.down('Space');
  await compareProductionFixture('modern', 1);
  await page.waitForFunction(() => document.querySelector('#svg-rig [data-part="hull"] g g')?.getAttribute('transform')?.includes('scale(0.620)') === true);
  let modernSvg = await readModernSvg();
  check(modernSvg.wings.includes('scale(0.620)'), 'Modern rank 1 should render the smallest wings.');
  check(modernSvg.markup.includes('#112233') && modernSvg.markup.includes('#445566'), 'Modern SVG should apply independent hull and decal colours.');
  await centerSandboxShip();
  await page.screenshot({ path: join(SHOTS, 'sandbox-modern-rank-1.png') });
  await compareProductionFixture('modern', 5);
  await centerSandboxShip();
  await page.screenshot({ path: join(SHOTS, 'sandbox-modern-rank-5.png') });
  await showControl(page, 'hullColor');
  await page.locator('#hullColor').fill('#223344');
  await showControl(page, 'decalColor');
  await page.locator('#decalColor').fill('#667788');
  await compareProductionFixture('modern', 10);
  await page.waitForFunction(() => document.querySelector('#svg-rig [data-part="hull"] g g')?.getAttribute('transform')?.includes('scale(1.000)') === true);
  modernSvg = await readModernSvg();
  check(modernSvg.wings.includes('scale(1.000)'), 'Modern rank 10 should render the full wings.');
  check(modernSvg.markup.includes('#223344') && modernSvg.markup.includes('#667788'), 'Rapid hull/decal colour changes should update the live SVG.');
  await centerSandboxShip();
  await page.screenshot({ path: join(SHOTS, 'sandbox-modern-rank-10.png') });
  await page.keyboard.up('Space');
  await page.keyboard.up('AltLeft');
  await page.keyboard.up('KeyW');
  await showControl(page, 'decalNone');
  await page.locator('#decalNone').check();
  await page.waitForFunction(() => {
    const markup = document.querySelector('#svg-rig svg')?.outerHTML ?? '';
    return markup.includes('#223344') && !markup.includes('#667788');
  });
  modernSvg = await readModernSvg();
  check(modernSvg.markup.includes('#223344') && !modernSvg.markup.includes('#667788'), 'Decal-off mode must remove the previous decal colour from live SVG artwork.');
  await page.screenshot({ path: join(SHOTS, 'sandbox-modern-decal-off.png') });
  await showControl(page, 'decalNone');
  await page.locator('#decalNone').uncheck();
  await showControl(page, 'decalColor');
  await page.locator('#decalColor').fill('#aabbcc');
  await page.waitForFunction(() => document.querySelector('#svg-rig svg')?.outerHTML.includes('#aabbcc') === true);
  modernSvg = await readModernSvg();
  check(modernSvg.markup.includes('#aabbcc') && !modernSvg.markup.includes('#667788'), 'Re-enabling decals should use the new colour, not stale artwork.');
  await page.screenshot({ path: join(SHOTS, 'sandbox-modern-2d.png') });
  await captureMobile('sandbox-modern-2d-mobile.png');
  check(!(await hidden('modernDesignRow')), 'Modern 2D must offer its ships.');
  for (const design of MODERN_SHIP_DESIGN_IDS) {
    await choose('modernDesign', design);
    await page.waitForFunction((id) => document.querySelector(`#svg-rig [data-ship-art="${id}"]`) !== null, design);
    await page.screenshot({ path: join(SHOTS, `sandbox-modern-${design}.png`) });
  }
  // Production PlayerPainter uses the seasonal Santa SVG for the Modern hull.
  // The sandbox must retain the selected chassis and show the same artwork.
  await page.locator('#chassisPreset').evaluate((element) => {
    const control = element as HTMLSelectElement;
    control.value = 'santa';
    control.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForFunction(() => document.querySelector('#svg-rig [data-ship-art="santa"] path') !== null);
  check(await page.locator('#svg-rig [data-ship-art]').count() === 1, 'Modern Santa should not fall back to a Modern hull while available.');
  await page.screenshot({ path: join(SHOTS, 'sandbox-modern-santa.png') });
}
