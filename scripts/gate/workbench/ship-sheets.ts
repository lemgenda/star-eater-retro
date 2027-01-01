/**
 * Every design of a ship has its picture, older names still open, and a failed picture is
 * loaded again.
 */
import { reloadSandbox } from '../../sandbox-reload.ts';
import { problems, SHOTS } from '../evidence.ts';
import { expectedAliases, expectedDesigns, label, type Workbench } from './bench.ts';
import { join } from 'node:path';

export async function shipSheets(bench: Workbench): Promise<void> {
  const { page, waitForActiveSheets, choose, check, centerSandboxShip, compareProductionFixture, resetSandboxPresentation } = bench;
  await page.waitForFunction(() => document.querySelectorAll('#file-list .file-row').length === 10, { timeout: 30000 });
  await page.waitForFunction(() => {
    const state = window as unknown as { __sandboxCometFirstLoadFailed?: boolean; __sandboxFrameCount?: number };
    return state.__sandboxCometFirstLoadFailed === true && (state.__sandboxFrameCount ?? 0) >= 3;
  }, null, { timeout: 10000 });
  await page.waitForFunction(() => (window as unknown as { __sandboxCometLoadAttempts?: number }).__sandboxCometLoadAttempts === 2, null, { timeout: 10000 });
  const designAssets: { designs: string[]; sheets: Record<string, string>; assets: { file: string; ok: boolean }[]; error: string | null } = await page.evaluate(async () => {
    const response = await fetch('/data/ship-appearance.json');
    if (!response.ok) return { designs: [], sheets: {}, assets: [], error: `appearance config returned ${String(response.status)}` };
    const config = await response.json() as { futuristic?: { sheets?: Record<string, string> } };
    const sheets = config.futuristic?.sheets ?? {};
    const assets = await Promise.all([...new Set(Object.values(sheets))].map(async (file) => ({
      file,
      ok: (await fetch(`/assets/images/styles/futuristic/ships/${file}`)).ok,
    })));
    return { designs: Object.keys(sheets), sheets, assets, error: null };
  });
  if (!expectedDesigns.every((design) => designAssets.designs.includes(design))) problems.push(`${label}: the production appearance map should expose all fourteen Futuristic design IDs.`);
  if (designAssets.designs.length !== expectedDesigns.length) problems.push(`${label}: the production appearance map should contain exactly fourteen Futuristic design IDs.`);
  if (designAssets.assets.length !== 10 || !designAssets.assets.every((asset) => asset.ok)) problems.push(`${label}: all ten canonical Futuristic sheet assets should be served for the fourteen design IDs.`);
  if (designAssets.error !== null) problems.push(`${label}: ${designAssets.error}`);
  const canonicalFiles: Record<string, string> = { comet: 'player/comet_topdown.webp', hunter: 'player/hunter_topdown.webp', shadow: 'player/shadow_topdown.webp', striker: 'player/striker_topdown.webp', thunder: 'player/thunder_topdown.webp' };
  for (const [alias, canonical] of Object.entries(expectedAliases)) {
    if (designAssets.sheets[alias] !== canonicalFiles[canonical]) problems.push(`${label}: Futuristic alias ${alias} must resolve to ${canonical} (${canonicalFiles[canonical]}).`);
  }
  // The browser gate validates every canonical preset in the dedicated
  // preset loop below. Do not pre-process all five sheets here: the sandbox
  // intentionally processes bundled sheets sequentially, and duplicating
  // that work before the alias import assertions can starve the test's
  // readiness window without adding coverage.
  await page.locator('#visualStyle').evaluate((element) => {
    const control = element as HTMLSelectElement;
    control.value = '3d';
    control.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.locator('#chassisPreset').evaluate((element) => {
    const control = element as HTMLSelectElement;
    control.value = 'hunter';
    control.dispatchEvent(new Event('change', { bubbles: true }));
  });
  // Exercise the workbench-config import path for each legacy design ID.
  // The production appearance schema uses defaults.futuristicDesign; the
  // sandbox workbench importer instead reads chassisPreset and assignments.
  const originalWorkbenchConfig = await page.evaluate(() => localStorage.getItem('star-eater-sandbox-preset-config-v1'));
  const workbenchConfig = JSON.parse(originalWorkbenchConfig ?? 'null') as { chassisPreset: string; visualStyle: string; assignments: Record<string, { top: string | null }> };
  // These imports test only legacy-ID normalization. Keep assignments empty
  // so each import does not restart expensive image processing for all five
  // bundled sheets. Restore the original persisted config and reload after
  // the alias checks so the rendering assertions start from real assignments.
  workbenchConfig.assignments = Object.fromEntries(
    Object.keys(workbenchConfig.assignments).map((preset) => [preset, { top: null }]),
  );
  for (const [alias, canonical] of Object.entries(expectedAliases)) {
    workbenchConfig.chassisPreset = alias;
    workbenchConfig.visualStyle = '3d';
    await page.locator('#presetConfigInput').setInputFiles({
      name: `legacy-${alias}.json`,
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(workbenchConfig)),
    });
    await page.waitForFunction(() => document.querySelector('#presetConfigStatus')?.textContent === 'Configuration imported', { timeout: 5000 });
    const selected = await page.locator('#chassisPreset').inputValue();
    if (selected !== canonical) problems.push(`${label}: importing legacy design ${alias} should select canonical preset ${canonical}, received ${selected}.`);
  }
  await page.evaluate((config) => {
    if (config === null) localStorage.removeItem('star-eater-sandbox-preset-config-v1');
    else localStorage.setItem('star-eater-sandbox-preset-config-v1', config);
  }, originalWorkbenchConfig);
  await reloadSandbox(page);
  // Style and chassis controls live in the first accordion. Open it before
  // selecting Futuristic so Playwright interacts with visible controls.
  // The game default is configured as Retro. Select Futuristic explicitly
  // before testing its chassis and colour-control visibility contract.
  await choose('visualStyle', '3d');
  await waitForActiveSheets('hunter');
  // The Comet sheet intentionally failed its first browser image load above.
  // Selecting it now proves the bounded retry delivered a processed sheet,
  // rather than merely leaving a filename row in the mapper.
  await choose('chassisPreset', 'comet');
  await waitForActiveSheets('comet');
  const recoveredSheetAnimation = await page.evaluate(() => {
    const state = window as unknown as { __sandboxFrameCount?: number; __sandboxSheetDrawCount?: number };
    return { frames: state.__sandboxFrameCount ?? 0, draws: state.__sandboxSheetDrawCount ?? 0 };
  });
  check(recoveredSheetAnimation.draws > 0, 'a retried Futuristic sheet should reach the live canvas renderer.');
  await page.waitForFunction((previous) => {
    const state = window as unknown as { __sandboxFrameCount?: number; __sandboxSheetDrawCount?: number };
    return (state.__sandboxFrameCount ?? 0) >= previous.frames + 5
      && (state.__sandboxSheetDrawCount ?? 0) > previous.draws;
  }, recoveredSheetAnimation, { timeout: 5000 });
  await choose('chassisPreset', 'hunter');
  await waitForActiveSheets('hunter');
  await resetSandboxPresentation();
  // Match production progression, mounts and live animation states in the
  // sandbox's independently adapted presentation model.
  await page.keyboard.down('KeyW');
  await page.keyboard.down('AltLeft');
  await page.keyboard.down('Space');
  for (const rank of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    await compareProductionFixture('futuristic', rank);
    await centerSandboxShip();
    await page.screenshot({ path: join(SHOTS, 'sandbox-futuristic-rank-' + String(rank) + '.png') });
  }
  await page.keyboard.up('Space');
  await page.keyboard.up('AltLeft');
  await page.keyboard.up('KeyW');
}
