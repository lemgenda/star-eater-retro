/**
 * Browser gate for the built site (`dist/`), served by `vite preview`:
 *
 * - runtime: every page loads with no console error or warning, no page
 *   error, no failed request and no HTTP error, every same-site link and
 *   `<link>` resolves, and the game runs in English and Croatian (intro
 *   dialogs open and close, a run starts, pauses and quits to the title);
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
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import type { AxeResults } from 'axe-core';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { build, createServer, preview } from 'vite';
import { stringsEn } from '../js/modules/ui/strings-en.ts';
import { stringsHr } from '../js/modules/ui/strings-hr.ts';
import { MODERN_SHIP_DESIGN_IDS } from '../shared/ship-designs.ts';
import { FUTURISTIC_SHEET_LAYER_ORDER } from '../shared/ship-presentation.ts';
import { sandboxBots } from './sandbox-bots.ts';
import { sandboxRoundTrip } from './sandbox-round-trip.ts';
import { sandboxShowroom } from './sandbox-showroom.ts';
import { reloadSandbox } from './sandbox-reload.ts';
import { sandboxSite } from './sandbox-site.ts';
import { serveGameSetup } from './serve-game-setup.ts';
import { eachPage, misplaced, tooWide } from './holo-windows.ts';
import { landscape } from './landscape.ts';
import { cutScenes, SCENE_STYLES } from './cut-scenes.ts';
import { firstLanguage, NEUTRAL_ZONE } from './first-language.ts';
import { openingFilm } from './opening.ts';
import type { VisualStyleId } from '../shared/visual-styles.ts';
import { pilotPortrait, servePilot } from './pilot-portrait.ts';
import { declineSanta, lookAtSanta, serveSanta } from './santa-invitation.ts';
import { startCampaign, startScreen, type StartScreenTools } from './start-screen.ts';

const root = join(import.meta.dirname, '..');
const AXE = join(root, 'node_modules', 'axe-core', 'axe.min.js');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
/** The scenes have a check of their own (`scripts/cut-scenes.ts`); everywhere else they would only take time. */
const NO_SCENES = '?cutscenes=off';
const DOCS = ['manual.html', 'manual-hr.html', 'legal.html', 'legal-hr.html', 'src/docs/game-spec.html', 'src/docs/game-spec-hr.html'];
const INTRO_DIALOGS = [
  ['#intro-rules', '#dlg-rules'],
  ['#intro-scores', '#dlg-scores'],
  ['#intro-settings', '#dlg-settings'],
  ['#intro-profile', '#dlg-profile'],
] as const;

const RUN_ID = new Date().toISOString().replaceAll(/[:.]/gu, '-');
const SHOTS = join(root, 'test-results', 'browser-gate', RUN_ID);
/** Per checked style: the smallest legible dialog text, and whether dialogs are square. */
const STYLE_CHECKS = {
  retro: { minFontPx: 8, square: true, font: null },
  modern: { minFontPx: 12, square: false, font: '16px "Exo 2"' },
  futuristic: { minFontPx: 12, square: false, font: '16px "Exo 2"' },
} as const;
type CheckedStyle = keyof typeof STYLE_CHECKS;

interface ShipFixtureControls { hull: number; shield: number; engine: number; projDmg: number; projRate: number; projRange: number; projSpeed: number; beamDmg: number; beamWidth: number; beamReach: number; beamSpeed: number; ionPower: number }
const productionShipFixtures = new Map<string, { signature: string; controls: ShipFixtureControls }>();

const problems: string[] = [];
const warnings: string[] = [];
const expectedWarnings: string[] = [];
const bossFights: { locale: string; boss: string; attacked: boolean; fightTime: number; due: number; seconds: number; fps: number }[] = [];
const stage1Scenarios: { name: string; passed: boolean; screenshot: string }[] = [];

function recordStage1Scenario(name: string, passed: boolean, screenshot: string, detail: string): void {
  stage1Scenarios.push({ name, passed, screenshot: relative(root, screenshot) });
  if (!passed) problems.push(`${name}: ${detail}`);
}
const futuristicShieldIndex = FUTURISTIC_SHEET_LAYER_ORDER.findIndex((layer) => layer.id === 'shield');
const futuristicHullIndex = FUTURISTIC_SHEET_LAYER_ORDER.findIndex((layer) => layer.id === 'hull');
if (futuristicShieldIndex < 0 || futuristicHullIndex < 0 || futuristicShieldIndex > futuristicHullIndex) {
  problems.push('Futuristic shield sprite must be composited behind the hull so the prepared hull sheet remains visible.');
}

/** Record runtime failures of a page under a label. */
function watch(page: Page, label: string): void {
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`${label}: console.error: ${message.text()}`);
    if (message.type() === 'warning') {
      const text = `${label}: console.warn: ${message.text()}`;
      if (message.text().includes('ship.futuristicSheetLoadFailed') && message.text().includes('synthetic transient Futuristic player-sheet decode failure')) {
        expectedWarnings.push(text);
      } else {
        warnings.push(text);
        problems.push(text);
      }
    }
  });
  page.on('pageerror', (error) => problems.push(`${label}: page error: ${error.message}`));
  page.on('requestfailed', (request) => {
    const failure = request.failure()?.errorText ?? 'browser reported no failure detail';
    problems.push(`${label}: ${request.method()} ${request.resourceType()} request failed (${failure}): ${request.url()}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`${label}: HTTP ${String(response.status())}: ${response.url()}`);
  });
}

/** A green window that still unfolds is smaller than it will be: judge it once it stands. */
async function atRest(page: Page): Promise<void> {
  await page.waitForFunction(() => [...document.querySelectorAll('.start-window, .holo')].every((view) =>
    view.getAnimations().every((motion) => motion.playState !== 'running')));
}

async function audit(page: Page, label: string): Promise<void> {
  await page.addScriptTag({ path: AXE });
  await atRest(page);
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

/** Checks the open dialog in `style` and saves a screenshot of it. */
async function styled(page: Page, label: string, name: string, style: CheckedStyle, part = ''): Promise<void> {
  const check = STYLE_CHECKS[style];
  const found = await page.evaluate(async ({ minFontPx: minPx, square, font, selector }) => {
    const shown = document.body.dataset['style'] ?? '';
    const dialog = document.querySelector<HTMLDialogElement>(`${selector}[open]`);
    const looks = dialog === null ? null : getComputedStyle(dialog);
    const radius = looks?.borderTopLeftRadius ?? '0px';
    // The green windows of Modern and Futuristic have two corners cut off instead; those of Retro have pixel steps.
    const plain = radius === '0px' && (square || dialog?.classList.contains('holo') !== true || looks?.clipPath === 'none');
    const small = [...(dialog?.querySelectorAll<HTMLElement>('*') ?? [])]
      .filter((el) => el.checkVisibility() && [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== ''))
      .filter((el) => Number.parseFloat(getComputedStyle(el).fontSize) < minPx)
      .map((el) => (el.id === '' ? el.tagName.toLowerCase() : `#${el.id}`));
    const fontLoaded = font === null || (await document.fonts.load(font)).length > 0;
    return { shown, plain, radius, small, fontLoaded, open: dialog !== null };
  }, { ...check, selector: name });
  const where = `${label} ${style} ${name} ${part}`.trimEnd();
  if (!found.open) problems.push(`${where}: the dialog is not open`);
  if (found.shown !== style) problems.push(`${where}: the style is "${found.shown}"`);
  // The start screen fills the window: it has no corners.
  if (name !== '#dlg-intro' && found.plain !== check.square) problems.push(`${where}: unexpected dialog corners (${found.radius})`);
  if (!found.fontLoaded) problems.push(`${where}: the style font did not load`);
  for (const el of found.small) problems.push(`${where}: text below ${String(check.minFontPx)} px at ${el}`);
  await page.screenshot({ path: join(SHOTS, `${label.replace(/\W+/gu, '-')}-${style}-${name.replace(/\W+/gu, '')}${part === '' ? '' : `-${part}`}.png`) });
}

/** The hangar: a part stops the ship and opens its card; Escape closes the card first. */
async function hangarBay(page: Page, label: string, style: CheckedStyle): Promise<void> {
  await page.click('#bay-part-lasers');
  const shown = await page.waitForSelector('#bay-bubble:not([hidden])', { timeout: 10_000 }).then(() => true, () => false);
  if (!shown) problems.push(`${label}: a part of the hangar opened no information`);
  if (style === 'futuristic' && !(await page.evaluate(() => document.querySelector<HTMLVideoElement>('.bay-ship')?.paused))) problems.push(`${label}: the ship still turns behind the information`);
  await audit(page, `${label} ${style} #dlg-bay with a card`);
  await page.keyboard.press('Escape');
  if (await page.isVisible('#bay-bubble')) problems.push(`${label}: Escape left the information open`);
  if (!(await opened(page, '#dlg-bay'))) problems.push(`${label}: Escape closed the hangar with the information`);
}

/** Opens each intro dialog in turn on the axe page, auditing and checking it in `style`. */
async function dialogsIn(page: Page, label: string, style: CheckedStyle): Promise<void> {
  // Opening the profile applies the saved style, so the mocked profile gets it too.
  await page.evaluate(async (s) => {
    await fetch('/api/v1/me/profile', { method: 'PATCH', body: JSON.stringify({ visualStyle: s }) });
    document.body.dataset['style'] = s;
  }, style);
  await styled(page, label, '#dlg-intro', style);
  for (const [button, dialog] of INTRO_DIALOGS) {
    await page.click(button);
    if (await opened(page, dialog)) {
      await eachPage(page, dialog, async (name) => {
        const where = `${label} ${style} ${dialog} ${name}`;
        await audit(page, where);
        await styled(page, label, dialog, style, name);
        for (const part of await misplaced(page, dialog)) problems.push(`${where}: outside the window: ${part}`);
      });
    }
    await page.keyboard.press('Escape');
    await opened(page, '#dlg-intro');
  }
  await page.click('#intro-hangar');
  if (await opened(page, '#dlg-bay')) {
    await audit(page, `${label} ${style} #dlg-bay`);
    await styled(page, label, '#dlg-bay', style);
    await hangarBay(page, label, style);
  } else problems.push(`${label} ${style}: the hangar did not open`);
  await page.keyboard.press('Escape');
  await opened(page, '#dlg-intro');
}

