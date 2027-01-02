/**
 * Browser gate for the built site (`dist/`), served by `vite preview`:
 *
 * - runtime: every page loads with no console error or warning, no page
 *   error, no failed request and no HTTP error, every same-site link and
 *   `<link>` resolves, and the game runs in English and Croatian (intro
 *   dialogs open and close, a run starts, pauses and quits to the title);
 * - LemNet: an admin plays against the trained Admiral, and against the fixed
 *   rules when its file is broken;
 * - accessibility: axe-core (WCAG 2.2 A and AA, best practices) on every
 *   page and dialog, including colour contrast, which needs a real layout;
 * - style themes and actual gameplay: a browser-test build supplies a mocked
 *   admin account so the production style picker can select Retro, Modern
 *   and Futuristic. Gameplay is captured at desktop (1280×800) and mobile
 *   (390×844) viewports for both locales. The axe pass also checks the
 *   style-specific dialog themes and saves screenshots under
 *   `test-results/browser-gate/`.
 *
 * Builds a dedicated browser-test bundle with a same-origin mocked account
 * API and requires Playwright Chromium (`npx playwright install chromium`).
 * Prints each problem and exits 1.
 */
import { FUTURISTIC_SHEET_LAYER_ORDER } from '../shared/ship-presentation.ts';
import { documents } from './gate/documents.ts';
import { bossFights, expectedWarnings, problems, root, SHOTS, stage1Scenarios, warnings, watch } from './gate/evidence.ts';
import { game } from './gate/game.ts';
import { lemnet } from './gate/lemnet.ts';
import { phoneTurns, portraits, scenesOf, startScreens } from './gate/screens.ts';
import { sandbox } from './gate/workbench/sandbox.ts';
import { sandboxSite } from './sandbox-site.ts';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { type Browser, chromium } from 'playwright';
import { build, preview } from 'vite';

const futuristicShieldIndex = FUTURISTIC_SHEET_LAYER_ORDER.findIndex((layer) => layer.id === 'shield');
const futuristicHullIndex = FUTURISTIC_SHEET_LAYER_ORDER.findIndex((layer) => layer.id === 'hull');
if (futuristicShieldIndex < 0 || futuristicHullIndex < 0 || futuristicShieldIndex > futuristicHullIndex) {
  problems.push('Futuristic shield sprite must be composited behind the hull so the prepared hull sheet remains visible.');
}

async function run(): Promise<void> {
  mkdirSync(SHOTS, { recursive: true });
  const buildDir = mkdtempSync(join(tmpdir(), 'star-eater-browser-gate-'));
  let server: Awaited<ReturnType<typeof preview>> | null = null;
  let browser: Browser | null = null;
  const packageInfo = JSON.parse(readFileSync(join(root, 'node_modules', 'playwright', 'package.json'), 'utf8')) as { version: string };
  process.env['VITE_LEADERBOARD_URL'] = 'http://127.0.0.1:4173/api';
  process.stdout.write(`Browser evidence directory: ${relative(root, SHOTS)}\n`);
  process.stdout.write(`Playwright ${packageInfo.version}; browser ${relative(root, chromium.executablePath())}\n`);
  try {
    await build({ root, mode: 'browser-test', build: { outDir: buildDir, emptyOutDir: true } });
    await build({ root, configFile: join(root, 'vite.tools.config.ts'), build: { outDir: buildDir } });
    server = await preview({
      root,
      mode: 'browser-test',
      logLevel: 'error',
      build: { outDir: buildDir },
      preview: { host: '127.0.0.1', port: 4173, strictPort: true, open: false },
    });
    browser = await chromium.launch();
    const origin = server.resolvedUrls?.local[0];
    if (origin === undefined) throw new Error('Vite preview did not report a local URL.');
    process.stdout.write(`Preview server ready at ${origin}\n`);
    await documents(browser, origin);
    for (const locale of ['en-US', 'hr-HR']) {
      await startScreens(browser, origin, locale, `index.html (${locale})`);
      await portraits(browser, origin, locale, `index.html (${locale})`);
      await phoneTurns(browser, origin, locale, `index.html (${locale})`);
      await scenesOf(browser, origin, locale, `index.html (${locale})`);
      await lemnet(browser, origin, locale);
      await game(browser, origin, locale);
    }
    await sandbox(browser);
    const tools = await browser.newPage();
    watch(tools, 'staff tools of the site');
    await sandboxSite(tools, origin, SHOTS, (condition, message) => {
      if (!condition) problems.push(`staff tools of the site: ${message}`);
    });
    await tools.close();
  } catch (error) {
    problems.push(`Browser gate aborted: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
  } finally {
    if (browser !== null) {
      await browser.close().catch((error: unknown) => {
        problems.push(`Chromium shutdown failed: ${error instanceof Error ? error.message : String(error)}`);
      });
    }
    if (server !== null) {
      await server.close().catch((error: unknown) => {
        problems.push(`Vite preview shutdown failed: ${error instanceof Error ? error.message : String(error)}`);
      });
    }
    try {
      rmSync(buildDir, { recursive: true, force: true });
    } catch (error) {
      problems.push(`Temporary browser build cleanup failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  const report = {
    generatedAt: new Date().toISOString(),
    playwrightVersion: packageInfo.version,
    browserVersion: browser?.version() ?? null,
    previewUrl: 'http://127.0.0.1:4173',
    stage1ScenarioCount: stage1Scenarios.length,
    stage1Scenarios,
    bossFights,
    expectedWarnings,
    warnings,
    problems,
  };
  writeFileSync(join(SHOTS, 'report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
  for (const warning of expectedWarnings) process.stdout.write(`Expected browser-test warning: ${warning}\n`);
  for (const problem of problems) process.stderr.write(`${problem}\n`);
  process.stdout.write(`Stage 1 browser scenarios: ${String(stage1Scenarios.filter((scenario) => scenario.passed).length)}/${String(stage1Scenarios.length)} passed.\n`);
  process.stdout.write(`Browser gate: ${String(problems.length)} problem(s); report ${relative(root, join(SHOTS, 'report.json'))}.\n`);
  process.exitCode = problems.length === 0 ? 0 : 1;
}

await run();
