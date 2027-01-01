/**
 * The look of a ship survives saving, loading and a reload. Answers with a way back to
 * the look it began with.
 */
import { pressControl } from '../../sandbox-parts.ts';
import { reloadSandbox } from '../../sandbox-reload.ts';
import { root } from '../evidence.ts';
import { expectedDesigns, type Workbench } from './bench.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export async function appearanceFiles(bench: Workbench): Promise<() => Promise<void>> {
  const { page, setRange, check } = bench;
  // Production-schema export must satisfy the shared schema, including the
  // required per-design shield orientation, and survive import/export intact.
  const exportGameAppearance = async (): Promise<Record<string, unknown>> => {
    // Export controls are inside the mapper accordion. Earlier rendering
    // checks switch among accordions, so reopen it before every export.
    await page.locator('#presetConfigStatus').evaluate((element) => { element.textContent = ''; });
    // Capture the Blob at its creation point instead of depending on
    // Chromium's download event delivery for a synthetic anchor click.
    // The export handler still runs normally and produces the real JSON Blob.
    await page.evaluate(() => {
      const target = window as typeof window & { __lastAppearanceExportBlob?: Blob; __captureAppearanceExport?: boolean };
      if (!target.__captureAppearanceExport) {
        const createObjectURL = URL.createObjectURL.bind(URL);
        URL.createObjectURL = (object) => {
          if (object instanceof Blob) target.__lastAppearanceExportBlob = object;
          return createObjectURL(object);
        };
        target.__captureAppearanceExport = true;
      }
      delete target.__lastAppearanceExportBlob;
    });
    await pressControl(page, 'exportGameAppearanceConfigBtn');
    await page.waitForFunction(() => {
      const status = document.querySelector('#presetConfigStatus')?.textContent ?? '';
      const target = window as typeof window & { __lastAppearanceExportBlob?: Blob };
      return status.length > 0 && target.__lastAppearanceExportBlob instanceof Blob;
    }, null, { timeout: 10000 });
    const status = await page.locator('#presetConfigStatus').textContent();
    if (!status?.startsWith('Game appearance settings saved')) {
      throw new Error(`Game appearance export failed: ${status ?? 'no export status was reported'}`);
    }
    const json = await page.evaluate(async () => {
      const target = window as typeof window & { __lastAppearanceExportBlob?: Blob };
      if (!(target.__lastAppearanceExportBlob instanceof Blob)) throw new Error('Appearance export did not create a JSON Blob.');
      return target.__lastAppearanceExportBlob.text();
    });
    return JSON.parse(json) as Record<string, unknown>;
  };
  const exportWorkbenchConfig = async (): Promise<Record<string, unknown>> => {
    await page.evaluate(() => {
      const target = window as typeof window & { __lastAppearanceExportBlob?: Blob; __captureAppearanceExport?: boolean };
      if (!target.__captureAppearanceExport) {
        const createObjectURL = URL.createObjectURL.bind(URL);
        URL.createObjectURL = (object) => {
          if (object instanceof Blob) target.__lastAppearanceExportBlob = object;
          return createObjectURL(object);
        };
        target.__captureAppearanceExport = true;
      }
      delete target.__lastAppearanceExportBlob;
    });
    await pressControl(page, 'exportPresetConfigBtn');
    await page.waitForFunction(() => {
      const target = window as typeof window & { __lastAppearanceExportBlob?: Blob };
      return target.__lastAppearanceExportBlob instanceof Blob;
    }, null, { timeout: 10000 });
    const json = await page.evaluate(async () => {
      const target = window as typeof window & { __lastAppearanceExportBlob?: Blob };
      if (!(target.__lastAppearanceExportBlob instanceof Blob)) throw new Error('Workbench export did not create a JSON Blob.');
      return target.__lastAppearanceExportBlob.text();
    });
    return JSON.parse(json) as Record<string, unknown>;
  };
  const importWorkbenchConfig = async (config: object, filename: string): Promise<void> => {
    await page.locator('#presetConfigInput').setInputFiles({
      name: filename,
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(config)),
    });
    await page.waitForFunction(() => document.querySelector('#presetConfigStatus')?.textContent === 'Configuration imported', { timeout: 5000 });
  };
  const firstAppearanceExport = await exportGameAppearance();
  const exportedFuturistic = firstAppearanceExport['futuristic'] as {
    orientations: Record<string, string>;
    shields: Record<string, { orientation?: string }>;
  };
  const productionAppearance = JSON.parse(readFileSync(join(root, 'data', 'ship-appearance.json'), 'utf8')) as {
    futuristic: {
      shields: Record<string, { orientation: string }>;
    };
  };
  for (const design of expectedDesigns) {
    check(exportedFuturistic.shields[design]?.orientation === productionAppearance.futuristic.shields[design]?.orientation,
      `production appearance export should preserve the configured ${design} shield orientation.`);
  }
  check(exportedFuturistic.orientations['shadow'] === 'down' && exportedFuturistic.shields['shadow']?.orientation === 'up',
    'production appearance export should preserve Shadow’s independent downward hull and upward shield orientation.');
  check(exportedFuturistic.orientations['black'] === 'down' && exportedFuturistic.shields['black']?.orientation === 'up',
    'production appearance export should preserve Black’s independent downward hull and upward shield orientation.');
  const importProductionAppearance = async (config: object, filename: string): Promise<void> => {
    await page.locator('#presetConfigInput').setInputFiles({
      name: filename,
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(config)),
    });
    await page.waitForFunction(() => document.querySelector('#presetConfigStatus')?.textContent === 'Production appearance settings imported', { timeout: 5000 });
  };
  await importProductionAppearance(firstAppearanceExport, 'round-trip-ship-appearance.json');
  const secondAppearanceExport = await exportGameAppearance();
  check(JSON.stringify(secondAppearanceExport) === JSON.stringify(firstAppearanceExport),
    'production appearance import/export should preserve defaults, all Futuristic maps, and all three mount tables.');

  // Exercise asymmetric paired mount coordinates through the actual browser
  // import, local workbench persistence, reload, targeted edit, and export.
  interface BrowserMountPoint { x: number; y: number }

  interface BrowserMountTable {
    modules: Record<string, BrowserMountPoint[]>;
    engine: BrowserMountPoint;
  }

  interface BrowserAppearanceWithMounts {
    mounts: Record<'retro' | 'modern' | 'futuristic', BrowserMountTable>;
  }

  const asymmetricAppearance = structuredClone(firstAppearanceExport) as unknown as BrowserAppearanceWithMounts & Record<string, unknown>;
  const asymmetricModules = asymmetricAppearance.mounts.futuristic.modules;
  asymmetricModules['noseBlasters'] = [{ x: 0.21, y: -0.08 }, { x: 0.34, y: 0.19 }];
  asymmetricModules['innerWingBlasters'] = [{ x: -0.12, y: 0.2 }, { x: -0.04, y: 0.31 }];
  asymmetricModules['wingTipLasers'] = [{ x: -0.28, y: 0.33 }, { x: -0.17, y: 0.41 }];
  const expectedAsymmetricMounts = structuredClone(asymmetricAppearance.mounts);
  await importProductionAppearance(asymmetricAppearance, 'asymmetric-ship-appearance.json');
  const asymmetricImportExport = await exportGameAppearance() as unknown as BrowserAppearanceWithMounts;
  check(JSON.stringify(asymmetricImportExport.mounts) === JSON.stringify(expectedAsymmetricMounts),
    'production appearance import/export should preserve asymmetric paired mount coordinates and point ordering exactly.');
  const savedWorkbench = await page.evaluate(() => JSON.parse(
    localStorage.getItem('star-eater-sandbox-preset-config-v1') ?? 'null',
  ) as { mountTables?: BrowserAppearanceWithMounts['mounts'] } | null);
  check(JSON.stringify(savedWorkbench?.mountTables) === JSON.stringify(expectedAsymmetricMounts),
    'workbench localStorage should persist the complete asymmetric mount tables.');
  await reloadSandbox(page);
  await page.waitForFunction(() => document.querySelectorAll('#file-list .mini-btn.active[data-slot="top"]').length === 1, null, { timeout: 30000 });
  const asymmetricAfterReload = await exportGameAppearance() as unknown as BrowserAppearanceWithMounts;
  check(JSON.stringify(asymmetricAfterReload.mounts) === JSON.stringify(expectedAsymmetricMounts),
    'workbench reload should restore every asymmetric mount coordinate and original point order.');
  // The downloadable workbench file must preserve the same authoritative
  // tables as localStorage. Import it after resetting to baseline so this
  // catches an importer that silently falls back to the lossy slider view.
  const exportedWorkbench = await exportWorkbenchConfig();
  check(JSON.stringify(exportedWorkbench['mountTables']) === JSON.stringify(expectedAsymmetricMounts),
    'workbench JSON export should include every asymmetric mount table and point in order.');
  await importProductionAppearance(firstAppearanceExport, 'reset-before-workbench-import.json');
  await importWorkbenchConfig(exportedWorkbench, 'asymmetric-workbench-config.json');
  const workbenchImportExport = await exportGameAppearance() as unknown as BrowserAppearanceWithMounts;
  check(JSON.stringify(workbenchImportExport.mounts) === JSON.stringify(expectedAsymmetricMounts),
    'workbench JSON import should restore asymmetric coordinates and point ordering exactly.');
  await setRange('mountNoseX', '0.32');
  const editedAsymmetricExport = await exportGameAppearance() as unknown as BrowserAppearanceWithMounts;
  const editedModules = editedAsymmetricExport.mounts.futuristic.modules;
  check(JSON.stringify(editedModules['noseBlasters']) === JSON.stringify([
    { x: 0.32, y: -0.08 },
    { x: 0.32, y: 0.08 },
  ]), 'editing the Futuristic nose-blaster X slider should apply its symmetric control semantics to that module.');
  for (const moduleId of ['innerWingBlasters', 'wingTipLasers', 'thirdNoseBlaster', 'noseEmitter']) {
    check(JSON.stringify(editedModules[moduleId]) === JSON.stringify(expectedAsymmetricMounts.futuristic.modules[moduleId]),
      `editing nose-blaster X should leave Futuristic ${moduleId} geometry untouched.`);
  }
  check(JSON.stringify(editedAsymmetricExport.mounts.retro) === JSON.stringify(expectedAsymmetricMounts.retro)
    && JSON.stringify(editedAsymmetricExport.mounts.modern) === JSON.stringify(expectedAsymmetricMounts.modern),
  'editing a Futuristic mount should not modify Retro or Modern mount tables.');
  return () => importProductionAppearance(firstAppearanceExport, 'restore-baseline-ship-appearance.json');
}