/** The game in one language: runtime in a normal context, axe in a CSP-bypassing one. */
/** The HUD and the background of the game, shown in frames over and under the canvas of the sandbox. */
async function stageOfTheGame(page: Page, check: (condition: boolean, message: string) => void): Promise<void> {
  const set = (values: Record<string, string | boolean>): Promise<void> => page.evaluate((all) => {
    for (const [id, value] of Object.entries(all)) {
      const control = document.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`);
      if (control === null) throw new Error(`The sandbox has no #${id}`);
      if (control instanceof HTMLInputElement && typeof value === 'boolean') control.checked = value;
      else control.value = String(value);
      control.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, values);
  const hud = page.frameLocator('#stage-hud');
  const background = page.frameLocator('#stage-background');
  for (const [option, style] of [['8bit', 'retro'], ['2d', 'modern'], ['3d', 'futuristic']] as const) {
    for (const mode of ['campaign', 'endless'] as const) {
      await set({ visualStyle: option, showBackground: true, hudMode: mode, hudMission: 'hunt', hudStarTimers: true, hudBoss: mode === 'campaign' });
      await hud.locator(`body[data-style="${style}"]`).waitFor({ timeout: 15000 });
      await background.locator(`body[data-style="${style}"] .starfield`).waitFor({ state: 'attached', timeout: 15000 });
      await hud.locator('#mission').waitFor({ state: mode === 'endless' ? 'visible' : 'hidden', timeout: 15000 });
      const score = await hud.locator('#hud-score').textContent();
      check(score?.trim() === '1250', `the ${style} HUD of the game should show the score of the sandbox in ${mode}, but shows "${score ?? ''}".`);
      await page.screenshot({ path: join(SHOTS, `sandbox-hud-${style}-${mode}.png`) });
    }
  }
  await set({ showBackground: false, hudMode: 'off' });
  // The sandbox hides them with its next frame.
  for (const id of ['stage-hud', 'stage-background']) await page.locator(`#${id}`).waitFor({ state: 'hidden', timeout: 15000 });
}

/** Browser smoke tests for the standalone asset-mapping sandbox. */
async function sandbox(browser: Browser): Promise<void> {
  const label = 'sandbox/starship-sandbox.html';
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
  const captureMobile = async (filename: string): Promise<void> => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => { window.scrollTo(0, 0); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(SHOTS, filename) });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.waitForTimeout(250);
  };
  await page.addInitScript(() => {
    const target = window as unknown as {
      __sandboxCometLoadAttempts?: number;
      __sandboxCometFirstLoadFailed?: boolean;
      __sandboxFrameCount?: number;
      __sandboxSheetDrawCount?: number;
    };
    // Force one transient bundled-sheet failure, then let the native browser
    // loader handle the retry. This exercises the actual sandbox Image path.
    const imageSrc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    if (imageSrc?.get === undefined || imageSrc.set === undefined) throw new Error('HTMLImageElement.src descriptor is unavailable.');
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      configurable: true,
      enumerable: imageSrc.enumerable ?? false,
      get() { return imageSrc.get?.call(this) as string; },
      set(value: string) {
        const url = value;
        if (url.endsWith('/player/comet_topdown.webp')) {
          target.__sandboxCometLoadAttempts = (target.__sandboxCometLoadAttempts ?? 0) + 1;
          if (target.__sandboxCometLoadAttempts === 1) {
            target.__sandboxCometFirstLoadFailed = true;
            const imageElement = this as HTMLImageElement;
            window.setTimeout(() => imageElement.dispatchEvent(new Event('error')), 0);
            return;
          }
        }
        imageSrc.set?.call(this, url);
      },
    });

    const requestFrame = window.requestAnimationFrame.bind(window);
    let frameCount = 0;
    window.requestAnimationFrame = (callback) => requestFrame((time) => {
      frameCount += 1;
      target.__sandboxFrameCount = frameCount;
      callback(time);
    });

    // Keep the seasonal-hull browser assertion deterministic outside December/January.
    const NativeDate = Date;
    const seasonalNow = NativeDate.UTC(2026, 11, 17, 12);
    class SeasonalDate extends NativeDate {
      constructor(...args: [string | number] | []) {
        if (args.length === 0) super(seasonalNow);
        else super(args[0]);
      }
      static override now(): number { return seasonalNow; }
    }
    Object.defineProperty(globalThis, 'Date', { value: SeasonalDate });

    const proto = CanvasRenderingContext2D.prototype;
    const stacks = new WeakMap<CanvasRenderingContext2D, number[]>();
    const turns = new WeakMap<CanvasRenderingContext2D, number>();
    const sourceIds = new WeakMap<HTMLCanvasElement | ImageBitmap, number>();
    let nextSourceId = 1;
    const method = (name: string): ((...args: unknown[]) => void) => Object.getOwnPropertyDescriptor(proto, name)?.value as (...args: unknown[]) => void;
    const save = method('save');
    const restore = method('restore');
    const rotate = method('rotate');
    const drawImage = method('drawImage');
    const arc = method('arc');
    const stroke = method('stroke');
    const arcRadii = new WeakMap<CanvasRenderingContext2D, number>();
    const shieldTarget = window as unknown as {
      __sandboxShieldStrokes?: { radius: number; width: number; alpha: number; color: string; shadowBlur: number }[];
    };
    proto.arc = function (x: number, y: number, radius: number, ...args: unknown[]) {
      arcRadii.set(this, radius);
      Reflect.apply(arc, this, [x, y, radius, ...args]);
    };
    proto.stroke = function (...args: unknown[]) {
      const radius = arcRadii.get(this);
      if (radius !== undefined) {
        const strokes = shieldTarget.__sandboxShieldStrokes ?? [];
        strokes.push({
          radius,
          width: this.lineWidth,
          alpha: this.globalAlpha,
          color: typeof this.strokeStyle === 'string' ? this.strokeStyle : 'non-solid',
          shadowBlur: this.shadowBlur,
        });
        if (strokes.length > 200) strokes.splice(0, strokes.length - 200);
        shieldTarget.__sandboxShieldStrokes = strokes;
      }
      Reflect.apply(stroke, this, args);
    };
    proto.save = function () {
      const stack = stacks.get(this) ?? [];
      stack.push(turns.get(this) ?? 0);
      stacks.set(this, stack);
      Reflect.apply(save, this, []);
    };
    proto.restore = function () {
      const stack = stacks.get(this) ?? [];
      turns.set(this, stack.pop() ?? 0);
      Reflect.apply(restore, this, []);
    };
    proto.rotate = function (angle: number) {
      turns.set(this, (turns.get(this) ?? 0) + 1);      Reflect.apply(rotate, this, [angle]);    };
    proto.drawImage = function (image: CanvasImageSource, ...args: number[]) {
      // The sandbox gets its ship sheets as bitmaps from a worker.
      if (image instanceof HTMLCanvasElement || image instanceof ImageBitmap) {
        const target = window as unknown as { __shipDrawRotations?: number[]; __shipDrawAlphas?: number[]; __shipDrawSources?: number[]; __shipDrawSourceY?: number[]; __shipDrawSourceX?: number[]; __shipDrawDestinationX?: number[]; __shipDrawDestinationY?: number[]; __shipDrawDestinationW?: number[]; __shipDrawDestinationH?: number[]; __shipDrawCompositeOperations?: GlobalCompositeOperation[] };
        const sandboxTarget = window as unknown as { __sandboxSheetDrawCount?: number };
        if (args.length >= 8) sandboxTarget.__sandboxSheetDrawCount = (sandboxTarget.__sandboxSheetDrawCount ?? 0) + 1;
        const rotations = target.__shipDrawRotations ?? [];
        rotations.push(turns.get(this) ?? 0);
        if (rotations.length > 1200) rotations.splice(0, rotations.length - 1200);
        target.__shipDrawRotations = rotations;
        const alphas = target.__shipDrawAlphas ?? [];
        alphas.push(this.globalAlpha);
        if (alphas.length > 1200) alphas.splice(0, alphas.length - 1200);
        target.__shipDrawAlphas = alphas;
        const sources = target.__shipDrawSources ?? [];
        let sourceId = sourceIds.get(image);
        if (sourceId === undefined) {
          sourceId = nextSourceId++;
          sourceIds.set(image, sourceId);
        }
        sources.push(sourceId);
        if (sources.length > 1200) sources.splice(0, sources.length - 1200);
        target.__shipDrawSources = sources;        const sourceY = target.__shipDrawSourceY ?? [];
        sourceY.push(args.length >= 8 ? (args[1] ?? 0) : 0);
        if (sourceY.length > 1200) sourceY.splice(0, sourceY.length - 1200);
        target.__shipDrawSourceY = sourceY;
        const sourceX = target.__shipDrawSourceX ?? [];
        sourceX.push(args.length >= 8 ? (args[0] ?? 0) : 0);
        if (sourceX.length > 1200) sourceX.splice(0, sourceX.length - 1200);
        target.__shipDrawSourceX = sourceX;
        const destinationX = target.__shipDrawDestinationX ?? [];
        destinationX.push(args.length >= 8 ? (args[4] ?? 0) : 0);
        if (destinationX.length > 1200) destinationX.splice(0, destinationX.length - 1200);
        target.__shipDrawDestinationX = destinationX;
        const destinationY = target.__shipDrawDestinationY ?? [];
        destinationY.push(args.length >= 8 ? (args[5] ?? 0) : 0);
        if (destinationY.length > 1200) destinationY.splice(0, destinationY.length - 1200);
        target.__shipDrawDestinationY = destinationY;
        const destinationW = target.__shipDrawDestinationW ?? [];
        destinationW.push(args.length >= 8 ? (args[6] ?? 0) : 0);
        if (destinationW.length > 1200) destinationW.splice(0, destinationW.length - 1200);
        target.__shipDrawDestinationW = destinationW;
        const destinationH = target.__shipDrawDestinationH ?? [];
        destinationH.push(args.length >= 8 ? (args[7] ?? 0) : 0);
        if (destinationH.length > 1200) destinationH.splice(0, destinationH.length - 1200);
        target.__shipDrawDestinationH = destinationH;
        const composites = target.__shipDrawCompositeOperations ?? [];
        composites.push(this.globalCompositeOperation);
        if (composites.length > 1200) composites.splice(0, composites.length - 1200);
        target.__shipDrawCompositeOperations = composites;
      }
      Reflect.apply(drawImage, this, [image, ...args]);
    };
  });
    await page.goto(`${origin}/sandbox/starship-sandbox.html?a1test=1`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.querySelectorAll('#file-list .file-row').length === 6, { timeout: 30000 });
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
    const expectedDesigns = ['comet', 'hunter', 'shadow', 'striker', 'thunder', 'santa', 'white', 'black', 'blue', 'cherry'];
    if (!expectedDesigns.every((design) => designAssets.designs.includes(design))) problems.push(`${label}: the production appearance map should expose all ten Futuristic design IDs.`);
    if (designAssets.designs.length !== expectedDesigns.length) problems.push(`${label}: the production appearance map should contain exactly ten Futuristic design IDs.`);
    if (designAssets.assets.length !== 6 || !designAssets.assets.every((asset) => asset.ok)) problems.push(`${label}: all six canonical Futuristic sheet assets should be served for the nine design IDs.`);
    if (designAssets.error !== null) problems.push(`${label}: ${designAssets.error}`);
    const expectedAliases: Record<string, string> = { white: 'hunter', black: 'shadow', blue: 'comet', cherry: 'striker' };
    const canonicalFiles: Record<string, string> = { comet: 'player/comet_topdown.webp', hunter: 'player/hunter_topdown.webp', shadow: 'player/shadow_topdown.webp', striker: 'player/striker_topdown.webp', thunder: 'player/thunder_topdown.webp' };
    for (const [alias, canonical] of Object.entries(expectedAliases)) {
      if (designAssets.sheets[alias] !== canonicalFiles[canonical]) problems.push(`${label}: Futuristic alias ${alias} must resolve to ${canonical} (${canonicalFiles[canonical]}).`);
    }
    const waitForActiveSheets = async (preset: string): Promise<void> => {
      await page.waitForFunction<boolean, string>(
        (expectedPreset) => {
          const selected = (document.querySelector<HTMLSelectElement>('#chassisPreset'))?.value;
          return selected === expectedPreset && document.querySelectorAll('#file-list .mini-btn.active[data-slot="top"]').length === 1;
        },
        preset,
        { timeout: 30000 },
      );
    };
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
    const hidden = async (id: string): Promise<boolean> => Boolean(await page.locator(`#${id}`).evaluate((el) => (el as HTMLElement).hidden));
    const choose = async (id: string, value: string): Promise<void> => { await page.locator(`#${id}`).selectOption(value); };
    const setRange = async (id: string, value: string): Promise<void> => { await page.locator(`#${id}`).evaluate((el, next) => { const input = el as HTMLInputElement; input.value = next; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); }, value); };
    const check = (condition: boolean, message: string): void => { if (!condition) problems.push(`${label}: ${message}`); };

    const openAccordion = async (heading: string): Promise<void> => {
      const head = page.locator('.acc-head').filter({ hasText: heading });
      const item = head.locator('xpath=..');
      if (!(await item.evaluate((el) => el.classList.contains('open')))) await head.click();
      await item.locator('.acc-body').waitFor({ state: 'visible' });
    };
    const setUpgrade = async (section: string, id: string, value: string): Promise<void> => {
      await openAccordion(section);
      await page.locator(`input[data-k="${id}"]`).evaluate((el, next) => {
        const input = el as HTMLInputElement;
        input.value = next;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }, value);
    };
    const centerSandboxShip = async (): Promise<void> => page.evaluate(() => {
      const debug = (window as unknown as {
        __sandboxBeamPreviewDebug?: { ship: { x: number; y: number; vx: number; vy: number; angle: number; angVel: number; bank: number } };
      }).__sandboxBeamPreviewDebug;
      const arena = document.getElementById('arena');
      if (debug === undefined || arena === null) throw new Error('Sandbox ship-centering fixture is unavailable');
      debug.ship.x = arena.clientWidth / 2;
      debug.ship.y = arena.clientHeight / 2;
      debug.ship.vx = 0;
      debug.ship.vy = 0;
      debug.ship.angle = -Math.PI / 2;
      debug.ship.angVel = 0;
      debug.ship.bank = 0;
    });
    const compareProductionFixture = async (style: 'retro' | 'modern' | 'futuristic', rank: number): Promise<void> => {
      const fixture = productionShipFixtures.get(style + '|' + String(rank));
      if (fixture === undefined) {
        problems.push(label + ': missing production ship fixture for ' + style + ' rank ' + String(rank));
        return;
      }
      const c = fixture.controls;
      await setUpgrade('Core Ship Modules', 'hull', String(c.hull));
      await setUpgrade('Core Ship Modules', 'shield', String(c.shield));
      await setUpgrade('Core Ship Modules', 'engine', String(c.engine));
      await setUpgrade('Projectile Weapon', 'projDmg', String(c.projDmg));
      await setUpgrade('Projectile Weapon', 'projRate', String(c.projRate));
      await setUpgrade('Projectile Weapon', 'projRange', String(c.projRange));
      await setUpgrade('Projectile Weapon', 'projSpeed', String(c.projSpeed));
      await setUpgrade('Beam Weapon', 'beamDmg', String(c.beamDmg));
      await setUpgrade('Beam Weapon', 'beamWidth', String(c.beamWidth));
      await setUpgrade('Beam Weapon', 'beamReach', String(c.beamReach));
      await setUpgrade('Beam Weapon', 'beamSpeed', String(c.beamSpeed));
      await setUpgrade('Ion Pulse', 'ionPower', String(c.ionPower));
      // Match the live production fixture's active presentation flags as well
      // as its progression ranks: thrusting, shield raised, blaster firing and
      // beam firing. The sandbox owns these transient demo states separately.
      await page.evaluate(() => {
        const ship = (window as unknown as { __sandboxBeamPreviewDebug?: { ship: { shieldOn: boolean; beamOn: boolean; beamClosing: boolean; fireTimer: number } } }).__sandboxBeamPreviewDebug?.ship;
        if (ship === undefined) throw new Error('Sandbox live ship fixture is unavailable');
        ship.shieldOn = true;
        ship.beamOn = true;
        ship.beamClosing = false;
        ship.fireTimer = 1;
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true }));
      });
      await page.waitForTimeout(150);
      const sandboxSignature = await page.evaluate(() => {
        const layers = (window as unknown as { __sandboxShipPresentation?: { id: string; variation: number; visible: boolean; animation: string; modules: { id: string; variation: number }[] }[] }).__sandboxShipPresentation ?? [];
        return layers.filter((layer) => layer.id !== 'decal').map((layer) => [layer.id, layer.variation, layer.visible, layer.animation, layer.modules.map((module) => module.id + ':' + String(module.variation)).join(',')].join(':')).join('|');
      });
      await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', bubbles: true })));
      if (sandboxSignature !== fixture.signature) problems.push(label + ': ' + style + ' sandbox ship layers differ from production at mastery rank ' + String(rank) + '\\n  production: ' + fixture.signature + '\\n  sandbox:    ' + sandboxSignature);
    };
    const resetSandboxPresentation = async (): Promise<void> => {
      await page.evaluate(() => {
        const ship = (window as unknown as { __sandboxBeamPreviewDebug?: { ship: { beamOn: boolean; beamClosing: boolean; beamSweep: number; beamTimer: number; fireTimer: number } } }).__sandboxBeamPreviewDebug?.ship;
        if (ship !== undefined) {
          ship.beamOn = false;
          ship.beamClosing = false;
          ship.beamSweep = 0;
          ship.beamTimer = 0;
          ship.fireTimer = 0;
        }
      });
    };
    // Style and chassis controls live in the first accordion. Open it before
    // selecting Futuristic so Playwright interacts with visible controls.
    await openAccordion('Ship, Colours & Flight');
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

    // Drone controls live inside a collapsed accordion; open it before using
    // the visible UI controls to isolate the shield-opacity test.
    // Use the starter single-nose beam for deterministic centre-line obstacle probes;
    // the sandbox's default rank-10 dual beams originate at the separated wing tips.
    await setUpgrade('Beam Weapon', 'beamDmg', '1');
    await openAccordion('Showcase & Bots');
    // The sandbox starts three hostile drones automatically. Remove them before
    // checking full-health shield opacity so their attacks cannot deplete the
    // shield while the browser gate samples the live canvas.
    await page.locator('#clearDroneBtn').click();
    await page.locator('#resetShipBtn').click();

    // A drone destroyed just before the clear must not come back after it: its
    // shots would lower the shield that the parity checks below expect full.
    const droneCount = (): Promise<number> => page.evaluate(() => (window as unknown as { __sandboxBeamPreviewDebug: { drones: unknown[] } }).__sandboxBeamPreviewDebug.drones.length);
    await page.locator('#spawnDroneBtn').click();
    await page.evaluate(() => {
      for (const drone of (window as unknown as { __sandboxBeamPreviewDebug: { drones: { hp: number }[] } }).__sandboxBeamPreviewDebug.drones) drone.hp = 0;
    });
    await page.waitForFunction(() => (window as unknown as { __sandboxBeamPreviewDebug: { drones: unknown[] } }).__sandboxBeamPreviewDebug.drones.length === 0);
    await page.locator('#clearDroneBtn').click();
    await page.waitForTimeout(1200);
    check((await droneCount()) === 0, 'clearing the drones must also cancel destroyed drones that are due to respawn.');
    await page.locator('#resetShipBtn').click();

    // Exercise live circle/rectangle/band occlusion and telegraph/expired pass-through
    // against the real canvas frame loop. The sandbox exposes only this focused
    // collision trace so the browser gate can assert the segment actually drawn.
    interface BeamPreviewDebug {
      ship: { x: number; y: number; angle: number; vx: number; vy: number; beamOn: boolean; beamTimer: number };
      segments: { from: { x: number; y: number }; to: { x: number; y: number }; blocker: string | null }[];
      drones: { x: number; y: number; vx: number; vy: number; hp: number; maxHp: number; r: number; cd: number; beam: boolean }[];
    }
    const previewDebug = (): Promise<void> => page.evaluate(() => {
      const debug = (window as unknown as { __sandboxBeamPreviewDebug: BeamPreviewDebug }).__sandboxBeamPreviewDebug;
      const arena = document.getElementById('arena');
      if (arena === null) throw new Error('Sandbox arena is unavailable');
      debug.ship.x = arena.clientWidth / 2;
      debug.ship.y = arena.clientHeight / 2;
      debug.ship.angle = -Math.PI / 2;
      debug.ship.vx = 0;
      debug.ship.vy = 0;
      debug.ship.beamOn = false;
      debug.ship.beamTimer = 0;
    });
    const checkBeamPreview = async (type: 'circle' | 'rect' | 'band', state: 'live' | 'telegraph' | 'expired', gap: 'blocking' | 'aligned', expectedBlocker: string | null): Promise<void> => {
      await page.locator('#clearObstaclesBtn').click();
      await page.locator('#obstacleState').selectOption(state);
      await page.locator('#bandGapMode').selectOption(gap);
      await previewDebug();
      await page.locator(type === 'circle' ? '#spawnCircleObstacleBtn' : type === 'rect' ? '#spawnRectObstacleBtn' : '#spawnBandObstacleBtn').click();
      if (type === 'circle' && state === 'live') {
        await page.evaluate(() => {
          const debug = (window as unknown as { __sandboxBeamPreviewDebug: BeamPreviewDebug }).__sandboxBeamPreviewDebug;
          debug.drones.push({
            x: debug.ship.x,
            y: debug.ship.y - 200,
            vx: 0,
            vy: 0,
            hp: 500,
            maxHp: 500,
            r: 12,
            cd: 99,
            beam: false,
          });
        });
      }
      await page.keyboard.press('Alt');
      await page.waitForFunction((expected) => {
        const debug = (window as unknown as { __sandboxBeamPreviewDebug?: BeamPreviewDebug }).__sandboxBeamPreviewDebug;
        return debug?.segments.some((segment) => segment.blocker === expected
          && (expected !== null || Math.hypot(segment.to.x - segment.from.x, segment.to.y - segment.from.y) > 140)) === true;
      }, expectedBlocker, { timeout: 5000 });
      const trace = await page.evaluate(() => {
        const debug = (window as unknown as { __sandboxBeamPreviewDebug: BeamPreviewDebug }).__sandboxBeamPreviewDebug;
        const segment = debug.segments.at(-1);
        return segment === undefined ? null : {
          blocker: segment.blocker,
          length: Math.hypot(segment.to.x - segment.from.x, segment.to.y - segment.from.y),
        };
      });
      check(trace !== null && trace.blocker === expectedBlocker, `${type} obstacle in ${state} state should resolve blocker ${String(expectedBlocker)}.`);
      if (type === 'circle' && state === 'live') await page.screenshot({ path: join(SHOTS, 'sandbox-beam-live-circle-occlusion.png') });
      if (trace !== null && expectedBlocker === null) check(trace.length > 140, `${type} ${state} obstacle should not truncate the beam.`);
      if (trace !== null && expectedBlocker !== null) check(trace.length < 150, `${type} live obstacle should truncate the beam before its target.`);
      if (type === 'circle' && state === 'live') {
        const behindHp = await page.evaluate(() => {
          const debug = (window as unknown as { __sandboxBeamPreviewDebug: BeamPreviewDebug }).__sandboxBeamPreviewDebug;
          return debug.drones[0]?.hp ?? -1;
        });
        check(behindHp === 500, 'a drone behind a live environmental obstacle must not take beam damage.');
        await page.locator('#clearDroneBtn').click();
      }
      await previewDebug();
    };
    await checkBeamPreview('circle', 'live', 'blocking', 'circle');
    await checkBeamPreview('rect', 'live', 'blocking', 'rect');
    await checkBeamPreview('band', 'live', 'blocking', 'band');
    await checkBeamPreview('band', 'live', 'aligned', null);
    await checkBeamPreview('circle', 'telegraph', 'blocking', null);
    await checkBeamPreview('circle', 'expired', 'blocking', null);
    await page.locator('#clearObstaclesBtn').click();
    await page.screenshot({ path: join(SHOTS, 'sandbox-beam-environmental-obstacles.png') });

    // Only one sidebar accordion can be open at a time. Return to the style
    // controls; drones are gone, so the full-health baseline remains stable.
    await page.locator('.acc-head').filter({ hasText: 'Ship, Colours & Flight' }).click();
    // The sandbox mount-geometry selector is intentionally independent of
    // visual style. Match production's Futuristic mount table for this parity
    // pass rather than leaving the sandbox's Retro default selected.
    await openAccordion('Mount Positions');
    await choose('mountStyle', 'futuristic');
    check((await page.locator('#mountStyle').inputValue()) === 'futuristic', 'Futuristic sheet parity checks must use the Futuristic mount table.');

    // Use six deliberately different ranks so the browser gate proves that
    // each sheet row selects its own component's progression column.
    await setUpgrade('Core Ship Modules', 'engine', '2');
    await setUpgrade('Core Ship Modules', 'hull', '4');
    await setUpgrade('Core Ship Modules', 'shield', '7');
    await setUpgrade('Projectile Weapon', 'projDmg', '6');
    await setUpgrade('Beam Weapon', 'beamDmg', '8');
    await setUpgrade('Ion Pulse', 'ionPower', '3');

    check(!(await hidden('chassisPresetRow')), 'Futuristic 3D must show the chassis preset.');
    check(await hidden('hullColorRow') && await hidden('decalColorRow'), 'Futuristic 3D must hide editable hull and decal colours.');
    await previewDebug();
    await page.screenshot({ path: join(SHOTS, 'sandbox-futuristic-hunter.png') });

    // Each fixed Futuristic chassis owns its own orientation and mapper settings.
    const expected: Record<string, string> = { comet: 'down', hunter: 'down', shadow: 'down', striker: 'down', thunder: 'down' };
    for (const [preset, orientation] of Object.entries(expected)) {      await openAccordion('Ship, Colours & Flight');
      await choose('chassisPreset', preset);
      await waitForActiveSheets(preset);
      // Mapper controls live in the second accordion; open it explicitly
      // before changing orientation, shield placement, or crosshair settings.
      await openAccordion('Ship Pictures & Files');
      // Drones and enemy projectiles were cleared above, so shield HP remains
      // at the repaired baseline throughout the preset loop.
      check((await page.locator('#orientation').inputValue()) === orientation, `${preset} hull orientation should load from its own preset settings.`);
      await setRange('shieldY', preset === 'hunter' ? '12' : '0');
      await setRange('shieldScale', preset === 'striker' ? '160' : '145');
      await page.locator('#showCrosshair').setChecked(preset === 'shadow');
      await page.locator('#orientation').dispatchEvent('change');
      await page.evaluate(() => {
        const target = window as unknown as { __shipDrawRotations: number[]; __shipDrawAlphas: number[]; __shipDrawSources: number[]; __shipDrawSourceY: number[]; __shipDrawSourceX: number[]; __shipDrawDestinationX: number[]; __shipDrawDestinationY: number[]; __shipDrawDestinationW: number[]; __shipDrawDestinationH: number[]; __shipDrawCompositeOperations: GlobalCompositeOperation[] };
        target.__shipDrawRotations.length = 0;
        target.__shipDrawAlphas.length = 0;
        target.__shipDrawSources.length = 0;
        target.__shipDrawSourceY.length = 0;
        target.__shipDrawSourceX.length = 0;
        target.__shipDrawDestinationX.length = 0;
        target.__shipDrawDestinationY.length = 0;
        target.__shipDrawDestinationW.length = 0;
        target.__shipDrawDestinationH.length = 0;
        target.__shipDrawCompositeOperations.length = 0;
      });
      await page.waitForFunction(() => ((window as unknown as { __shipDrawRotations?: number[] }).__shipDrawRotations?.length ?? 0) >= 6);
      const draws = await page.evaluate(() => {
        const target = window as unknown as { __shipDrawRotations: number[]; __shipDrawAlphas: number[]; __shipDrawSources: number[]; __shipDrawSourceY: number[]; __shipDrawSourceX: number[]; __shipDrawDestinationX: number[]; __shipDrawDestinationY: number[]; __shipDrawDestinationW: number[]; __shipDrawDestinationH: number[]; __shipDrawCompositeOperations: GlobalCompositeOperation[] };
        const groups = new Map<number, { x: number; y: number; dx: number; dy: number; dw: number; dh: number; alpha: number; composite: GlobalCompositeOperation; rotation: number }[]>();
        target.__shipDrawSources.forEach((source, index) => {
          const values = groups.get(source) ?? [];
          values.push({ x: target.__shipDrawSourceX[index] ?? 0, y: target.__shipDrawSourceY[index] ?? 0, dx: target.__shipDrawDestinationX[index] ?? 0, dy: target.__shipDrawDestinationY[index] ?? 0, dw: target.__shipDrawDestinationW[index] ?? 0, dh: target.__shipDrawDestinationH[index] ?? 0, alpha: target.__shipDrawAlphas[index] ?? 0, composite: target.__shipDrawCompositeOperations[index] ?? 'source-over', rotation: target.__shipDrawRotations[index] ?? 0 });
          groups.set(source, values);
        });
        const sheetDraws = [...groups.values()].sort((a, b) => b.length - a.length)[0] ?? [];
        const rows = [...new Set(sheetDraws.map((draw) => draw.y))].sort((a, b) => a - b);
        const shieldY = rows[1];
        const shieldDraws = sheetDraws.filter((draw) => draw.y === shieldY);
        const rowColumns = rows.map((y) => [...new Set(sheetDraws.filter((draw) => draw.y === y).map((draw) => draw.x))]);
        const rowDestinations = rows.map((y) => sheetDraws.filter((draw) => draw.y === y).at(-1) ?? null);
        return { rotations: target.__shipDrawRotations.slice(-6), shieldAlphas: shieldDraws.map((draw) => draw.alpha), shieldComposites: shieldDraws.map((draw) => draw.composite), shieldRotations: shieldDraws.map((draw) => draw.rotation), sheetRowCount: rows.length, rowColumns, rowDestinations };
      });
      const expectedHullRotation = orientation === 'up' ? 2 : 1;
      check(draws.rowDestinations[0]?.rotation === expectedHullRotation, `${preset} hull sprite should follow its own configured orientation.`);
      check(draws.rotations.length === 6, `${preset} should compose all six independently upgradeable ship layers.`);
      check(draws.sheetRowCount === 6, `${preset} should draw all six distinct ship-sheet component rows.`);
      check(draws.rowColumns.length === 6 && draws.rowColumns.every((columns) => columns.length === 1), `${preset} should keep one stable progression column per component row.`);
      check(new Set(draws.rowColumns.map((columns) => columns[0])).size === 6, `${preset} should use six distinct progression columns for the six independently ranked components.`);
      check(draws.shieldAlphas.length > 0 && draws.shieldAlphas.every((alpha) => Math.abs(alpha - 1) < 0.001), `${preset} shield sprite should use full opacity at full shield integrity.`);
      check(draws.shieldComposites.length > 0 && draws.shieldComposites.every((composite) => composite === 'source-over'), `${preset} shield sprite should use normal source-over compositing like the production renderer.`);
      const expectedShieldRotation = preset === 'shadow' ? 2 : 1;
      check(draws.shieldRotations.length > 0 && draws.shieldRotations.every((rotation) => rotation === expectedShieldRotation), `${preset} shield sprite should follow its configured orientation independently of the hull.`);
      if (preset === 'hunter') {
        // Perturb the Futuristic mount anchors and verify that the rendered
        // engine/projectile/beam sheet destinations move by the expected
        // (-y, x) transform. This catches stale or wrong-style mount tables.
        const original = {
          engineX: await page.locator('#mountEngineX').inputValue(),
          engineY: await page.locator('#mountEngineY').inputValue(),
          noseX: await page.locator('#mountNoseX').inputValue(),
          wingX: await page.locator('#mountWingX').inputValue(),
          thirdX: await page.locator('#mountThirdX').inputValue(),
          emitterX: await page.locator('#mountEmitterX').inputValue(),
          tipX: await page.locator('#mountTipX').inputValue(),
        };
        const shifted = (value: string): string => String(Number(value) + 0.10);
        await setRange('mountEngineX', '-0.16');
        await setRange('mountEngineY', '0.10');
        // Move every physical anchor for each active weapon layer equally.
        // The sheet artwork is now centred on the active module set, which
        // may be nose, wing, or combined mounts depending on progression.
        await setRange('mountNoseX', shifted(original.noseX));
        await setRange('mountWingX', shifted(original.wingX));
        await setRange('mountThirdX', shifted(original.thirdX));
        await setRange('mountEmitterX', shifted(original.emitterX));
        await setRange('mountTipX', shifted(original.tipX));
        await page.evaluate(() => {
          const target = window as unknown as { __shipDrawRotations: number[]; __shipDrawAlphas: number[]; __shipDrawSources: number[]; __shipDrawSourceY: number[]; __shipDrawSourceX: number[]; __shipDrawDestinationX: number[]; __shipDrawDestinationY: number[]; __shipDrawDestinationW: number[]; __shipDrawDestinationH: number[]; __shipDrawCompositeOperations: GlobalCompositeOperation[] };
          target.__shipDrawRotations.length = 0;
          target.__shipDrawAlphas.length = 0;
          target.__shipDrawSources.length = 0;
          target.__shipDrawSourceY.length = 0;
          target.__shipDrawSourceX.length = 0;
          target.__shipDrawDestinationX.length = 0;
          target.__shipDrawDestinationY.length = 0;
          target.__shipDrawDestinationW.length = 0;
          target.__shipDrawDestinationH.length = 0;
          target.__shipDrawCompositeOperations.length = 0;
        });
        await page.waitForFunction(() => ((window as unknown as { __shipDrawRotations?: number[] }).__shipDrawRotations?.length ?? 0) >= 6, null, { timeout: 5000 });
        const moved = await page.evaluate(() => {
          const target = window as unknown as { __shipDrawSources: number[]; __shipDrawSourceY: number[]; __shipDrawDestinationX: number[]; __shipDrawDestinationY: number[]; __shipDrawDestinationW: number[]; __shipDrawDestinationH: number[] };
          const groups = new Map<number, { y: number; dx: number; dy: number; dw: number; dh: number }[]>();
          target.__shipDrawSources.forEach((source, index) => {
            const values = groups.get(source) ?? [];
            values.push({ y: target.__shipDrawSourceY[index] ?? 0, dx: target.__shipDrawDestinationX[index] ?? 0, dy: target.__shipDrawDestinationY[index] ?? 0, dw: target.__shipDrawDestinationW[index] ?? 0, dh: target.__shipDrawDestinationH[index] ?? 0 });
            groups.set(source, values);
          });
          const sheetDraws = [...groups.values()].sort((a, b) => b.length - a.length)[0] ?? [];
          const rows = [...new Set(sheetDraws.map((draw) => draw.y))].sort((a, b) => a - b);
          return rows.map((y) => sheetDraws.filter((draw) => draw.y === y).at(-1) ?? null);
        });
        const baseline = draws.rowDestinations;
        const hullSize = (baseline[2]?.dw ?? 0) / 0.62;
        const close = (actual: number, expected: number): boolean => Math.abs(actual - expected) < 0.15;
        check(baseline.length === 6 && moved.length === 6 && hullSize > 0, 'Futuristic mount-offset probe should capture all six sheet rows.');
        if (baseline[2] != null && moved[2] != null && baseline[3] != null && moved[3] != null && baseline[4] != null && moved[4] != null) {
          check(close(moved[2].dx - baseline[2].dx, -0.10 * hullSize), 'Futuristic engine mount Y should shift the engine sheet layer along canvas X.');
          check(close(moved[2].dy - baseline[2].dy, 0.20 * hullSize), 'Futuristic engine mount X should shift the engine sheet layer along canvas Y.');
          check(close(moved[3].dy - baseline[3].dy, 0.10 * hullSize), 'Futuristic nose-blaster mount X should shift the projectile sheet layer along canvas Y.');
          check(close(moved[4].dy - baseline[4].dy, 0.10 * hullSize), 'Futuristic nose-emitter mount X should shift the beam sheet layer along canvas Y.');
        }
        await setRange('mountEngineX', original.engineX);
        await setRange('mountEngineY', original.engineY);
        await setRange('mountNoseX', original.noseX);
        await setRange('mountWingX', original.wingX);
        await setRange('mountThirdX', original.thirdX);
        await setRange('mountEmitterX', original.emitterX);
        await setRange('mountTipX', original.tipX);
      }
      // Reset the live preview to the actual arena centre before visual capture;
      // prior movement/beam probes must not leave the next chassis clipped at an edge.
      await previewDebug();
      const previewPosition = await page.evaluate(() => {
        const ship = (window as unknown as { __sandboxBeamPreviewDebug: BeamPreviewDebug }).__sandboxBeamPreviewDebug.ship;
        const arena = document.getElementById('arena');
        if (arena === null) throw new Error('Sandbox arena is unavailable');
        return { dx: Math.abs(ship.x - arena.clientWidth / 2), dy: Math.abs(ship.y - arena.clientHeight / 2) };
      });
      check(previewPosition.dx < 1 && previewPosition.dy < 1, `${preset} preview ship should be centred before visual capture.`);
      await page.screenshot({ path: join(SHOTS, `sandbox-futuristic-${preset}.png`) });
      if (preset === 'comet') await captureMobile('sandbox-futuristic-comet-mobile.png');

      check((await page.locator('#telemetry').textContent())?.includes('_topdown.webp') === true, `${preset} should render the single top-down sheet while banking.`);
    }

    // Production-schema export must satisfy the shared schema, including the
    // required per-design shield orientation, and survive import/export intact.
    const exportGameAppearance = async (): Promise<Record<string, unknown>> => {
      // Export controls are inside the mapper accordion. Earlier rendering
      // checks switch among accordions, so reopen it before every export.
      await openAccordion('Ship Pictures & Files');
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
      await page.locator('#exportGameAppearanceConfigBtn').click();
      await page.waitForFunction(() => {
        const status = document.querySelector('#presetConfigStatus')?.textContent ?? '';
        const target = window as typeof window & { __lastAppearanceExportBlob?: Blob };
        return status.length > 0 && target.__lastAppearanceExportBlob instanceof Blob;
      }, null, { timeout: 10000 });
      const status = await page.locator('#presetConfigStatus').textContent();
      if (!status?.startsWith('Game appearance settings exported')) {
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
      await openAccordion('Ship Pictures & Files');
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
      await page.locator('#exportPresetConfigBtn').click();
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

    await openAccordion('Mount Positions');
    await choose('mountStyle', 'futuristic');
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

    // Restore the baseline appearance before the remaining independent style
    // and asset-mapper checks continue.
    await sandboxRoundTrip(page, root, check);
    await sandboxBots(page, check);
    const showroom = await browser.newPage();
    watch(showroom, 'sandbox/showroom.html');
    await serveGameSetup(showroom);
    await sandboxShowroom(showroom, origin, SHOTS, check);
    await showroom.close();
    check(await page.locator('input[data-k="shield"]').inputValue() === '7', 'the upgrade sliders should survive the reloads.');
    for (const id of ['hull', 'shield', 'engine']) await setUpgrade('Core Ship Modules', id, '10');
    await setUpgrade('Projectile Weapon', 'projDmg', '10');
    await setUpgrade('Beam Weapon', 'beamDmg', '10');
    await importProductionAppearance(firstAppearanceExport, 'restore-baseline-ship-appearance.json');

    // The obstacle and beam-preview probes above can run long enough for
    // transient sandbox damage to occur. Reset through the visible controls so
    // this independent CSS fallback assertion starts at full shield integrity.
    await openAccordion('Showcase & Bots');
    await page.locator('#clearDroneBtn').click();
    await page.locator('#resetShipBtn').click();

    // Exercise the missing-sheet fallback and verify the same canvas painter
    // used by production, rather than a separate CSS approximation.
    await openAccordion('Ship, Colours & Flight');
    await choose('shieldSource', 'css');
    await page.waitForFunction(() => {
      const shield = document.querySelector<HTMLElement>('#css-shield');
      const strokes = (window as unknown as { __sandboxShieldStrokes?: { radius: number; width: number }[] }).__sandboxShieldStrokes ?? [];
      return shield !== null && getComputedStyle(shield).display === 'none'
        && strokes.some((entry) => Math.abs(entry.radius - 54) < 0.08 && Math.abs(entry.width - 7.15) < 0.08);
    });
    const shieldFallback = await page.evaluate(() => {
      const strokes = (window as unknown as {
        __sandboxShieldStrokes?: { radius: number; width: number; alpha: number; color: string; shadowBlur: number }[];
      }).__sandboxShieldStrokes ?? [];
      return strokes.filter((entry) => Math.abs(entry.radius - 54) < 0.08);
    });
    const baseShieldStroke = shieldFallback.find((entry) => Math.abs(entry.width - 7.15) < 0.08);
    const innerShieldStroke = shieldFallback.find((entry) => Math.abs(entry.width - 2.5) < 0.08);
    check(baseShieldStroke !== undefined, 'Futuristic canvas shield fallback should preserve the full-HP base thickness plus the level-10 variation bonus.');
    check(innerShieldStroke !== undefined, 'Futuristic canvas shield fallback should draw the shared inner rim.');
    if (baseShieldStroke !== undefined) {
      check(baseShieldStroke.color === '#eaffe0' || baseShieldStroke.color === 'rgb(234, 255, 224)', 'Futuristic canvas shield fallback should use the shared SHIELD_RIM tint.');
      check(Math.abs(baseShieldStroke.alpha - 0.9) < 0.01, 'Futuristic canvas shield fallback should use the shared Futuristic glow alpha.');
      check(baseShieldStroke.shadowBlur === 0, 'Futuristic canvas shield fallback should not add a shadow glow.');
    }
    await page.screenshot({ path: join(SHOTS, 'sandbox-futuristic-canvas-shield-fallback.png') });

    await stageOfTheGame(page, (condition, message) => { check(condition, message); });
    await resetSandboxPresentation();
    await choose('visualStyle', '2d');
    // The Futuristic default intentionally has decals disabled. Enable them
    // explicitly before testing independent Modern hull/decal colour editing.
    await page.locator('#decalNone').uncheck();
    check(await hidden('chassisPresetRow'), 'Modern 2D must hide the 3D chassis preset.');
    check(!(await hidden('hullColorRow')) && !(await hidden('decalColorRow')), 'Modern 2D must show hull and decal colours.');

    // Inspect the live SVG output rather than relying only on the unit-tested
    // SVG builder. Exercise rank, independent colours, and rapid decal toggles.
    await openAccordion('Ship, Colours & Flight');
    const readModernSvg = async (): Promise<{ wings: string; markup: string }> => page.locator('#svg-rig > svg').evaluate((svg) => ({
      wings: svg.querySelector('[data-part="hull"] g g')?.getAttribute('transform') ?? '',
      markup: svg.outerHTML,
    }));
    await page.locator('#hullColor').fill('#112233');
    await page.locator('#decalColor').fill('#445566');
    await page.keyboard.down('KeyW');
    await page.keyboard.down('AltLeft');
    await page.keyboard.down('Space');
    await compareProductionFixture('modern', 1);
    await openAccordion('Ship, Colours & Flight');
    await page.waitForFunction(() => document.querySelector('#svg-rig [data-part="hull"] g g')?.getAttribute('transform')?.includes('scale(0.620)') === true);
    let modernSvg = await readModernSvg();
    check(modernSvg.wings.includes('scale(0.620)'), 'Modern rank 1 should render the smallest wings.');
    check(modernSvg.markup.includes('#112233') && modernSvg.markup.includes('#445566'), 'Modern SVG should apply independent hull and decal colours.');
    await centerSandboxShip();
    await page.screenshot({ path: join(SHOTS, 'sandbox-modern-rank-1.png') });

    await compareProductionFixture('modern', 5);
    await openAccordion('Ship, Colours & Flight');
    await centerSandboxShip();
    await page.screenshot({ path: join(SHOTS, 'sandbox-modern-rank-5.png') });

    await page.locator('#hullColor').fill('#223344');
    await page.locator('#decalColor').fill('#667788');
    await compareProductionFixture('modern', 10);
    await openAccordion('Ship, Colours & Flight');
    await page.waitForFunction(() => document.querySelector('#svg-rig [data-part="hull"] g g')?.getAttribute('transform')?.includes('scale(1.000)') === true);
    modernSvg = await readModernSvg();
    check(modernSvg.wings.includes('scale(1.000)'), 'Modern rank 10 should render the full wings.');
    check(modernSvg.markup.includes('#223344') && modernSvg.markup.includes('#667788'), 'Rapid hull/decal colour changes should update the live SVG.');
    await centerSandboxShip();
    await page.screenshot({ path: join(SHOTS, 'sandbox-modern-rank-10.png') });
    await page.keyboard.up('Space');
    await page.keyboard.up('AltLeft');
    await page.keyboard.up('KeyW');

    await page.locator('#decalNone').check();
    await page.waitForFunction(() => {
      const markup = document.querySelector('#svg-rig svg')?.outerHTML ?? '';
      return markup.includes('#223344') && !markup.includes('#667788');
    });
    modernSvg = await readModernSvg();
    check(modernSvg.markup.includes('#223344') && !modernSvg.markup.includes('#667788'), 'Decal-off mode must remove the previous decal colour from live SVG artwork.');
    await page.screenshot({ path: join(SHOTS, 'sandbox-modern-decal-off.png') });

    await page.locator('#decalNone').uncheck();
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
    await openAccordion('Ship Pictures & Files');
    await choose('orientation', 'up');
    await page.screenshot({ path: join(SHOTS, 'sandbox-retro-8bit.png') });
    await captureMobile('sandbox-retro-8bit-mobile.png');
    await reloadSandbox(page);
    check((await page.locator('#visualStyle').inputValue()) === '8bit', 'visual style should persist after reload.');
    check((await page.locator('#orientation').inputValue()) === 'up', '8-Bit orientation should persist after reload.');
    await openAccordion('Ship, Colours & Flight');
    await choose('visualStyle', '3d');
    for (const [preset, orientation] of Object.entries(expected)) {
      await choose('chassisPreset', preset);
      await openAccordion('Ship Pictures & Files');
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

    page.once('dialog', (dialog) => { dialog.accept().catch((error: unknown) => { problems.push(`${label}: reset confirmation failed: ${String(error)}`); }); });
    await page.locator('#resetPresetConfigBtn').click();
    check((await page.locator('#visualStyle').inputValue()) === '8bit', 'reset should restore the configured Retro default.');
    check((await page.locator('#chassisPreset').inputValue()) === 'hunter', 'reset should restore the Hunter chassis preset.');
    check((await page.evaluate(() => localStorage.getItem('star-eater-sandbox-preset-config-v1'))) === null, 'reset should clear saved configuration.');
  } catch (error) {
    problems.push(`${label}: browser test failed: ${error instanceof Error ? error.message : String(error)}`);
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

async function mockAceAccount(context: BrowserContext, locale: string): Promise<readonly VisualStyleId[]> {
  const language = locale === 'hr-HR' ? 'hr' : 'en';
  const me = {
    nickname: 'BROWSERTEST',
    role: 'player',
    tier: 'ace',
    locale: language,
    rights: [
      'playCampaign', 'playEndless', 'shipBaseColour', 'shipDecalColour',
      'campaignAutosave', 'endlessAutosave', 'saveTokens', 'profile',
      'styleModern', 'styleFuturistic',
    ],
  };
  let profile = {
    nickname: 'BROWSERTEST',
    email: 'browser-visual@example.test',
    tier: 'ace',
    avatarSeed: 12345,
    country: null,
    locale: language,
    public: false,
    joinedAt: 1766000000,
    nicknameChangeAt: null,
    shipBase: 'gold',
    shipDecal: null,
    shipBaseCustom: null,
    shipDecalCustom: null,
    visualStyle: 'retro',
    futuristicDesign: 'comet',
    tokens: { save: 2, load: 0, nickname: 1, pilot: 1 },
  };
  await serveGameSetup(context);
  await serveSanta(context);
  const painted = await servePilot(context);
  await context.route('**/api/v1/me', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(me) });
    } else {
      await route.continue();
    }
  });
  await context.route('**/api/v1/me/profile', async (route) => {
    if (route.request().method() === 'PATCH') {
      const update = JSON.parse(route.request().postData() ?? '{}') as Partial<typeof profile>;
      profile = { ...profile, ...update };
    }
    if (route.request().method() === 'GET' || route.request().method() === 'PATCH') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(profile) });
    } else {
      await route.continue();
    }
  });
  await context.route('**/api/v1/me/sessions', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sessions: [] }) });
  });
  await context.route('**/api/v1/me/stats', async (route) => {
    const body = route.request().method() === 'POST'
      ? { earned: [] }
      : { stats: {}, streak: { current: 0, best: 0 }, longestSessionS: 0, achievements: [] };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await context.route('**/api/v1/me/saves', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ saves: [], tokens: { save: 0, load: 0, pilot: 0 } }),
    });
  });
  let runSequence = 0;
  await context.route('**/api/v1/boards/**', async (route) => {
    const board = route.request().url().includes('/boards/endless') ? 'endless' : 'campaign';
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ board, entries: [] }),
    });
  });
  await context.route('**/api/v1/runs', async (route) => {
    const payload = JSON.parse(route.request().postData() ?? '{}') as { mode: 'campaign' | 'endless' };
    runSequence += 1;
    const issuedAt = Math.floor(Date.now() / 1000);
    const runId = `00000000-0000-4000-8000-${String(runSequence).padStart(12, '0')}`;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ runId, seed: 12345, mode: payload.mode, issuedAt, expiresAt: issuedAt + 3600 }),
    });
  });
  await context.route('**/api/v1/scores', async (route) => {
    const payload = JSON.parse(route.request().postData() ?? '{}') as { name: string; mode: 'campaign' | 'endless' };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ accepted: true, name: payload.name, board: payload.mode, rank: null, weeklyRank: null }),
    });
  });
  return painted;
}

