/**
 * Browser gate for the built site (`dist/`), served by `vite preview`:
 *
 * - runtime: every page loads with no console error or warning, no page
 *   error, no failed request and no HTTP error, every same-site link and
 *   `<link>` resolves, and the game runs in English and Croatian (intro
 *   dialogs open and close, a run starts, pauses and quits to the title);
 * - accessibility: axe-core (WCAG 2.2 A and AA, best practices) on every
 *   page and dialog, including colour contrast, which needs a real layout;
 * - the Retro style (Stage 9), the one a signed-out player sees: the game
 *   shows it with square corners, no dialog text is below the pixel font's
 *   native 8 px, the axe pass runs with Reduce motion on, and every dialog
 *   is saved as a screenshot under `test-results/browser-gate/`.
 *
 * Needs a prior `npm run build` and a Playwright Chromium
 * (`npx playwright install chromium`). Prints each problem and exits 1.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { AxeResults } from 'axe-core';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { preview } from 'vite';

const root = join(import.meta.dirname, '..');
const AXE = join(root, 'node_modules', 'axe-core', 'axe.min.js');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const DOCS = ['manual.html', 'manual-hr.html', 'legal.html', 'legal-hr.html', 'src/docs/game-spec.html', 'src/docs/game-spec-hr.html'];
const INTRO_DIALOGS = [
  ['#intro-rules', '#dlg-rules'],
  ['#intro-scores', '#dlg-scores'],
  ['#intro-settings', '#dlg-settings'],
  ['#intro-hangar', '#dlg-hangar'],
] as const;

const SHOTS = join(root, 'test-results', 'browser-gate');
/** The pixel font's native size: smaller text is not legible. */
const MIN_FONT_PX = 8;

const problems: string[] = [];

/** Record runtime failures of a page under a label. */
function watch(page: Page, label: string): void {
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') problems.push(`${label}: console.${message.type()}: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`${label}: page error: ${error.message}`));
  page.on('requestfailed', (request) => problems.push(`${label}: request failed: ${request.url()}`));
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`${label}: HTTP ${String(response.status())}: ${response.url()}`);
  });
}

async function audit(page: Page, label: string): Promise<void> {
  await page.addScriptTag({ path: AXE });
  const result = await page.evaluate(
    (tags) => (globalThis as unknown as { axe: { run: (context: Document, options: object) => Promise<AxeResults> } }).axe.run(document, { runOnly: { type: 'tag', values: tags } }),
    TAGS,
  );
  for (const violation of result.violations) {
    const targets = violation.nodes.slice(0, 3).map((node) => node.target.join(' '));
    problems.push(`${label}: axe ${violation.id} (${violation.impact ?? 'unknown'}): ${violation.help} at ${targets.join(', ')}`);
  }
}

/** Every same-site URL a page links to, by `<a>` or `<link>`, must answer. */
async function checkLinks(page: Page, origin: string, label: string): Promise<void> {
  const urls = await page.$$eval('a[href], link[href]', (nodes) => nodes.map((node) => (node as HTMLAnchorElement | HTMLLinkElement).href));
  for (const url of new Set(urls.map((href) => href.split('#')[0] ?? href))) {
    if (!url.startsWith(origin)) continue;
    const response = await page.request.get(url);
    if (response.status() >= 400) problems.push(`${label}: broken link ${url} (${String(response.status())})`);
  }
}

async function documents(browser: Browser, origin: string): Promise<void> {
  for (const path of DOCS) {
    const page = await browser.newPage();
    watch(page, path);
    await page.goto(origin + path, { waitUntil: 'networkidle' });
    await checkLinks(page, origin, path);
    await page.close();
    const axePage = await browser.newPage({ bypassCSP: true });
    await axePage.goto(origin + path, { waitUntil: 'networkidle' });
    await audit(axePage, path);
    await axePage.close();
  }
}

async function opened(page: Page, selector: string): Promise<boolean> {
  return page.waitForSelector(`${selector}[open]`, { timeout: 5000 }).then(
    () => true,
    () => false,
  );
}

