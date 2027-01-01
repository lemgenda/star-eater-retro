/**
 * Browser smoke tests of the sandbox, step by step on one page.
 */
import { sandboxBots } from '../../sandbox-bots.ts';
import { sandboxRoundTrip } from '../../sandbox-round-trip.ts';
import { sandboxShowroom } from '../../sandbox-showroom.ts';
import { sandboxSounds } from '../../sandbox-sounds.ts';
import { serveGameSetup } from '../../serve-game-setup.ts';
import { problems, root, SHOTS, watch } from '../evidence.ts';
import { appearanceFiles } from './appearance-files.ts';
import { beamPreview } from './beam-preview.ts';
import { label, openBench } from './bench.ts';
import { canvasProbes } from './canvas-probes.ts';
import { canvasShield } from './canvas-shield.ts';
import { designSettings } from './design-settings.ts';
import { stageOfTheGame } from './game-stage.ts';
import { modernShip } from './modern-ship.ts';
import { retroAndReset } from './retro-and-reset.ts';
import { shipSheets } from './ship-sheets.ts';
import { join } from 'node:path';
import type { Browser, BrowserContext } from 'playwright';
import { createServer } from 'vite';

export async function sandbox(browser: Browser): Promise<void> {
  const dev = await createServer({ root, configFile: join(root, 'vite.config.ts'), logLevel: 'error', server: { host: '127.0.0.1', port: 0, strictPort: false } });
  let cleanupContext: BrowserContext | null = null;
  try {
    await dev.listen();
    const address = dev.httpServer?.address();
    if (address === null || typeof address === 'string' || address === undefined) throw new Error('Vite dev server did not expose a TCP port for the sandbox.');
    const origin = `http://127.0.0.1:${address.port}`;
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
    cleanupContext = context;
    await serveGameSetup(context);
    const page = await context.newPage();
    watch(page, label);
    await page.addInitScript(canvasProbes);
    await page.goto(`${origin}/sandbox/starship-sandbox.html?a1test=1`, { waitUntil: 'networkidle' });
    const bench = openBench(page, origin);
    const { check, setUpgrade } = bench;
    await shipSheets(bench);
    await beamPreview(bench);
    await designSettings(bench);
    const restoreAppearance = await appearanceFiles(bench);
    // Restore the baseline appearance before the remaining independent style
    // and asset-mapper checks continue.
    await sandboxRoundTrip(page, root, check);
    await sandboxBots(page, check);
    const showroom = await browser.newPage();
    watch(showroom, 'sandbox/showroom.html');
    await serveGameSetup(showroom);
    await sandboxShowroom(showroom, origin, SHOTS, check);
    await showroom.close();
    const sounds = await browser.newPage();
    watch(sounds, 'sandbox/sounds.html');
    await sounds.goto(`${origin}/sandbox/sounds.html`, { waitUntil: 'load' });
    await sandboxSounds(sounds, SHOTS, check);
    await sounds.close();
    check(await page.locator('input[data-k="shield"]').inputValue() === '7', 'the upgrade sliders should survive the reloads.');
    for (const id of ['hull', 'shield', 'engine']) await setUpgrade(id, '10');
    await setUpgrade('projDmg', '10');
    await setUpgrade('beamDmg', '10');
    await restoreAppearance();
    await canvasShield(bench);
    await stageOfTheGame(page, (condition, message) => { check(condition, message); });
    await modernShip(bench);
    await retroAndReset(bench);
  } catch (error) {
    problems.push(`${label}: browser test failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
  } finally {
    if (cleanupContext !== null) {
      await cleanupContext.close().catch((error: unknown) => {
        problems.push(`${label}: browser context shutdown failed: ${error instanceof Error ? error.message : String(error)}`);
      });
    }
    await dev.close().catch((error: unknown) => {
      problems.push(`${label}: Vite dev server shutdown failed: ${error instanceof Error ? error.message : String(error)}`);
    });
  }
}