/** The slice of the browser-test API (`js/main.ts`) the Stage 1 scenarios drive. */
interface StageWindow {
  readonly __STAR_EATER_TEST__: {
    world: () => {
      run: { playTime: number };
      player: { facing: number; warped: number; health: { shieldMax: number } | null };
      powers: { shield: { status: string }; ring: object | null };
      bosses: { dead: boolean; vulnerable: number; transition: number; pos: { x: number; y: number }; prev: { x: number; y: number } }[];
      purpleWaves: object[];
      events: { emit: (type: 'player:hit', event: { livesLeft: number; source: string; hullDestroyed: boolean }) => void };
    };
    activeStyle: () => string;
    applyFixture: (rank: number) => void;
    showNoticeFixture: () => void;
    applyBossFlashCutsceneFixture: () => void;
    applyWreckFixture: () => void;
    pause: () => void;
    resume: () => void;
    render: () => void;
  };
}

/** Load a level 15 boss run in Modern, and hold until its boss is in the world. */
/**
 * Compare the visible game text with the string table of the browser's
 * language. The style was changed in settings first, which once turned a
 * Croatian game into an English one.
 */
async function inspectLanguage(page: Page, locale: string): Promise<{ lang: string; formLanguage: string; checked: number; wrong: string[]; notice: string; noticeTranslated: boolean }> {
  const strings: Readonly<Record<string, string>> = locale === 'hr-HR' ? stringsHr : stringsEn;
  const found = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    formLanguage: document.querySelector<HTMLSelectElement>('#set-locale')?.value ?? '',
    notice: document.querySelector<HTMLElement>('#notice')?.innerText ?? '',
    labels: [...document.querySelectorAll<HTMLElement>('.game [data-i18n]')]
      .filter((node) => node.checkVisibility())
      .map((node) => ({ key: node.dataset['i18n'] ?? '', text: node.textContent })),
  }));
  const { labels, ...rest } = found;
  return {
    ...rest,
    checked: labels.length,
    wrong: labels.filter(({ key, text }) => strings[key] !== text).map(({ key, text }) => `${key}: ${text}`),
    noticeTranslated: (strings['announce.unlocked'] ?? '{power}').split('{power}').every((part) => found.notice.includes(part)),
  };
}

