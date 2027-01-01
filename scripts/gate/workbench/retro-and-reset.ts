/**
 * The Retro ship, settings that survive a reload, and the reset.
 */
import { pressControl } from '../../sandbox-parts.ts';
import { reloadSandbox } from '../../sandbox-reload.ts';
import { problems, SHOTS } from '../evidence.ts';
import { expected, label, type Workbench } from './bench.ts';
import { join } from 'node:path';

export async function retroAndReset(bench: Workbench): Promise<void> {
  const { page, captureMobile, hidden, choose, setRange, check, centerSandboxShip, compareProductionFixture, resetSandboxPresentation } = bench;
  await resetSandboxPresentation();
  await choose('visualStyle', '8bit');
  check(await hidden('chassisPresetRow'), 'Retro 8-Bit must hide the 3D chassis preset.');
  check(!(await hidden('hullColorRow')) && !(await hidden('decalColorRow')), 'Retro 8-Bit must show hull and decal colours.');
  await page.keyboard.down('KeyW');
  await page.keyboard.down('AltLeft');
  await page.keyboard.down('Space');
  for (const rank of [1, 5, 10]) {
    await compareProductionFixture('retro', rank);
    await centerSandboxShip();
    await page.screenshot({ path: join(SHOTS, 'sandbox-retro-rank-' + String(rank) + '.png') });
  }
  await page.keyboard.up('Space');
  await page.keyboard.up('AltLeft');
  await page.keyboard.up('KeyW');
  await setRange('orientation', 'up');
  await page.screenshot({ path: join(SHOTS, 'sandbox-retro-8bit.png') });
  await captureMobile('sandbox-retro-8bit-mobile.png');
  await reloadSandbox(page);
  check((await page.locator('#visualStyle').inputValue()) === '8bit', 'visual style should persist after reload.');
  check((await page.locator('#orientation').inputValue()) === 'up', '8-Bit orientation should persist after reload.');
  await choose('visualStyle', '3d');
  for (const [preset, orientation] of Object.entries(expected)) {
    await choose('chassisPreset', preset);
    check((await page.locator('#orientation').inputValue()) === orientation, `${preset} orientation should remain isolated per preset.`);
    check((await page.locator('#shieldY').inputValue()) === (preset === 'hunter' ? '12' : '0'), `${preset} shield Y should remain isolated per preset.`);
    check((await page.locator('#shieldScale').inputValue()) === (preset === 'striker' ? '160' : '145'), `${preset} shield scale should remain isolated per preset.`);
    check(await page.locator('#showCrosshair').isChecked() === (preset === 'shadow'), `${preset} crosshair setting should remain isolated per preset.`);
  }
  const config = await page.evaluate(() => localStorage.getItem('star-eater-sandbox-preset-config-v1'));
  if (config === null) problems.push(`${label}: preset configuration was not saved to localStorage.`);
  else {
    await page.locator('#presetConfigInput').setInputFiles({ name: 'sandbox-config.json', mimeType: 'application/json', buffer: Buffer.from(config) });
    await page.waitForFunction(() => document.querySelector('#presetConfigStatus')?.textContent === 'Configuration imported');
    check((await page.locator('#chassisPreset').inputValue()) === 'thunder', 'import should restore the active chassis preset.');
  }
  await pressControl(page, 'resetPresetConfigBtn');
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#presetConfigStatus')?.textContent === 'Saved configuration reset');
  check((await page.locator('#visualStyle').inputValue()) === '8bit', 'reset should restore the configured Retro default.');
  check((await page.locator('#chassisPreset').inputValue()) === 'hunter', 'reset should restore the Hunter chassis preset.');
  check((await page.evaluate(() => localStorage.getItem('star-eater-sandbox-preset-config-v1'))) === null, 'reset should clear saved configuration.');
}