/** Checks the open dialog in the Retro style and saves a screenshot of it. */
async function retro(page: Page, label: string, name: string): Promise<void> {
  const found = await page.evaluate((minPx) => {
    const style = document.body.dataset['style'] ?? '';
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    const radius = dialog === null ? '0px' : getComputedStyle(dialog).borderTopLeftRadius;
    const small = [...(dialog?.querySelectorAll<HTMLElement>('*') ?? [])]
      .filter((el) => el.checkVisibility() && [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== ''))
      .filter((el) => Number.parseFloat(getComputedStyle(el).fontSize) < minPx)
      .map((el) => (el.id === '' ? el.tagName.toLowerCase() : `#${el.id}`));
    return { style, radius, small };
  }, MIN_FONT_PX);
  if (found.style !== 'retro') problems.push(`${label} ${name}: the style is "${found.style}", not retro`);
  if (found.radius !== '0px') problems.push(`${label} ${name}: the Retro dialog has rounded corners (${found.radius})`);
  for (const el of found.small) problems.push(`${label} ${name}: text below ${String(MIN_FONT_PX)} px at ${el}`);
  await page.screenshot({ path: join(SHOTS, `${label.replace(/\W+/gu, '-')}-${name.replace(/\W+/gu, '')}.png`) });
}

/** The game in one language: runtime in a normal context, axe in a CSP-bypassing one. */
async function game(browser: Browser, origin: string, locale: string): Promise<void> {
  const label = `index.html (${locale})`;
  const contexts: BrowserContext[] = [
    await browser.newContext({ locale, viewport: { width: 1280, height: 800 } }),
    await browser.newContext({ locale, viewport: { width: 1280, height: 800 }, bypassCSP: true, reducedMotion: 'reduce' }),
  ];
  const [play, axe] = contexts;
  if (play === undefined || axe === undefined) throw new Error('Browser contexts did not open.');
  const page = await play.newPage();
  watch(page, label);
  await page.goto(origin, { waitUntil: 'networkidle' });
  if (!(await opened(page, '#dlg-intro'))) problems.push(`${label}: the intro dialog did not open`);
  await checkLinks(page, origin, label);
  for (const [button, dialog] of INTRO_DIALOGS) {
    await page.click(button);
    if (!(await opened(page, dialog))) problems.push(`${label}: ${dialog} did not open from ${button}`);
    await page.keyboard.press('Escape');
    if (!(await opened(page, '#dlg-intro'))) problems.push(`${label}: the intro did not return after ${dialog}`);
  }
  await page.fill('#intro-name', 'TESTER');
  await page.click('#intro-start');
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
    await page.keyboard.down(key);
    await page.waitForTimeout(300);
    await page.keyboard.up(key);
  }
  await page.click('#btn-pause');
  if (!(await opened(page, '#dlg-pause'))) problems.push(`${label}: the pause dialog did not open`);
  await page.click('#dlg-pause button[value="quit"]');
  if (!(await opened(page, '#dlg-intro'))) problems.push(`${label}: quitting did not return to the title`);

  const axePage = await axe.newPage();
  await axePage.goto(origin, { waitUntil: 'networkidle' });
  await opened(axePage, '#dlg-intro');
  await axePage.click('#intro-settings');
  if (await opened(axePage, '#dlg-settings')) await axePage.check('#set-motion');
  await axePage.keyboard.press('Escape');
  await opened(axePage, '#dlg-intro');
  await audit(axePage, `${label} intro`);
  await retro(axePage, label, '#dlg-intro');
  for (const [button, dialog] of INTRO_DIALOGS) {
    await axePage.click(button);
    if (await opened(axePage, dialog)) {
      await audit(axePage, `${label} ${dialog}`);
      await retro(axePage, label, dialog);
    }
    await axePage.keyboard.press('Escape');
    await opened(axePage, '#dlg-intro');
  }
  await axePage.click('#intro-start');
  await axePage.waitForTimeout(1000);
  await audit(axePage, `${label} playing`);
  await axePage.click('#btn-pause');
  if (await opened(axePage, '#dlg-pause')) {
    await audit(axePage, `${label} paused`);
    await retro(axePage, label, '#dlg-pause');
  }
  for (const context of contexts) await context.close();
}

mkdirSync(SHOTS, { recursive: true });
const server = await preview({ root, logLevel: 'error', preview: { host: '127.0.0.1', port: 0, strictPort: false, open: false } });
const browser = await chromium.launch();
try {
  const origin = server.resolvedUrls?.local[0];
  if (origin === undefined) throw new Error('vite preview did not report a local URL.');
  await documents(browser, origin);
  for (const locale of ['en-US', 'hr-HR']) await game(browser, origin, locale);
} finally {
  await browser.close();
  await server.close();
}
for (const problem of problems) process.stderr.write(`${problem}\n`);
process.stdout.write(`Browser gate: ${String(problems.length)} problem(s).\n`);
process.exitCode = problems.length === 0 ? 0 : 1;