/** Choose a style in the profile, the way a signed-in player does, from the start screen. */
async function chooseStyle(page: Page, style: CheckedStyle): Promise<void> {
  await page.click('#intro-profile');
  await page.waitForSelector('#dlg-profile[open]');
  await page.waitForFunction((wanted) =>
    document.querySelector<HTMLOptionElement>(`#profile-style option[value="${wanted}"]`)?.disabled === false, style);
  await page.selectOption('#profile-style', style);
  await page.waitForFunction((wanted) =>
    document.body.dataset['style'] === wanted && (window as unknown as StageWindow).__STAR_EATER_TEST__.activeStyle() === wanted, style);
  await page.click('#dlg-profile .holo-close');
  await page.waitForSelector('#dlg-profile', { state: 'hidden' });
}

/** Change one setting and change it back: the whole form is stored each time, the language too. */
async function changeASetting(page: Page): Promise<void> {
  await page.click('#intro-settings');
  await page.waitForSelector('#dlg-settings[open]');
  for (let turn = 0; turn < 2; turn += 1) await page.click('label[for="set-music-muted"]');
  await page.click('#dlg-settings .holo-close');
  await page.waitForSelector('#dlg-settings', { state: 'hidden' });
}

async function startStage1Run(page: Page, origin: string): Promise<void> {
  await page.goto(origin + NO_SCENES + '&invincible&level=15', { waitUntil: 'networkidle' });
  await declineSanta(page);
  await page.waitForSelector('#dlg-intro[open]');
  await chooseStyle(page, 'modern');
  await changeASetting(page);
  await startCampaign(page);
  await page.waitForFunction(() => {
    const world = (window as unknown as StageWindow).__STAR_EATER_TEST__.world() as ReturnType<StageWindow['__STAR_EATER_TEST__']['world']> | null;
    return world?.bosses.some((boss) => !boss.dead) ?? false;
  });
}

/** Resume a held run and wait until the simulation really advances. */
async function resumeStage1Run(page: Page): Promise<void> {
  const before = await page.evaluate(() => {
    const api = (window as unknown as StageWindow).__STAR_EATER_TEST__;
    api.resume();
    return api.world().run.playTime;
  });
  await page.waitForFunction((time) => (window as unknown as StageWindow).__STAR_EATER_TEST__.world().run.playTime > time, before);
}

/**
 * Change style mid-run. The profile opens only from the start screen, so its
 * list is set while the run is paused: a run must survive a style change,
 * which sign-in and season changes also cause.
 */
async function switchStage1Style(page: Page, style: CheckedStyle, reduceMotion = false): Promise<void> {
  await resumeStage1Run(page);
  await page.click('#btn-pause');
  await page.waitForSelector('#dlg-pause[open]');
  await page.click('#pause-settings');
  await page.waitForSelector('#dlg-settings[open]');
  await page.locator('#profile-style').evaluate((list, wanted) => {
    if (!(list instanceof HTMLSelectElement)) throw new Error('The style list is missing');
    list.value = wanted;
    list.dispatchEvent(new Event('change', { bubbles: true }));
  }, style);
  await page.click('#settings-tab-game');
  if (reduceMotion) await page.check('#set-motion');
  await page.waitForFunction(({ wanted, still }) =>
    document.body.dataset['style'] === wanted &&
    (window as unknown as StageWindow).__STAR_EATER_TEST__.activeStyle() === wanted &&
    document.body.classList.contains('reduced-motion') === still, { wanted: style, still: reduceMotion });
  await page.keyboard.press('Escape');
  await page.waitForSelector('#dlg-pause[open]');
  await page.click('#dlg-pause button[value="resume"]');
  await page.waitForSelector('#dlg-pause', { state: 'hidden' });
  await resumeStage1Run(page);
}

/**
 * Hold the run on one frame with every effect live: the fixture world, a real
 * `player:hit` and a notice. The hit tint decays within a second of play, so
 * a screenshot of a running game would miss it.
 *
 * `canvasOverlay` tells who paints the overlay effects: the warp border comes
 * only from the canvas overlay presenter, so its colour reaches the edge of the
 * arena canvas in Retro and Futuristic and must not in Modern. Returns whether
 * the canvas painted it.
 */
async function holdStage1Effects(page: Page): Promise<boolean> {
  const canvasOverlay = await page.evaluate(() => {
    const api = (window as unknown as StageWindow).__STAR_EATER_TEST__;
    const arena = document.querySelector<HTMLCanvasElement>('#arena');
    if (arena === null) throw new Error('The arena canvas is missing');
    api.pause();
    api.applyFixture(1);
    const world = api.world();
    // Read a copy: reading the arena back would change how Chromium draws it.
    const copy = document.createElement('canvas');
    copy.width = arena.width;
    copy.height = arena.height;
    const ctx = copy.getContext('2d', { willReadFrequently: true });
    if (ctx === null) throw new Error('Canvas 2D is not available for the overlay probe');
    const borderPainted = (warped: number): boolean => {
      world.player.warped = warped;
      api.render();
      ctx.clearRect(0, 0, copy.width, copy.height);
      ctx.drawImage(arena, 0, 0);
      const scale = Math.min(copy.width / 1280, copy.height / 720);
      const [red = 0, green = 0, blue = 0, alpha = 0] = ctx.getImageData(Math.round((copy.width - 1280 * scale) / 2 + 4 * scale), Math.round(copy.height * 0.45), 1, 1).data;
      return alpha > 240 && Math.abs(red - 199) < 12 && Math.abs(green - 125) < 12 && blue > 240;
    };
    const painted = borderPainted(1);
    if (borderPainted(0)) throw new Error('The warp border stayed on the arena canvas after the warp ended');
    world.events.emit('player:hit', { livesLeft: 1, source: 'projectile', hullDestroyed: false });
    if (document.querySelector<HTMLElement>('#notice')?.hidden !== false) api.showNoticeFixture();
    api.render();
    return painted;
  });
  await settleNotice(page);
  return canvasOverlay;
}

/** Let the notice finish its entry animation, so it is captured at full strength. */
async function settleNotice(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const notice = document.querySelector<HTMLElement>('#notice');
    return notice !== null && !notice.hidden && notice.getAnimations().every((animation) => animation.playState === 'finished');
  });
}

/** What a player can see and reach right now, read from layout rather than from markup alone. */
async function inspectStage1(page: Page): Promise<{
  tint: number; flash: number; effectNodes: number; notice: boolean; noticeAboveEffects: boolean; pause: boolean; mute: boolean;
  arenaReachable: boolean; hudReadable: boolean; retroCanvas: boolean; retroPainted: boolean; effectsPointerEvents: string | null;
}> {
  return page.evaluate(() => {
    const layer = document.querySelector<HTMLElement>('.modern-effects-layer');
    const notice = document.querySelector<HTMLElement>('#notice');
    const arena = document.querySelector<HTMLCanvasElement>('#arena');
    const retro = document.querySelector<HTMLCanvasElement>('.retro-hud-layer');
    const score = document.querySelector<HTMLElement>('#hud-score')?.closest<HTMLElement>('.hud-item') ?? null;
    if (notice === null || arena === null || score === null) throw new Error('The game markup is incomplete');
    const topAt = (element: Element): Element | null => {
      const box = element.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    };
    const reachable = (selector: string): boolean => {
      const element = document.querySelector(selector);
      return element?.contains(topAt(element)) ?? false;
    };
    const opacityOf = (selector: string): number => Number(layer?.querySelector(selector)?.getAttribute('opacity') ?? 0);
    const noticeBox = notice.getBoundingClientRect();
    let retroPainted = false;
    if (retro !== null && !retro.hidden) {
      const box = score.getBoundingClientRect();
      const base = retro.getBoundingClientRect();
      const scale = retro.width / base.width;
      const pixels = retro.getContext('2d')?.getImageData((box.x - base.x) * scale, (box.y - base.y) * scale, box.width * scale, box.height * scale).data;
      // The row holds its dark plate and bright text, not one flat fill.
      const reds = new Set<number>();
      if (pixels !== undefined) for (let i = 0; i < pixels.length; i += 4) if ((pixels[i + 3] ?? 0) > 0) reds.add(pixels[i] ?? 0);
      retroPainted = reds.size > 2 && Math.max(...reds) > 200;
    }
    return {
      tint: opacityOf('rect[fill="#ff283c"]'),
      flash: opacityOf('rect[fill="#fff"]'),
      effectNodes: (layer?.querySelector('svg')?.childElementCount ?? 0) + document.querySelectorAll('.modern-effect:not([hidden])').length,
      notice: !notice.hidden && getComputedStyle(notice).opacity === '1' && notice.textContent.trim() !== '' &&
        noticeBox.width > 0 && noticeBox.left >= 0 && noticeBox.right <= innerWidth,
      noticeAboveEffects: layer !== null && (layer.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      pause: reachable('#btn-pause'),
      mute: reachable('#btn-mute'),
      arenaReachable: topAt(arena) === arena,
      hudReadable: getComputedStyle(score).opacity === '1' && score.getBoundingClientRect().width > 0,
      retroCanvas: retro !== null && !retro.hidden && getComputedStyle(retro).display !== 'none',
      retroPainted,
      effectsPointerEvents: layer === null ? null : getComputedStyle(layer).pointerEvents,
    };
  });
}

const WORLD_EFFECTS = ['purpleWave', 'ionRing', 'bossGlow', 'bossTransition', 'wreck'] as const;
type WorldEffect = (typeof WORLD_EFFECTS)[number];

/**
 * Turn each world effect on alone and compare pixels and SVG nodes with the
 * frame without it, to find which layers paint it. The run is held, so the
 * only difference between the two frames is the effect. It ends with all of
 * them on, spread over the arena, for the screenshot.
 */
async function paintedBy(page: Page): Promise<{ painters: Record<string, string>; steady: boolean; gradients: number; home: { x: number; y: number } }> {
  return page.evaluate((effects) => {
    const api = (window as unknown as StageWindow).__STAR_EATER_TEST__;
    const arena = document.querySelector<HTMLCanvasElement>('#arena');
    const svg = document.querySelector('.modern-effects-layer svg');
    if (arena === null || svg === null) throw new Error('A render layer is missing');
    const random = Math.random;
    // Flames and sparks jitter by chance on every frame, which would hide the effect under test.
    Math.random = () => 0.5;
    try {
      const boss = (): ReturnType<StageWindow['__STAR_EATER_TEST__']['world']>['bosses'][number] => {
        const found = api.world().bosses.find((entry) => !entry.dead);
        if (found === undefined) throw new Error('The effect probe needs a live boss');
        return found;
      };
      const place = (x: number, y: number): void => {
        boss().pos = { x, y };
        boss().prev = { x, y };
      };
      const clear = (): void => {
        api.applyFixture(1);
        api.world().purpleWaves = [];
        api.world().powers.ring = null;
        boss().vulnerable = 0;
        boss().transition = 0;
        place(300, 540);
      };
      const turnOn: Record<WorldEffect, () => void> = {
        purpleWave: () => { api.world().purpleWaves = [{ origin: { x: 640, y: 360 }, radius: 90, maxRadius: 180 }]; },
        ionRing: () => {
          api.world().powers.ring = { origin: { x: 980, y: 540 }, radius: 80, maxRadius: 160, age: 0.1, pulseId: 1, expand: 0.4, damage: 0, push: 0, secondary: false };
        },
        bossGlow: () => { boss().vulnerable = 1; },
        bossTransition: () => { boss().transition = 1; },
        wreck: () => { api.applyWreckFixture(); },
      };
      const frame = (): { canvas: string; svg: string } => {
        api.render();
        // In Modern the scene lies on two canvases with the objects between them.
        const under = document.querySelector<HTMLCanvasElement>('.modern-under-canvas:not([hidden])');
        return { canvas: arena.toDataURL() + (under?.toDataURL() ?? ''), svg: svg.innerHTML + (document.querySelector('.modern-object-layer')?.innerHTML ?? '') };
      };
      const home = { ...boss().pos };
      clear();
      const plain = frame();
      const again = frame();
      const painters: Record<string, string> = {};
      for (const effect of effects) {
        clear();
        const before = frame();
        turnOn[effect]();
        const after = frame();
        painters[effect] = [after.canvas === before.canvas ? '' : 'canvas', after.svg === before.svg ? '' : 'svg'].filter(Boolean).join('+') || 'nothing';
      }
      clear();
      place(300, 200);
      turnOn.wreck();
      place(300, 540);
      for (const effect of effects) if (effect !== 'wreck') turnOn[effect]();
      api.render();
      return { painters, steady: plain.canvas === again.canvas && plain.svg === again.svg, gradients: svg.querySelectorAll('linearGradient, radialGradient').length, home };
    } finally {
      Math.random = random;
    }
  }, WORLD_EFFECTS);
}

/**
 * Stage 1 overlay combinations: the production renderer, HUD, notice and
 * cutscene are active together, and each screenshot shows the whole
 * combination its scenario names.
 */
async function stage1(browser: Browser, page: Page, origin: string, locale: string, label: string): Promise<void> {
  const shoot = async (target: Page, name: string): Promise<string> => {
    const path = join(SHOTS, `${label}-stage1-${name}.png`);
    await target.screenshot({ path });
    return path;
  };
  const record = (name: string, passed: boolean, screenshot: string, detail: unknown): void => {
    recordStage1Scenario(`${label}: ${name}`, passed, screenshot, JSON.stringify(detail));
  };
  await page.setViewportSize({ width: 1280, height: 1040 });
  await startStage1Run(page, origin);

  const modernOverlay = await holdStage1Effects(page);
  const modern = await inspectStage1(page);
  record(
    'Modern hit tint with a visible notice',
    modern.tint > 0.1 && modern.notice && modern.noticeAboveEffects && modern.pause,
    await shoot(page, 'modern-hit-tint-with-notice'),
    modern,
  );

  const language = await inspectLanguage(page, locale);
  const wanted = locale === 'hr-HR' ? 'hr' : 'en';
  record(
    'Game text stays in the browser language after a settings change',
    language.lang === wanted && language.formLanguage === wanted && language.checked >= 8 && language.wrong.length === 0 && language.noticeTranslated,
    await shoot(page, 'interface-language'),
    language,
  );

  const soleOwner = async (style: CheckedStyle, owner: 'canvas' | 'svg'): Promise<void> => {
    const beyond = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]);
    record(`The page has nothing to scroll during play in ${style}`, beyond.every((pixels) => pixels <= 0), await shoot(page, `play-${style}`), beyond);
    const found = await paintedBy(page);
    record(
      `Each world effect has one painter in ${style}`,
      found.steady && found.gradients === 0 && WORLD_EFFECTS.every((effect) => found.painters[effect] === owner),
      await shoot(page, `world-effects-${style}`),
      found,
    );
    // Leave the run as it was, so later scenarios do not show the probe's effects.
    await page.evaluate((home) => {
      const api = (window as unknown as StageWindow).__STAR_EATER_TEST__;
      const boss = api.world().bosses.find((entry) => !entry.dead);
      if (boss === undefined) throw new Error('The effect probe lost its boss');
      Object.assign(boss, { vulnerable: 0, transition: 0, pos: { ...home }, prev: { ...home } });
      api.world().powers.ring = null;
      api.applyFixture(1);
    }, found.home);
  };

  const muted = (): Promise<string | null> => page.getAttribute('#btn-mute', 'aria-pressed');
  const mutedBefore = await muted();
  await page.click('#btn-mute');
  const mutedAfter = await muted();
  await page.click('#btn-mute');
  record(
    'Modern effects render with interactive HUD controls',
    modern.effectNodes > 5 && modern.hudReadable && modern.pause && modern.mute && modern.effectsPointerEvents === 'none' &&
      modern.arenaReachable && !modern.retroCanvas && !modernOverlay && mutedBefore !== mutedAfter,
    await shoot(page, 'modern-effects-and-hud'),
    { ...modern, canvasOverlay: modernOverlay, mutedBefore, mutedAfter },
  );

  await soleOwner('modern', 'svg');
  await holdStage1Effects(page);
  await resumeStage1Run(page);
  const heading = await page.evaluate(() => (window as unknown as StageWindow).__STAR_EATER_TEST__.world().player.facing);
  await page.keyboard.down('ArrowLeft');
  const steered = await page.waitForFunction((from) => Math.abs((window as unknown as StageWindow).__STAR_EATER_TEST__.world().player.facing - from) > 0.3, heading, { timeout: 5000 })
    .then(() => true, () => false);
  await page.keyboard.up('ArrowLeft');
  await page.locator('#btn-pause').focus();
  await page.keyboard.press('Enter');
  const keyboardPause = await opened(page, '#dlg-pause');
  record('Decorative overlays leave keyboard controls usable', steered && keyboardPause, await shoot(page, 'overlay-keyboard-control'), { steered, keyboardPause });
  if (!keyboardPause) throw new Error('Stage 1: the pause dialog did not open from the keyboard');
  await page.click('#dlg-pause button[value="resume"]');
  await page.waitForSelector('#dlg-pause', { state: 'hidden' });

  await resumeStage1Run(page);
  await holdStage1Effects(page);
  const scene = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('#cutscene');
    const layer = document.querySelector('.modern-effects-layer');
    if (root === null) throw new Error('The cutscene is missing');
    (window as unknown as StageWindow).__STAR_EATER_TEST__.applyBossFlashCutsceneFixture();
    // 2 s into the 3 s defeat scene: just after the wreck flashes, with the name on screen.
    for (const animation of root.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = 2000;
    }
    const shown = (selector: string): boolean => {
      const element = root.querySelector(selector);
      return element !== null && element.textContent.trim() !== '' && Number(getComputedStyle(element).opacity) > 0.9;
    };
    return {
      scene: root.dataset['scene'],
      kicker: shown('#cutscene-kicker'),
      title: shown('#cutscene-title'),
      aboveEffects: layer !== null && (layer.compareDocumentPosition(root) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    };
  });
  const flash = await inspectStage1(page);
  record(
    'Boss flash, cutscene, notice and HUD remain visible together',
    scene.scene === 'defeat' && scene.kicker && scene.title && scene.aboveEffects && flash.flash > 0.3 && flash.notice && flash.noticeAboveEffects && flash.hudReadable && flash.pause,
    await shoot(page, 'boss-flash-during-cutscene'),
    { ...scene, ...flash },
  );

  // The fixture resets the held cutscene to active play before the style changes.
  await holdStage1Effects(page);
  await switchStage1Style(page, 'retro');
  const retroOverlay = await holdStage1Effects(page);
  const retro = await inspectStage1(page);
  const retroPassed = retro.retroCanvas && retro.retroPainted && !retro.hudReadable && retro.effectNodes === 0 && retroOverlay && retro.notice && retro.pause && retro.mute;
  record('Retro HUD canvas renders without stale Modern SVG effects', retroPassed, await shoot(page, 'retro-hud'), { ...retro, canvasOverlay: retroOverlay });

  await soleOwner('retro', 'canvas');

  await switchStage1Style(page, 'futuristic');
  const futuristicOverlay = await holdStage1Effects(page);
  const futuristic = await inspectStage1(page);
  const futuristicPassed = !futuristic.retroCanvas && futuristic.hudReadable && futuristic.effectNodes === 0 && futuristicOverlay && futuristic.notice && futuristic.pause;
  record('Futuristic keeps the shared canvas renderer without Modern-only effects', futuristicPassed, await shoot(page, 'futuristic-shared-renderer'), { ...futuristic, canvasOverlay: futuristicOverlay });

  await soleOwner('futuristic', 'canvas');

  await switchStage1Style(page, 'modern', true);
  const restoredOverlay = await holdStage1Effects(page);
  const restored = await inspectStage1(page);
  record(
    'Modern to Retro to Futuristic and back restores the right layers',
    retroPassed && futuristicPassed && restored.effectNodes > 5 && restored.tint > 0.1 && restored.hudReadable && !restored.retroCanvas && !restoredOverlay,
    await shoot(page, 'modern-restored'),
    { retroPassed, futuristicPassed, ...restored, canvasOverlay: restoredOverlay },
  );

  // Let the wreck age in play: it must shrink where it stands, without turning.
  await resumeStage1Run(page);
  const wreck = await page.evaluate(async () => {
    const api = (window as unknown as StageWindow).__STAR_EATER_TEST__;
    const read = (): { x: number; y: number; width: number; transform: string } | null => {
      const box = document.querySelector<HTMLElement>('.modern-object[data-object^="wreck-"]');
      if (box === null) return null;
      const width = Number.parseFloat(box.style.width);
      // The picture is moved to its corner, then turned about its middle.
      const { m41, m42 } = new DOMMatrixReadOnly(box.style.transform);
      return { x: m41 + width / 2, y: m42 + width / 2, width, transform: box.style.transform };
    };
    api.applyWreckFixture();
    const first = read();
    let latest = first;
    while (first !== null && latest !== null && latest.width > first.width * 0.95) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      latest = read();
    }
    api.pause();
    return { first, latest };
  });
  record(
    'Reduced motion keeps the Modern wreck stationary',
    wreck.first !== null && wreck.latest !== null && wreck.latest.transform.includes('rotate(0rad)') &&
      // Place and size are written in hundredths of a pixel, so the middle can round by one of them.
      Math.abs(wreck.first.x - wreck.latest.x) < 0.02 && Math.abs(wreck.first.y - wreck.latest.y) < 0.02,
    await shoot(page, 'reduced-motion-wreck'),
    wreck,
  );

  // A thrown frame would stop the loop, open the fatal dialog and log an error that `watch` records.
  await page.evaluate(() => {
    document.querySelector('.modern-effects-layer')?.remove();
    document.querySelector('.retro-hud-layer')?.remove();
    (window as unknown as StageWindow).__STAR_EATER_TEST__.render();
  });
  await switchStage1Style(page, 'retro', true);
  await switchStage1Style(page, 'modern', true);
  const detached = await page.evaluate(() => ({
    layers: document.querySelectorAll('.modern-effects-layer, .retro-hud-layer').length,
    dialogs: document.querySelectorAll('dialog[open]').length,
  }));
  record('Detached overlays remain safe during rendering', detached.layers === 0 && detached.dialogs === 0, await shoot(page, 'detached-overlays-safe'), detached);

  await stage1Touch(browser, origin, locale, label, shoot, record);
}

/** On the narrowest phone a notice keeps clear of the radar and the pause button beside it. */
async function noticeStandsClear(page: Page): Promise<boolean> {
  // Touch play is full screen, and the browser refuses to resize a full-screen window.
  await page.evaluate(async () => {
    if (document.fullscreenElement !== null) await document.exitFullscreen();
  });
  await page.setViewportSize({ width: 568, height: 320 });
  await settleNotice(page);
  const clear = await page.evaluate(() => {
    const notice = document.querySelector('#notice')?.getBoundingClientRect();
    if (notice === undefined || notice.width === 0) return false;
    return ['.power[data-hud="radar"]', '#btn-pause'].every((selector) => {
      const box = document.querySelector(selector)?.getBoundingClientRect();
      return box !== undefined && box.width > 0 && (box.right <= notice.left || box.left >= notice.right || box.bottom <= notice.top || box.top >= notice.bottom);
    });
  });
  await page.setViewportSize({ width: 844, height: 390 });
  await settleNotice(page);
  return clear;
}

/** Wide windows have the gauges beside the field, squarer ones above it. Nothing covers it, and it gets most of the width. */
async function gaugesFit(page: Page, label: string): Promise<void> {
  for (const [width, height, least] of [[1920, 1080, 0.8], [2000, 970, 0.8], [1366, 768, 0.74], [1180, 820, 0.7]] as const) {
    await page.setViewportSize({ width, height });
    const found = await page.evaluate((wanted) => {
      window.scrollTo(0, 0);
      const field = document.querySelector('#arena')?.getBoundingClientRect();
      if (field === undefined) return ['no play field'];
      const faults: string[] = [];
      if (field.width / window.innerWidth < wanted) faults.push(`the play field has ${String(Math.round(field.width))} px`);
      if (field.bottom > window.innerHeight + 1) faults.push('the play field leaves the window');
      for (const item of document.querySelectorAll<HTMLElement>('.hud-item, .power, .boss-bar, .topbar-best, .icon-button')) {
        const box = item.getBoundingClientRect();
        if (box.width === 0 || !item.checkVisibility() || item.closest('dialog') !== null) continue;
        const name = item.id === '' ? item.dataset['hud'] ?? item.className : item.id;
        if (box.left < -1 || box.right > window.innerWidth + 1) faults.push(`${name} leaves the window`);
        if (box.right > field.left + 1 && box.left < field.right - 1 && box.bottom > field.top + 1 && box.top < field.bottom - 1) faults.push(`${name} covers the play field`);
      }
      return faults;
    }, least);
    for (const fault of found) problems.push(`${label} at ${String(width)} x ${String(height)}: ${fault}`);
  }
}

/** The canvas is as large as the 16:9 field in a low, wide window, and every page of every window fits a 320 px screen. */
async function layoutFits(page: Page, label: string, style: CheckedStyle): Promise<void> {
  const size = page.viewportSize();
  await page.setViewportSize({ width: 1366, height: 650 });
  const ratio = await page.evaluate(() => {
    const box = document.querySelector('#arena')?.getBoundingClientRect();
    return box === undefined ? 0 : box.width / box.height;
  });
  if (Math.abs(ratio - 16 / 9) > 0.02) problems.push(`${label}: the ${style} play field is not 16:9 in a low, wide window (${ratio.toFixed(2)})`);
  await gaugesFit(page, `${label} ${style}`);
  await page.setViewportSize({ width: 320, height: 568 });
  const outside = await tooWide(page);
  if (await page.locator('#stats-list > *').count() === 0) outside.push('no statistics');
  if (outside.length > 0) problems.push(`${label}: ${style} windows leave a 320 px screen: ${outside.join(', ')}`);
  if (size !== null) await page.setViewportSize(size);
}

/** The start screen of a player who has a run and saved games, in a context where axe may run. */
async function startScreens(browser: Browser, origin: string, locale: string, label: string): Promise<void> {
  const context = await browser.newContext({ locale, timezoneId: NEUTRAL_ZONE, viewport: { width: 1366, height: 768 }, bypassCSP: true });
  try {
    await mockAceAccount(context, locale);
    const save = { mode: 'campaign', revision: 1, format: 1, gameVer: '0.0.0', level: 16, score: 900, savedAt: 1_760_000_000_000 };
    await context.route('**/api/v1/me/saves', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ saves: [...['auto-campaign', 'manual-1', 'manual-2'].map((slot) => ({ ...save, slot })), { ...save, slot: 'auto-endless', mode: 'endless', level: 81 }], tokens: { save: 1, load: 2, pilot: 0 } }) });
    });
    const page = await context.newPage();
    watch(page, `${label} start screen`);
    await page.goto(origin + NO_SCENES, { waitUntil: 'networkidle' });
    const tools: StartScreenTools = {
      shots: SHOTS,
      audit,
      check: (condition, message) => {
        if (!condition) problems.push(message);
      },
    };
    await lookAtSanta(page, label, tools);
    await declineSanta(page);
    await opened(page, '#dlg-intro');
    await startScreen(page, label, tools);
  } finally {
    await context.close();
  }
}

/** A new pilot, and its picture in each style; a context where axe may run. */
async function portraits(browser: Browser, origin: string, locale: string, label: string): Promise<void> {
  const context = await browser.newContext({ locale, timezoneId: NEUTRAL_ZONE, viewport: { width: 1366, height: 768 }, bypassCSP: true });
  try {
    const painted = await mockAceAccount(context, locale);
    const page = await context.newPage();
    watch(page, `${label} pilot`);
    await page.goto(origin + NO_SCENES, { waitUntil: 'networkidle' });
    await declineSanta(page);
    await opened(page, '#dlg-intro');
    await pilotPortrait(page, painted, `${label} pilot`, {
      shots: SHOTS,
      audit,
      check: (condition, message) => {
        if (!condition) problems.push(message);
      },
    });
  } finally {
    await context.close();
  }
}

/** The request to turn an upright phone, and typing on a sideways one. */
async function phoneTurns(browser: Browser, origin: string, locale: string, label: string): Promise<void> {
  const context = await browser.newContext({ locale, timezoneId: NEUTRAL_ZONE, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, bypassCSP: true });
  try {
    await mockAceAccount(context, locale);
    const page = await context.newPage();
    watch(page, `${label} phone`);
    await page.goto(origin + NO_SCENES, { waitUntil: 'networkidle' });
    await opened(page, '#dlg-turn');
    await landscape(page, `${label} phone`, {
      shots: SHOTS,
      audit,
      check: (condition, message) => {
        if (!condition) problems.push(message);
      },
    });
  } finally {
    await context.close();
  }
}

/** The scenes at the start and around a boss, in every style; a context where axe may run. */
async function scenesOf(browser: Browser, origin: string, locale: string, label: string): Promise<void> {
  await firstLanguage(browser, origin, label, (context) => mockAceAccount(context, locale), (condition, message) => {
    if (!condition) problems.push(message);
  });
  await openingFilm(browser, {
    origin,
    locale,
    label,
    shots: SHOTS,
    serve: async (context) => {
      await mockAceAccount(context, locale);
    },
    watch,
    audit,
    check: (condition, message) => {
      if (!condition) problems.push(message);
    },
  });
  const context = await browser.newContext({ locale, timezoneId: NEUTRAL_ZONE, viewport: { width: 1280, height: 800 }, bypassCSP: true, reducedMotion: 'no-preference' });
  try {
    await mockAceAccount(context, locale);
    // One after another: films and three games at once are too much for a browser without a graphics card.
    for (const style of SCENE_STYLES) {
      const page = await context.newPage();
      watch(page, `${label} ${style} scenes`);
      await cutScenes(page, style, label, {
        shots: SHOTS,
        origin,
        audit,
        choose: chooseStyle,
        check: (condition, message) => {
          if (!condition) problems.push(message);
        },
      });
      await page.close();
    }
  } finally {
    await context.close();
  }
}

/** The phone layout: effects, notice and touch controls together, then a real tap on the shield. */
async function stage1Touch(
  browser: Browser,
  origin: string,
  locale: string,
  label: string,
  shoot: (page: Page, name: string) => Promise<string>,
  record: (name: string, passed: boolean, screenshot: string, detail: unknown) => void,
): Promise<void> {
  // Landscape: a run does not play on an upright phone (app/landscape-play.ts).
  const context = await browser.newContext({ locale, timezoneId: NEUTRAL_ZONE, viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  try {
    await mockAceAccount(context, locale);
    const page = await context.newPage();
    watch(page, `${label} touch controls`);
    await startStage1Run(page, origin);
    await holdStage1Effects(page);
    const layout = await page.evaluate(() => {
      const api = (window as unknown as StageWindow).__STAR_EATER_TEST__;
      const world = api.world();
      // Shield mastery grows the maximum by fractions; a raw one once pushed the arena off the screen.
      if (world.player.health !== null) world.player.health.shieldMax = 163.06314578584983;
      world.powers.shield.status = 'ready';
      api.render();
      return { pageWidth: document.documentElement.scrollWidth, screenWidth: document.documentElement.clientWidth };
    });
    const seen = await inspectStage1(page);
    const buttons = await page.evaluate(() => ['#touch-stick', '#touch-shield', '#touch-ion', '#touch-fire', '#touch-beam'].map((selector) => {
      const element = document.querySelector(selector);
      if (element === null) return false;
      const box = element.getBoundingClientRect();
      return box.left >= 0 && box.right <= document.documentElement.clientWidth && element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    }));
    const stick = await page.evaluate(() => {
      const box = document.querySelector('#touch-stick')?.getBoundingClientRect();
      const knob = document.querySelector('#touch-knob')?.getBoundingClientRect();
      return { width: box?.width ?? 0, height: box?.height ?? 0, knob: knob?.width ?? 0 };
    });
    const noticeClear = await noticeStandsClear(page);
    const screenshot = await shoot(page, 'touch-controls-over-effects');
    await resumeStage1Run(page);
    // The way it is played: one thumb holds the stick while the other taps.
    const thumbs = await page.evaluate(() => ['#touch-stick', '#touch-shield'].map((selector, id) => {
      const box = document.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
      return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 };
    }));
    const touch = await context.newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: thumbs.slice(0, 1) });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: thumbs });
    const shieldRaised = await page.waitForFunction(() => (window as unknown as StageWindow).__STAR_EATER_TEST__.world().powers.shield.status === 'active', undefined, { timeout: 5000 })
      .then(() => true, () => false);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    record(
      'Touch controls remain above decorative effects and usable',
      seen.tint > 0.1 && seen.notice && seen.noticeAboveEffects && seen.effectsPointerEvents === 'none' && buttons.every(Boolean) && stick.knob > 20 && Math.abs(stick.width - stick.height) < 1 && layout.pageWidth <= layout.screenWidth && noticeClear && shieldRaised,
      screenshot,
      { ...seen, ...layout, buttons, stick, noticeClear, shieldRaised },
    );
  } finally {
    await context.close();
  }
}

async function game(browser: Browser, origin: string, locale: string): Promise<void> {
  const label = `index.html (${locale})`;
  const contexts: BrowserContext[] = [
    await browser.newContext({ locale, timezoneId: NEUTRAL_ZONE, viewport: { width: 1280, height: 800 } }),
    await browser.newContext({ locale, timezoneId: NEUTRAL_ZONE, viewport: { width: 1280, height: 800 }, bypassCSP: true, reducedMotion: 'no-preference' }),
  ];
  const [play, axe] = contexts;
  if (play === undefined || axe === undefined) throw new Error('Browser contexts did not open.');
  await mockAceAccount(play, locale);
  await mockAceAccount(axe, locale);
  const page = await play.newPage();
  watch(page, label);
  await page.addInitScript(() => {
    const state = window as unknown as { __futuristicDecodeAttempts?: number; __futuristicDecodeFirstFailed?: boolean };
    const originalDecode = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'decode')?.value as (this: HTMLImageElement) => Promise<void>;
    Object.defineProperty(HTMLImageElement.prototype, 'decode', {
      configurable: true,
      writable: true,
      value: function (this: HTMLImageElement): Promise<void> {
        const source = this.currentSrc || this.src;
        if (source.includes('topdown')) {
          state.__futuristicDecodeAttempts = (state.__futuristicDecodeAttempts ?? 0) + 1;
          if (state.__futuristicDecodeAttempts === 1) {
            state.__futuristicDecodeFirstFailed = true;
            return Promise.reject(new Error('synthetic transient Futuristic player-sheet decode failure'));
          }
        }
        return Reflect.apply(originalDecode, this, []);
      },
    });
  });
  const profileLoaded = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/me/profile') && response.request().method() === 'GET' && response.status() === 200,
  );
  await page.goto(origin + NO_SCENES, { waitUntil: 'networkidle' });
  await declineSanta(page);
  await profileLoaded;
  if (!(await opened(page, '#dlg-intro'))) problems.push(`${label}: the intro dialog did not open`);
  await checkLinks(page, origin, label);
  for (const [button, dialog] of INTRO_DIALOGS) {
    await page.click(button);
    if (!(await opened(page, dialog))) problems.push(`${label}: ${dialog} did not open from ${button}`);
    await page.keyboard.press('Escape');
    if (!(await opened(page, '#dlg-intro'))) problems.push(`${label}: the intro did not return after ${dialog}`);
  }
  await page.click('#intro-hangar');
  if (!(await opened(page, '#dlg-bay'))) problems.push(`${label}: the hangar did not open from the start screen`);
  await page.keyboard.press('Escape');
  if (!(await opened(page, '#dlg-intro'))) problems.push(`${label}: the intro did not return after the hangar`);
  const nameInput = page.locator('#intro-name');
  if (await nameInput.isEditable()) await nameInput.fill('TESTER');
  await page.waitForFunction(() => {
    const name = document.getElementById('intro-name') as HTMLInputElement | null;
    return name?.value === 'BROWSERTEST' || name?.value === 'TESTER';
  });
  for (const style of ['retro', 'modern', 'futuristic'] as const) {
    if (style !== 'retro') {
      await chooseStyle(page, style);
      if (!(await opened(page, '#dlg-intro'))) problems.push(`${label}: the profile did not return to the intro after selecting ${style}`);
    }
    await startCampaign(page);
    await page.waitForTimeout(1800);

    // Verify the live production background compositor, not only the DOM
    // structure: every active tile image must decode, parallax speeds and
    // direction must be ordered correctly, and reduced motion must stop drift.
    const backgroundAudit = await page.evaluate(async (activeStyle) => {
      const failures: string[] = [];
      const root = document.querySelector<HTMLElement>('.starfield');
      if (root === null) return { failures: ['the live starfield root is missing'], decodedCount: 0, tileCount: 0 };
      const styles = ['retro', 'modern', 'futuristic'] as const;
      const active = root.querySelector<HTMLElement>(`.${activeStyle}-background`);
      if (active === null || getComputedStyle(active).display === 'none') {
        failures.push(activeStyle + ' background compositor is not visible');
      }
      for (const style of styles) {
        const element = root.querySelector<HTMLElement>(`.${style}-background`);
        if (element === null) failures.push(style + ' background compositor is missing');
        else if (style !== activeStyle && getComputedStyle(element).display !== 'none') {
          failures.push(style + ' background is visible while ' + activeStyle + ' is active');
        }
      }
      // Every style has one element per layer: Modern paints its pictures on it, the others hold a tile for each.
      const tiles = active === null ? [] : [active];
      const picturesOf = (layer: string): string[] => [...(active?.querySelectorAll<HTMLElement>(`.${activeStyle}-layer-${layer}, .${activeStyle}-layer-${layer} > *`) ?? [])]
        .flatMap((element) => [...getComputedStyle(element).backgroundImage.matchAll(/url\(["']?(.*?)["']?\)/gu)].flatMap((match) => match[1] ?? []));
      const basePictures = picturesOf('base').length;
      if (basePictures !== 6) failures.push(activeStyle + ' must render exactly six background base pictures; found ' + String(basePictures));
      const layerClasses = ['base', 'stars', 'gas', 'galaxy', 'object'] as const;
      const urls = new Set<string>();
      let gasCount = 0;
      let galaxyCount = 0;
      let objectCount = 0;
      for (const [index, tile] of tiles.entries()) {
        for (const layer of layerClasses) {
          const element = tile.querySelector<HTMLElement>(`.${activeStyle}-layer-${layer}`);
          if (element === null) {
            failures.push(activeStyle + ' tile ' + String(index + 1) + ' is missing ' + layer);
            continue;
          }
          if (element.hidden || getComputedStyle(element).display === 'none') continue;
          if (layer === 'gas') gasCount += 1;
          if (layer === 'galaxy') galaxyCount += 1;
          if (layer === 'object') objectCount += 1;
          const pictures = picturesOf(layer);
          if (pictures.length === 0) failures.push(activeStyle + ' background has no ' + layer + ' image');
          for (const raw of pictures) urls.add(new URL(raw, location.href).href);
        }
      }
      if (gasCount === 0) failures.push(activeStyle + ' has no visible gas layer');
      if (galaxyCount === 0) failures.push(activeStyle + ' has no visible galaxy layer');
      if (objectCount === 0) failures.push(activeStyle + ' has no visible galaxy-object layer');

      const decoded: string[] = [];
      for (const url of urls) {
        try {
          const response = await fetch(url);
          if (!response.ok) throw new Error('HTTP ' + String(response.status));
          const bitmap = await createImageBitmap(await response.blob());
          if (bitmap.width < 1 || bitmap.height < 1) throw new Error('zero-sized decoded image');
          bitmap.close();
          decoded.push(url);
        } catch (error) {
          failures.push(activeStyle + ' background image failed to decode: ' + url + ' (' + String(error) + ')');
        }
      }
      if (decoded.length === 0) failures.push(activeStyle + ' did not decode any background images');

      const { player } = (window as unknown as { __STAR_EATER_TEST__: { world: () => { player: { pos: { x: number; y: number } } } } }).__STAR_EATER_TEST__.world();
      Object.assign(player.pos, { x: 896, y: 468 });
      for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
      const matrixFor = (layer: string): DOMMatrixReadOnly | null => {
        const elements = active?.querySelectorAll<HTMLElement>(`.${activeStyle}-layer-${layer}`) ?? [];
        const element = [...elements].find((candidate) =>
          !candidate.hidden && getComputedStyle(candidate).display !== 'none',
        );
        if (element === undefined) return null;
        const transform = getComputedStyle(element).transform;
        return transform === 'none' ? null : new DOMMatrixReadOnly(transform);
      };
      const star = matrixFor('stars');
      const gas = matrixFor('gas');
      const galaxy = matrixFor('galaxy');
      const magnitude = (matrix: DOMMatrixReadOnly | null): number => matrix === null ? -1 : Math.hypot(matrix.m41, matrix.m42);
      if (star === null || gas === null || galaxy === null) {
        failures.push(activeStyle + ' parallax layers must all have active transforms');
      } else {
        if (!(star.m41 < 0 && star.m42 < 0 && gas.m41 < 0 && gas.m42 < 0 && galaxy.m41 < 0 && galaxy.m42 < 0)) {
          failures.push(activeStyle + ' parallax layers must move opposite positive player movement');
        }
        if (!(magnitude(star) < magnitude(gas) && magnitude(gas) < magnitude(galaxy))) {
          failures.push(activeStyle + ' parallax speed order must be stars < gas < galaxy');
        }
      }

      document.body.classList.add('reduced-motion');
      const reduced = ['stars', 'gas', 'galaxy', 'object'].map((layer) => {
        const element = active?.querySelector<HTMLElement>(`.${activeStyle}-layer-${layer}`);
        return element === null || element === undefined || element.hidden
          ? true
          : getComputedStyle(element).transform === 'none';
      });
      if (reduced.some((stopped) => !stopped)) failures.push(activeStyle + ' parallax must stop when reduced-motion is active');
      document.body.classList.remove('reduced-motion');
      return { failures, decodedCount: decoded.length, tileCount: tiles.length };
    }, style);
    for (const failure of backgroundAudit.failures) problems.push(label + ': background audit: ' + failure);
    await page.screenshot({ path: join(SHOTS, label + '-production-background-' + style + '-desktop.png') });

    if (style === 'futuristic') {
      const retry = await page.evaluate(() => {
        const state = window as unknown as { __futuristicDecodeAttempts?: number; __futuristicDecodeFirstFailed?: boolean };
        return { attempts: state.__futuristicDecodeAttempts ?? 0, failed: state.__futuristicDecodeFirstFailed ?? false };
      });
      if (!retry.failed || retry.attempts < 2) problems.push(label + ': production Futuristic player sheet should retry after one transient decode failure (attempts=' + String(retry.attempts) + ').');
    }
    // Freeze the run and render deterministic live-world fixtures at all ten
    // mastery ranks; these exercise the production presenter stack, not a
    // screenshot-only mock of the ship.
    await page.evaluate(() => {
      const api = (window as unknown as { __STAR_EATER_TEST__?: { pause: () => void } }).__STAR_EATER_TEST__;
      if (api === undefined) throw new Error('Browser-test state fixture API is unavailable');
      api.pause();
    });
    const rankFrames: string[] = [];
    const layerFrames: string[] = [];
    for (const rank of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      await page.evaluate((fixtureRank) => {
        const api = (window as unknown as { __STAR_EATER_TEST__?: { applyFixture: (rank: number) => void } }).__STAR_EATER_TEST__;
        if (api === undefined) throw new Error('Browser-test state fixture API is unavailable');
        api.applyFixture(fixtureRank);
      }, rank);
      if (style === 'futuristic' && rank === 1) {
        const status = await page.evaluate(() => {
          const api = (window as unknown as { __STAR_EATER_TEST__?: { enemySpriteStatus: () => { id: string; loaded: boolean }[] } }).__STAR_EATER_TEST__;
          return api?.enemySpriteStatus() ?? [];
        });
        if (status.length !== 16 || status.some((enemy) => !enemy.loaded)) problems.push(label + ': all 16 Futuristic enemy sprites must load through the production asset registry');
      }
      const fixture = await page.evaluate(() => {
        const api = (window as unknown as { __STAR_EATER_TEST__?: { shipLayers: () => { id: string; variation: number; visible: boolean; animation: string; modules: { id: string; variation: number }[] }[] } }).__STAR_EATER_TEST__;
        const layers = api?.shipLayers() ?? [];
        const layer = (id: string) => layers.find((entry) => entry.id === id);
        const module = (layerId: string, moduleId: string) => layer(layerId)?.modules.find((entry) => entry.id === moduleId)?.variation ?? 1;
        const signature = layers.filter((entry) => entry.id !== 'decal').map((entry) => [entry.id, entry.variation, entry.visible, entry.animation, entry.modules.map((item) => item.id + ':' + String(item.variation)).join(',')].join(':')).join('|');
        return {
          signature,
          controls: {
            hull: layer('hull')?.variation ?? 1,
            shield: layer('shield')?.variation ?? 1,
            engine: layer('engine')?.variation ?? 1,
            projDmg: layer('projectileWeapon')?.variation ?? 1,
            projRate: module('projectileWeapon', 'fireInterval'),
            projRange: module('projectileWeapon', 'range'),
            projSpeed: module('projectileWeapon', 'bulletSpeed'),
            beamDmg: layer('beamWeapon')?.variation ?? 1,
            beamWidth: module('beamWeapon', 'width'),
            beamReach: module('beamWeapon', 'range'),
            beamSpeed: module('beamWeapon', 'reachSpeed'),
            ionPower: layer('ionCore')?.variation ?? 1,
          },
        };
      });
      productionShipFixtures.set(style + '|' + String(rank), fixture);
      if (layerFrames.includes(fixture.signature)) problems.push(label + ': ' + style + ' canonical ship layers did not change between mastery ranks');
      layerFrames.push(fixture.signature);
      const last = rankFrames.at(-1);
      if (style === 'modern' && last !== undefined) {
        // The ship of Modern is one picture, and the one before it stays until the next is loaded.
        await page.waitForFunction((before) => document.querySelector<HTMLCanvasElement>('#arena')?.toDataURL() !== before, last, { timeout: 5000 });
      }
      const frame = await page.locator('#arena').evaluate((node) => (node as HTMLCanvasElement).toDataURL());
      if (rankFrames.includes(frame)) problems.push(label + ': ' + style + ' ship output did not change between mastery ranks');
      rankFrames.push(frame);
      await page.screenshot({ path: join(SHOTS, label + '-production-state-' + style + '-rank-' + String(rank) + '.png') });
    }
    await page.evaluate(() => {
      const api = (window as unknown as { __STAR_EATER_TEST__?: { resume: () => void } }).__STAR_EATER_TEST__;
      if (api === undefined) throw new Error('Browser-test state fixture API is unavailable');
      api.resume();
    });
    for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
      await page.keyboard.down(key);
      await page.waitForTimeout(180);
      await page.keyboard.up(key);
    }
    await page.screenshot({ path: join(SHOTS, `${label}-production-gameplay-${style}-desktop.png`) });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(350);
    await page.screenshot({ path: join(SHOTS, `${label}-production-gameplay-${style}-mobile.png`) });
    await page.setViewportSize({ width: 1280, height: 800 });
    await layoutFits(page, label, style);
    await page.click('#btn-pause');
    if (!(await opened(page, '#dlg-pause'))) problems.push(`${label}: the pause dialog did not open in ${style}`);
    for (const part of await misplaced(page, '#dlg-pause')) problems.push(`${label}: ${style} pause window: outside the window: ${part}`);
    await page.click('#dlg-pause button[value="quit"]');
    if (!(await opened(page, '#dlg-intro'))) problems.push(`${label}: quitting did not return to the title after ${style}`);
    if (await page.locator('#start-window[data-open]').count() > 0) problems.push(`${label}: the start window opened by itself after a run in ${style}`);
  }

  await stage1(browser, page, origin, locale, label);
  // A live run left open here would share the main thread with every boss page below and halve its frame rate.
  await page.close();

  // Start at the first real boss level in a browser-test-only practice run.
  // This exercises production boss sprites and attack presentation, not a
  // hand-built boss mock.
  for (const style of ['retro', 'modern', 'futuristic'] as const) {
    const bossPage = await play.newPage();
    watch(bossPage, label + ' boss ' + style);
    await bossPage.goto(origin + NO_SCENES + '&invincible&level=15', { waitUntil: 'networkidle' });
    await declineSanta(bossPage);
    if (!(await opened(bossPage, '#dlg-intro'))) problems.push(label + ': boss fixture intro did not open for ' + style);
    await chooseStyle(bossPage, style);
    await startCampaign(bossPage);
    const bossLoaded = await bossPage.waitForFunction(() => {
      const api = (window as unknown as { __STAR_EATER_TEST__?: { world: () => { bosses: { dead: boolean }[] } | null } }).__STAR_EATER_TEST__;
      return api?.world()?.bosses.some((boss) => !boss.dead) ?? false;
    }, undefined, { timeout: 12000 }).then(() => true).catch(() => false);
    if (!bossLoaded) problems.push(label + ': first boss did not enter the production world for ' + style);
    if (style === 'futuristic') {
      const loaded = await bossPage.evaluate(() => {
        const api = (window as unknown as { __STAR_EATER_TEST__?: { world: () => { bosses: { dead: boolean; def: { sprite: string; color: string; size: number } }[] } | null; spriteAvailable: (name: string, color: string, size: number) => boolean } }).__STAR_EATER_TEST__;
        const boss = api?.world()?.bosses.find((entry) => !entry.dead);
        return boss !== undefined && api?.spriteAvailable(boss.def.sprite, boss.def.color, boss.def.size) === true;
      });
      if (!loaded) problems.push(label + ': first Futuristic boss sprite did not load through SpriteCache');
    }
    await bossPage.waitForTimeout(900);
    await bossPage.screenshot({ path: join(SHOTS, label + '-production-boss-' + style + '-intro.png') });
    await bossPage.waitForTimeout(2800);
    await bossPage.screenshot({ path: join(SHOTS, label + '-production-boss-' + style + '-active.png') });
    await bossPage.setViewportSize({ width: 390, height: 844 });
    await bossPage.waitForTimeout(350);
    await bossPage.screenshot({ path: join(SHOTS, label + '-production-boss-' + style + '-mobile.png') });
    await bossPage.close();
  }

  // Exercise the remaining four real boss definitions in the prepared-image
  // Futuristic style. The level IDs come from data/progression.json.
  for (const [level, bossId] of [[30, 'skullReaper'], [45, 'theMachine'], [60, 'biohazardTitan'], [75, 'cosmicHorror']] as const) {
    const bossPage = await play.newPage();
    watch(bossPage, label + ' boss ' + bossId);
    await bossPage.goto(origin + NO_SCENES + '&invincible&level=' + String(level), { waitUntil: 'networkidle' });
    await declineSanta(bossPage);
    if (!(await opened(bossPage, '#dlg-intro'))) problems.push(label + ': boss fixture intro did not open for ' + bossId);
    await chooseStyle(bossPage, 'futuristic');
    await startCampaign(bossPage);
    const bossLoaded = await bossPage.waitForFunction((wanted) => {
      const api = (window as unknown as { __STAR_EATER_TEST__?: { world: () => { bosses: { dead: boolean; def: { id: string } }[] } | null } }).__STAR_EATER_TEST__;
      return api?.world()?.bosses.some((boss) => !boss.dead && boss.def.id === wanted) ?? false;
    }, bossId, { timeout: 12000 }).then(() => true).catch(() => false);
    if (!bossLoaded) problems.push(label + ': expected boss ' + bossId + ' did not enter the Futuristic production world at level ' + String(level));
    if (bossLoaded) {
      await bossPage.evaluate((wanted) => {
        const api = (window as unknown as {
          __STAR_EATER_TEST__?: {
            world: () => { events: { on: (type: string, listener: (event: { boss: string }) => void) => () => void } } | null;
          };
        }).__STAR_EATER_TEST__;
        const world = api?.world();
        if (world === null || world === undefined) throw new Error('Boss attack observer could not access the active world');
        const attacks: string[] = [];
        world.events.on('boss:attack', (event) => {
          if (event.boss === wanted) attacks.push(event.boss);
        });
        Object.defineProperty(window, '__browserBossAttackEvents', { value: attacks, configurable: true });
      }, bossId);
    }
    const bossSpriteLoaded = await bossPage.evaluate((wanted) => {
      const api = (window as unknown as { __STAR_EATER_TEST__?: { world: () => { bosses: { dead: boolean; def: { id: string; sprite: string; color: string; size: number } }[] } | null; spriteAvailable: (name: string, color: string, size: number) => boolean } }).__STAR_EATER_TEST__;
      const boss = api?.world()?.bosses.find((entry) => !entry.dead && entry.def.id === wanted);
      return boss !== undefined && api?.spriteAvailable(boss.def.sprite, boss.def.color, boss.def.size) === true;
    }, bossId);
    if (!bossSpriteLoaded) problems.push(label + ': Futuristic boss sprite did not load for ' + bossId);
    // The first attack is due after the boss's own base cooldown of simulated
    // fight time. The loop drops simulated time below 12 frames a second, so
    // judge the boss by its own clock and keep the wall-clock window as a limit.
    const fight = await bossPage.evaluate(async ({ wanted, limitMs }) => {
      interface Fighter { dead: boolean; fightTime: number; def: { id: string; baseCooldown: number } }
      const state = window as unknown as { __browserBossAttackEvents?: string[]; __STAR_EATER_TEST__?: { world: () => { bosses: Fighter[] } | null } };
      const boss = state.__STAR_EATER_TEST__?.world()?.bosses.find((entry) => !entry.dead && entry.def.id === wanted);
      if (boss === undefined) return null;
      const started = performance.now();
      let frames = 0;
      let attacked = false;
      while (!attacked && boss.fightTime <= boss.def.baseCooldown + 0.5 && performance.now() - started < limitMs) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        frames += 1;
        attacked = state.__browserBossAttackEvents?.includes(wanted) ?? false;
      }
      const seconds = (performance.now() - started) / 1000;
      return { attacked, fightTime: boss.fightTime, due: boss.def.baseCooldown, seconds, fps: frames / seconds };
    }, { wanted: bossId, limitMs: 20000 });
    if (fight !== null) bossFights.push({ locale, boss: bossId, ...fight });
    if (fight?.attacked !== true) {
      problems.push(label + ': expected boss ' + bossId + ' did not start an attack in the fixture window: ' + JSON.stringify(fight));
    }
    await bossPage.screenshot({ path: join(SHOTS, label + '-production-boss-' + bossId + '-active.png') });
    await bossPage.close();
  }

  const axePage = await axe.newPage();
  await axePage.goto(origin + NO_SCENES, { waitUntil: 'networkidle' });
  await declineSanta(axePage);
  await opened(axePage, '#dlg-intro');
  await axePage.click('#intro-settings');
  if (await opened(axePage, '#dlg-settings')) {
    await axePage.click('#settings-tab-game');
    await axePage.check('#set-motion');
  }
  await axePage.keyboard.press('Escape');
  await opened(axePage, '#dlg-intro');
  await audit(axePage, `${label} intro`);
  const unfolds = await axePage.evaluate(() => {
    const shown = document.body.dataset['style'] ?? '';
    const found = ['retro', 'modern', 'futuristic'].filter((style) => {
      document.body.dataset['style'] = style;
      return getComputedStyle(document.querySelector('.start-window') ?? document.body).animationName !== 'none';
    });
    document.body.dataset['style'] = shown;
    return found;
  });
  if (unfolds.length > 0) problems.push(`${label}: the start window unfolds with less motion in ${unfolds.join(', ')}`);
  await dialogsIn(axePage, label, 'retro');
  await dialogsIn(axePage, label, 'modern');
  await audit(axePage, `${label} modern intro`);
  await dialogsIn(axePage, label, 'futuristic');
  await audit(axePage, `${label} futuristic intro`);
  await axePage.evaluate(() => {
    document.body.dataset['style'] = 'retro';
  });
  await startCampaign(axePage);
  await axePage.waitForTimeout(1000);
  await audit(axePage, `${label} playing`);
  await axePage.click('#btn-pause');
  if (await opened(axePage, '#dlg-pause')) {
    await audit(axePage, `${label} paused`);
    await styled(axePage, label, '#dlg-pause', 'retro');
  }
  for (const context of contexts) await context.close();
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
