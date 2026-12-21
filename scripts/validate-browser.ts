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
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AxeResults } from 'axe-core';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { build, createServer, preview } from 'vite';
import { FUTURISTIC_SHEET_LAYER_ORDER } from '../shared/ship-presentation.ts';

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
/** Per checked style: the smallest legible dialog text, and whether dialogs are square. */
const STYLE_CHECKS = {
  retro: { minFontPx: 8, square: true, font: null },
  modern: { minFontPx: 12, square: false, font: '16px "Exo 2"' },
  futuristic: { minFontPx: 12, square: false, font: '16px "Exo 2"' },
} as const;
type CheckedStyle = keyof typeof STYLE_CHECKS;

interface ShipFixtureControls { hull: number; shield: number; engine: number; projDmg: number; projRate: number; projRange: number; projSpeed: number; beamDmg: number; beamWidth: number; beamReach: number; beamSpeed: number; beamEnergyUse: number; beamCooldown: number; beamOverheat: number; beamDuration: number; ionPower: number }
const productionShipFixtures = new Map<string, { signature: string; controls: ShipFixtureControls }>();

const problems: string[] = [];
const futuristicShieldIndex = FUTURISTIC_SHEET_LAYER_ORDER.findIndex((layer) => layer.id === 'shield');
const futuristicHullIndex = FUTURISTIC_SHEET_LAYER_ORDER.findIndex((layer) => layer.id === 'hull');
if (futuristicShieldIndex < 0 || futuristicHullIndex < 0 || futuristicShieldIndex > futuristicHullIndex) {
  problems.push('Futuristic shield sprite must be composited behind the hull so the prepared hull sheet remains visible.');
}

/** Record runtime failures of a page under a label. */
function watch(page: Page, label: string): void {
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`${label}: console.error: ${message.text()}`);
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

/** Checks the open dialog in `style` and saves a screenshot of it. */
async function styled(page: Page, label: string, name: string, style: CheckedStyle): Promise<void> {
  const check = STYLE_CHECKS[style];
  const found = await page.evaluate(async ({ minFontPx: minPx, font }) => {
    const shown = document.body.dataset['style'] ?? '';
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    const radius = dialog === null ? '0px' : getComputedStyle(dialog).borderTopLeftRadius;
    const small = [...(dialog?.querySelectorAll<HTMLElement>('*') ?? [])]
      .filter((el) => el.checkVisibility() && [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== ''))
      .filter((el) => Number.parseFloat(getComputedStyle(el).fontSize) < minPx)
      .map((el) => (el.id === '' ? el.tagName.toLowerCase() : `#${el.id}`));
    const fontLoaded = font === null || (await document.fonts.load(font)).length > 0;
    return { shown, radius, small, fontLoaded };
  }, check);
  const where = `${label} ${style} ${name}`;
  if (found.shown !== style) problems.push(`${where}: the style is "${found.shown}"`);
  if ((found.radius === '0px') !== check.square) problems.push(`${where}: unexpected dialog corners (${found.radius})`);
  if (!found.fontLoaded) problems.push(`${where}: the style font did not load`);
  for (const el of found.small) problems.push(`${where}: text below ${String(check.minFontPx)} px at ${el}`);
  await page.screenshot({ path: join(SHOTS, `${label.replace(/\W+/gu, '-')}-${style}-${name.replace(/\W+/gu, '')}.png`) });
}

/** Opens each intro dialog in turn on the axe page, auditing and checking it in `style`. */
async function dialogsIn(page: Page, label: string, style: CheckedStyle): Promise<void> {
  await page.evaluate((s) => {
    document.body.dataset['style'] = s;
  }, style);
  await styled(page, label, '#dlg-intro', style);
  for (const [button, dialog] of INTRO_DIALOGS) {
    await page.click(button);
    if (await opened(page, dialog)) {
      if (style === 'retro') await audit(page, `${label} ${dialog}`);
      else await audit(page, `${label} ${style} ${dialog}`);
      await styled(page, label, dialog, style);
    }
    await page.keyboard.press('Escape');
    await opened(page, '#dlg-intro');
  }
}

/** The game in one language: runtime in a normal context, axe in a CSP-bypassing one. */
/** Browser smoke tests for the standalone asset-mapping sandbox. */
async function sandbox(browser: Browser): Promise<void> {
  const label = 'sandbox/starship-sandbox.html';
  const dev = await createServer({ root, configFile: join(root, 'vite.config.ts'), logLevel: 'error', server: { host: '127.0.0.1', port: 0, strictPort: false } });
  await dev.listen();
  const address = dev.httpServer?.address();
  if (address === null || typeof address === 'string' || address === undefined) throw new Error('Vite dev server did not expose a TCP port for the sandbox.');
  const origin = `http://127.0.0.1:${address.port}`;
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const page = await context.newPage();
  watch(page, label);
  const captureMobile = async (filename: string): Promise<void> => {
    const original = page.viewportSize() ?? { width: 1440, height: 1000 };
    const stem = filename.replace(/\.png$/u, '');
    const viewports = [
      { suffix: '', width: 390, height: 844 },
      { suffix: '-tablet', width: 1024, height: 768 },
      { suffix: '-mobile-landscape', width: 844, height: 390 },
    ] as const;
    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.evaluate(() => { window.scrollTo(0, 0); });
      await page.waitForTimeout(300);
      if (viewport.width <= 700) {
        const layout = await page.evaluate(() => {
          const sidebar = document.getElementById('sidebar')?.getBoundingClientRect();
          const arena = document.getElementById('arena')?.getBoundingClientRect();
          const target = window as unknown as { __sandboxBeamPreviewDebug?: { ship?: { x: number; y: number } } };
          const ship = target.__sandboxBeamPreviewDebug?.ship;
          return {
            sidebarBottom: sidebar?.bottom ?? 0,
            arenaLeft: arena?.left ?? -1,
            arenaTop: arena?.top ?? -1,
            arenaWidth: arena?.width ?? 0,
            arenaHeight: arena?.height ?? 0,
            shipX: ship?.x ?? -1,
            shipY: ship?.y ?? -1,
            viewportWidth: window.innerWidth,
          };
        });
        if (layout.arenaWidth < layout.viewportWidth * 0.9 || layout.arenaLeft > 1 || layout.arenaTop < layout.sidebarBottom - 1) {
          problems.push(label + ': mobile preview must occupy the full-width row below the scrollable controls (layout=' + JSON.stringify(layout) + ').');
        }
        if (
          layout.shipX < 34 || layout.shipX > layout.arenaWidth - 34
          || layout.shipY < 34 || layout.shipY > layout.arenaHeight - 34
          || Math.abs(layout.shipX - layout.arenaWidth / 2) > layout.arenaWidth * 0.1
        ) {
          problems.push(label + ': sandbox ship must remain horizontally centered and fully inside the preview after a mobile viewport resize (layout=' + JSON.stringify(layout) + ').');
        }
      }
      await page.screenshot({ path: join(SHOTS, `${stem}${viewport.suffix}.png`) });
    }
    await page.setViewportSize(original);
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
    const sourceIds = new WeakMap<HTMLCanvasElement, number>();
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
      const sandboxTarget = window as unknown as { __sandboxSheetDrawCount?: number; __sandboxActiveSheetCanvas?: HTMLCanvasElement | null };
      if (image instanceof HTMLCanvasElement && image === sandboxTarget.__sandboxActiveSheetCanvas) {
        const target = window as unknown as { __shipDrawRotations?: number[]; __shipDrawAlphas?: number[]; __shipDrawSources?: number[]; __shipDrawSourceY?: number[]; __shipDrawSourceX?: number[]; __shipDrawDestinationX?: number[]; __shipDrawDestinationY?: number[]; __shipDrawDestinationW?: number[]; __shipDrawDestinationH?: number[]; __shipDrawCompositeOperations?: GlobalCompositeOperation[] };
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
  try {
    await page.goto(`${origin}/sandbox/starship-sandbox.html?a1test=1`, { waitUntil: 'networkidle' });
    const waitForSixFileRows = async (stage: string): Promise<void> => {
      try {
        await page.waitForFunction(() => document.querySelectorAll('#file-list .file-row').length === 6, { timeout: 30000 });
      } catch (error) {
        const state = await page.evaluate(() => ({
          rows: [...document.querySelectorAll('#file-list .file-row')].map((row) => row.textContent.trim()),
          listText: document.querySelector('#file-list')?.textContent.trim() ?? null,
          preset: document.querySelector<HTMLSelectElement>('#chassisPreset')?.value ?? null,
          style: document.querySelector<HTMLSelectElement>('#visualStyle')?.value ?? null,
          bodyText: document.body.innerText.slice(0, 1200),
        }));
        throw new Error(`sandbox ${stage}: expected six file rows; observed ${JSON.stringify(state)}`, { cause: error });
      }
    };
    await waitForSixFileRows('initial load');
    try {
      await page.waitForFunction(() => {
        const state = window as unknown as { __sandboxCometFirstLoadFailed?: boolean; __sandboxFrameCount?: number };
        return state.__sandboxCometFirstLoadFailed === true && (state.__sandboxFrameCount ?? 0) >= 3;
      }, null, { timeout: 10000 });
    } catch (error) {
      const state = await page.evaluate(() => {
        const value = window as unknown as { __sandboxCometFirstLoadFailed?: boolean; __sandboxFrameCount?: number; __sandboxCometLoadAttempts?: number };
        return { firstLoadFailed: value.__sandboxCometFirstLoadFailed ?? null, frameCount: value.__sandboxFrameCount ?? null, loadAttempts: value.__sandboxCometLoadAttempts ?? null, rows: [...document.querySelectorAll('#file-list .file-row')].map((row) => row.textContent.trim()), status: document.querySelector('#status')?.textContent.trim() ?? null, errors: [...document.querySelectorAll('.error, .error-message, [role="alert"]')].map((node) => node.textContent.trim()) };
      });
      throw new Error(`sandbox Comet failed-load recovery: expected failed-load frame state; observed ${JSON.stringify(state)}`, { cause: error });
    }
    try {
      await page.waitForFunction(() => (window as unknown as { __sandboxCometLoadAttempts?: number }).__sandboxCometLoadAttempts === 2, null, { timeout: 10000 });
    } catch (error) {
      const state = await page.evaluate(() => {
        const value = window as unknown as { __sandboxCometFirstLoadFailed?: boolean; __sandboxFrameCount?: number; __sandboxCometLoadAttempts?: number };
        return { firstLoadFailed: value.__sandboxCometFirstLoadFailed ?? null, frameCount: value.__sandboxFrameCount ?? null, loadAttempts: value.__sandboxCometLoadAttempts ?? null, rows: [...document.querySelectorAll('#file-list .file-row')].map((row) => row.textContent.trim()), status: document.querySelector('#status')?.textContent.trim() ?? null, errors: [...document.querySelectorAll('.error, .error-message, [role="alert"]')].map((node) => node.textContent.trim()) };
      });
      throw new Error(`sandbox Comet retry: expected two load attempts; observed ${JSON.stringify(state)}`, { cause: error });
    }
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
      try {
        await page.waitForFunction(
          (expectedPreset) => {
            const selected = (document.querySelector<HTMLSelectElement>('#chassisPreset'))?.value;
            return selected === expectedPreset && document.querySelectorAll('#file-list .mini-btn.active[data-slot="top"]').length === 1;
          },
          preset,
          { timeout: 30000 },
        );
      } catch (error) {
        const state = await page.evaluate(() => ({
          selectedPreset: document.querySelector<HTMLSelectElement>('#chassisPreset')?.value ?? null,
          visualStyle: document.querySelector<HTMLSelectElement>('#visualStyle')?.value ?? null,
          rows: [...document.querySelectorAll('#file-list .file-row')].map((row) => ({
            text: row.textContent.trim(),
            buttons: [...row.querySelectorAll('.mini-btn')].map((button) => ({
              slot: (button as HTMLElement).dataset['slot'] ?? null,
              active: button.classList.contains('active'),
              text: button.textContent.trim(),
            })),
          })),
          status: document.querySelector('#status')?.textContent.trim() ?? null,
          errors: [...document.querySelectorAll('.error, .error-message, [role="alert"]')].map((node) => node.textContent.trim()),
        }));
        throw new Error(`sandbox preset ${preset}: active sheet did not become ready; observed ${JSON.stringify(state)}`, { cause: error });
      }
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
    await page.reload({ waitUntil: 'networkidle' });
    await waitForSixFileRows('after configuration restore/reload');
    const hidden = async (id: string): Promise<boolean> => Boolean(await page.locator(`#${id}`).evaluate((el) => (el as HTMLElement).hidden));
    const choose = async (id: string, value: string): Promise<void> => { await page.locator(`#${id}`).selectOption(value); };
    const setRange = async (id: string, value: string): Promise<void> => { const byId = page.locator(`#${id}`); const input = await byId.count() ? byId : page.locator(`input[data-k="${id}"]`); await input.evaluate((el, next) => { const control = el as HTMLInputElement; control.value = next; control.dispatchEvent(new Event('input', { bubbles: true })); control.dispatchEvent(new Event('change', { bubbles: true })); }, value); };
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
    const compareProductionFixture = async (style: 'retro' | 'modern' | 'futuristic', rank: number): Promise<void> => {
      const fixture = productionShipFixtures.get(style + '|' + String(rank));
      if (fixture === undefined) {
        problems.push(label + ': missing production ship fixture for ' + style + ' rank ' + String(rank));
        return;
      }
      const c = fixture.controls;
      await setUpgrade('4. Core Ship Modules', 'hull', String(c.hull));
      await setUpgrade('4. Core Ship Modules', 'shield', String(c.shield));
      await setUpgrade('4. Core Ship Modules', 'engine', String(c.engine));
      await setUpgrade('5. Projectile Weapon', 'projDmg', String(c.projDmg));
      await setUpgrade('5. Projectile Weapon', 'projRate', String(c.projRate));
      await setUpgrade('5. Projectile Weapon', 'projRange', String(c.projRange));
      await setUpgrade('5. Projectile Weapon', 'projSpeed', String(c.projSpeed));
      await setUpgrade('6. Beam Weapon', 'beamDmg', String(c.beamDmg));
      await setUpgrade('6. Beam Weapon', 'beamWidth', String(c.beamWidth));
      await setUpgrade('6. Beam Weapon', 'beamReach', String(c.beamReach));
      await setUpgrade('6. Beam Weapon', 'beamSpeed', String(c.beamSpeed));
      await setUpgrade('6. Beam Weapon', 'beamEnergyUse', String(c.beamEnergyUse));
      await setUpgrade('6. Beam Weapon', 'beamCooldown', String(c.beamCooldown));
      await setUpgrade('6. Beam Weapon', 'beamOverheat', String(c.beamOverheat));
      await setUpgrade('6. Beam Weapon', 'beamDuration', String(c.beamDuration));
      await setUpgrade('7. Ion Pulse', 'ionPower', String(c.ionPower));
      // Match the live production fixture's active presentation flags as well
      // as its progression ranks: thrusting, shield raised, blaster firing and
      // beam firing. The sandbox owns these transient demo states separately.
      await page.evaluate(() => {
        const ship = (window as unknown as { __sandboxBeamPreviewDebug?: { ship: { shieldOn: boolean; beamOn: boolean; beamClosing: boolean; fireTimer: number; hitTimer: number } } }).__sandboxBeamPreviewDebug?.ship;
        if (ship === undefined) throw new Error('Sandbox live ship fixture is unavailable');
        ship.shieldOn = true;
        ship.beamOn = true;
        ship.beamClosing = false;
        ship.fireTimer = 1;
        ship.hitTimer = 0;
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
    // Normalize the preview ship's arena position before artwork captures.
    // UI interactions can otherwise let held thrust carry it out of frame,
    // making rank screenshots incomparable across styles.
    const centerSandboxShip = async (): Promise<void> => {
      await page.evaluate(() => {
        const debug = (window as unknown as { __sandboxBeamPreviewDebug?: { ship: { x: number; y: number; vx: number; vy: number } } }).__sandboxBeamPreviewDebug;
        const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement | null;
        if (debug?.ship === undefined || canvas === null) throw new Error('Sandbox ship/canvas is unavailable for visual capture normalization');
        debug.ship.x = canvas.width / 2;
        debug.ship.y = canvas.height / 2;
        debug.ship.vx = 0;
        debug.ship.vy = 0;
      });
      // Allow the canvas frame loop to paint the normalized position.
      await page.waitForTimeout(50);
    };
    // Style and chassis controls live in the first accordion. Open it before
    // selecting Futuristic so Playwright interacts with visible controls.
    await openAccordion('1. Style, Colors & 0G Physics');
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
    for (const rank of [1, 5, 10]) {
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
    await setUpgrade('6. Beam Weapon', 'beamDmg', '1');
    await openAccordion('4. Showcase & Enemy Drones');
    // The sandbox starts three hostile drones automatically. Remove them before
    // checking full-health shield opacity so their attacks cannot deplete the
    // shield while the browser gate samples the live canvas.
    await page.locator('#clearDroneBtn').click();
    await page.locator('#resetShipBtn').click();
    // Reset intentionally switches the shield off; the six-layer sheet and
    // shield-orientation probes below require the sprite shield to be visible.
    await page.locator('#shieldEnabled').check();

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
      debug.ship.x = (window.innerWidth - 365) / 2;
      debug.ship.y = window.innerHeight / 2;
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
    await page.locator('.acc-head').filter({ hasText: '1. Style, Colors & 0G Physics' }).click();
    // The sandbox mount-geometry selector is intentionally independent of
    // visual style. Match production's Futuristic mount table for this parity
    // pass rather than leaving the sandbox's Retro default selected.
    await openAccordion('3. Ship Geometry & Mount Positions');
    await choose('mountStyle', 'futuristic');
    check((await page.locator('#mountStyle').inputValue()) === 'futuristic', 'Futuristic sheet parity checks must use the Futuristic mount table.');

    // Use six deliberately different ranks so the browser gate proves that
    // each sheet row selects its own component's progression column.
    await setUpgrade('4. Core Ship Modules', 'engine', '2');
    await setUpgrade('4. Core Ship Modules', 'hull', '4');
    await setUpgrade('4. Core Ship Modules', 'shield', '7');
    await setUpgrade('5. Projectile Weapon', 'projDmg', '6');
    await setUpgrade('6. Beam Weapon', 'beamDmg', '8');
    await setUpgrade('7. Ion Pulse', 'ionPower', '3');

    check(!(await hidden('chassisPresetRow')), 'Futuristic 3D must show the chassis preset.');
    check(await hidden('hullColorRow') && await hidden('decalColorRow'), 'Futuristic 3D must hide editable hull and decal colours.');
    await page.screenshot({ path: join(SHOTS, 'sandbox-futuristic-hunter.png') });

    // Each fixed Futuristic chassis owns its own orientation and mapper settings.
    const expected: Record<string, string> = { comet: 'down', hunter: 'down', shadow: 'down', striker: 'down', thunder: 'down' };
    for (const [preset, orientation] of Object.entries(expected)) {      await openAccordion('1. Style, Colors & 0G Physics');
      await choose('chassisPreset', preset);
      await waitForActiveSheets(preset);
      // Mapper controls live in the second accordion; open it explicitly
      // before changing orientation, shield placement, or crosshair settings.
      await openAccordion('2. Asset Mapper & Auto-Center');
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
      try {
        await page.waitForFunction(() => ((window as unknown as { __shipDrawRotations?: number[] }).__shipDrawRotations?.length ?? 0) >= 6, null, { timeout: 10000 });
      } catch (error) {
        const state = await page.evaluate(() => {
          const value = window as unknown as { __shipDrawRotations?: number[]; __shipDrawAlphas?: number[]; __shipDrawSources?: number[]; __shipDrawSourceY?: number[]; __shipDrawSourceX?: number[]; __shipDrawDestinationX?: number[]; __shipDrawDestinationY?: number[]; __shipDrawDestinationW?: number[]; __shipDrawDestinationH?: number[] };
          return {
            preset: document.querySelector<HTMLSelectElement>('#chassisPreset')?.value ?? null,
            style: document.querySelector<HTMLSelectElement>('#visualStyle')?.value ?? null,
            rotations: value.__shipDrawRotations?.length ?? null,
            alphas: value.__shipDrawAlphas?.length ?? null,
            sources: value.__shipDrawSources?.length ?? null,
            sourceRows: [...new Set(value.__shipDrawSourceY ?? [])],
            sourceColumns: [...new Set(value.__shipDrawSourceX ?? [])],
            status: document.querySelector('#status')?.textContent.trim() ?? null,
            errors: [...document.querySelectorAll('.error, .error-message, [role="alert"]')].map((node) => node.textContent.trim()),
          };
        });
        throw new Error(`sandbox ${preset} Futuristic sheet draw: expected six recorded draw calls; observed ${JSON.stringify(state)}`, { cause: error });
      }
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
      await page.screenshot({ path: join(SHOTS, `sandbox-futuristic-${preset}.png`) });
      await captureMobile(`sandbox-futuristic-${preset}-mobile.png`);

      check((await page.locator('#telemetry').textContent())?.includes('View: TOP-DOWN') === true, `${preset} should render the single top-down sheet while banking.`);
    }

    // Production-schema export must satisfy the shared schema, including the
    // required per-design shield orientation, and survive import/export intact.
    const exportGameAppearance = async (): Promise<Record<string, unknown>> => {
      // Export controls are inside the mapper accordion. Earlier rendering
      // checks switch among accordions, so reopen it before every export.
      await openAccordion('2. Asset Mapper & Auto-Center');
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
      await openAccordion('2. Asset Mapper & Auto-Center');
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

    await page.reload({ waitUntil: 'networkidle' });
    try {
      await page.waitForFunction(() => document.querySelectorAll('#file-list .file-row').length === 6, { timeout: 30000 });
    } catch (error) {
      const state = await page.evaluate(() => ({
        rows: [...document.querySelectorAll('#file-list .file-row')].map((row) => row.textContent.trim()),
        preset: document.querySelector<HTMLSelectElement>('#chassisPreset')?.value ?? null,
        style: document.querySelector<HTMLSelectElement>('#visualStyle')?.value ?? null,
        status: document.querySelector('#status')?.textContent.trim() ?? null,
        errors: [...document.querySelectorAll('.error, .error-message, [role="alert"]')].map((node) => node.textContent.trim()),
      }));
      throw new Error(`sandbox reload: expected six sheet rows; observed ${JSON.stringify(state)}`, { cause: error });
    }
    try {
      await page.waitForFunction(() => document.querySelectorAll('#file-list .mini-btn.active[data-slot="top"]').length === 1, null, { timeout: 30000 });
    } catch (error) {
      const state = await page.evaluate(() => ({
        activeTopButtons: [...document.querySelectorAll('#file-list .mini-btn.active[data-slot="top"]')].map((node) => node.textContent.trim()),
        rows: [...document.querySelectorAll('#file-list .file-row')].map((row) => row.textContent.trim()),
        preset: document.querySelector<HTMLSelectElement>('#chassisPreset')?.value ?? null,
        style: document.querySelector<HTMLSelectElement>('#visualStyle')?.value ?? null,
        status: document.querySelector('#status')?.textContent.trim() ?? null,
        errors: [...document.querySelectorAll('.error, .error-message, [role="alert"]')].map((node) => node.textContent.trim()),
      }));
      throw new Error(`sandbox reload: expected one active top sheet; observed ${JSON.stringify(state)}`, { cause: error });
    }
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

    await openAccordion('3. Ship Geometry & Mount Positions');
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
    await importProductionAppearance(firstAppearanceExport, 'restore-baseline-ship-appearance.json');

    // The obstacle and beam-preview probes above can run long enough for
    // transient sandbox damage to occur. Reset through the visible controls so
    // this independent CSS fallback assertion starts at full shield integrity.
    await openAccordion('4. Showcase & Enemy Drones');
    await page.locator('#clearDroneBtn').click();
    await page.locator('#resetShipBtn').click();
    // Reset turns the shield off; this fallback probe explicitly requires it on.
    // Set the hull and shield ranks explicitly: the expected radius (81) and
    // 7.15px outer stroke are the rank-10 production geometry, not rank-1 defaults.
    await setRange('hull', '10');
    await setRange('shield', '10');
    await page.locator('#shieldEnabled').check();

    // Exercise the missing-sheet fallback and verify the same canvas painter
    // used by production, rather than a separate CSS approximation.
    await openAccordion('1. Style, Colors & 0G Physics');
    await choose('shieldSource', 'css');
    try {
      await page.waitForFunction(() => {
        const shield = document.querySelector<HTMLElement>('#css-shield');
        const strokes = (window as unknown as { __sandboxShieldStrokes?: { radius: number; width: number }[] }).__sandboxShieldStrokes ?? [];
        return shield === null
          && strokes.some((entry) => Math.abs(entry.radius - 81) < 0.08 && Math.abs(entry.width - 7.15) < 0.08);
      }, null, { timeout: 10000 });
    } catch (error) {
      const state = await page.evaluate(() => {
        const shield = document.querySelector<HTMLElement>('#css-shield');
        const source = document.querySelector<HTMLSelectElement>('#shieldSource');
        const enabled = document.querySelector<HTMLInputElement>('#shieldEnabled');
        const strokes = (window as unknown as { __sandboxShieldStrokes?: { radius: number; width: number; alpha: number; color: string; shadowBlur: number }[] }).__sandboxShieldStrokes ?? [];
        return {
          shieldDisplay: shield === null ? null : getComputedStyle(shield).display,
          source: source?.value ?? null,
          enabled: enabled?.checked ?? null,
          canvas: [...document.querySelectorAll('canvas')].map((canvas) => ({ id: canvas.id, width: canvas.width, height: canvas.height })),
          recentStrokes: strokes.slice(-30),
          matchingRadii: strokes.filter((entry) => Math.abs(entry.radius - 81) < 0.08).slice(-10),
          bodyText: document.body.innerText.slice(0, 1000),
        };
      });
      throw new Error(`sandbox CSS shield fallback probe: observed ${JSON.stringify(state)}`, { cause: error });
    }
    const shieldFallback = await page.evaluate(() => {
      const strokes = (window as unknown as {
        __sandboxShieldStrokes?: { radius: number; width: number; alpha: number; color: string; shadowBlur: number }[];
      }).__sandboxShieldStrokes ?? [];
      return strokes.filter((entry) => Math.abs(entry.radius - 81) < 0.08);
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

    await resetSandboxPresentation();
    await choose('visualStyle', '2d');
    // The Futuristic default intentionally has decals disabled. Enable them
    // explicitly before testing independent Modern hull/decal colour editing.
    await page.locator('#decalNone').uncheck();
    check(await hidden('chassisPresetRow'), 'Modern 2D must hide the 3D chassis preset.');
    check(!(await hidden('hullColorRow')) && !(await hidden('decalColorRow')), 'Modern 2D must show hull and decal colours.');

    // Inspect the live SVG output rather than relying only on the unit-tested
    // SVG builder. Exercise rank, independent colours, and rapid decal toggles.
    await openAccordion('1. Style, Colors & 0G Physics');
    const readModernSvg = async (): Promise<{ path: string; markup: string }> => page.locator('#svg-rig svg').evaluate((svg) => ({
      path: svg.querySelector('path')?.getAttribute('d') ?? '',
      markup: svg.outerHTML,
    }));
    await page.locator('#hullColor').fill('#112233');
    await page.locator('#decalColor').fill('#445566');
    await page.keyboard.down('KeyW');
    await page.keyboard.down('AltLeft');
    await page.keyboard.down('Space');
    await compareProductionFixture('modern', 1);
    await openAccordion('1. Style, Colors & 0G Physics');
    await page.waitForFunction(() => document.querySelector('#svg-rig path')?.getAttribute('d')?.includes('35.4') === true);
    let modernSvg = await readModernSvg();
    check(modernSvg.path.includes('35.4'), 'Modern rank 1 should render the rank-1 hull span.');
    check(modernSvg.markup.includes('#112233') && modernSvg.markup.includes('#445566'), 'Modern SVG should apply independent hull and decal colours.');
    await centerSandboxShip();
      await page.screenshot({ path: join(SHOTS, 'sandbox-modern-rank-1.png') });

    await compareProductionFixture('modern', 5);
    await openAccordion('1. Style, Colors & 0G Physics');
    await centerSandboxShip();
      await page.screenshot({ path: join(SHOTS, 'sandbox-modern-rank-5.png') });

    await page.locator('#hullColor').fill('#223344');
    await page.locator('#decalColor').fill('#667788');
    await compareProductionFixture('modern', 10);
    await openAccordion('1. Style, Colors & 0G Physics');
    await page.waitForFunction(() => document.querySelector('#svg-rig path')?.getAttribute('d')?.includes('48') === true);
    modernSvg = await readModernSvg();
    check(modernSvg.path.includes('48'), 'Modern rank 10 should render the maximum hull span.');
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

    // Production PlayerPainter uses the seasonal Santa SVG for the Modern hull.
    // The sandbox must retain the selected chassis and show the same artwork.
    await page.locator('#chassisPreset').evaluate((element) => {
      const control = element as HTMLSelectElement;
      control.value = 'santa';
      control.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForFunction(() => {
      const image = document.querySelector<HTMLImageElement>('#svg-rig img[data-ship-art="santa"]');
      return image !== null && image.getAttribute('src') !== null;
    });
    check(await page.locator('#svg-rig img[data-ship-art="santa"]').count() === 1, 'Modern Santa should render the seasonal Santa hull artwork during the availability window.');
    check(await page.locator('#svg-rig svg').count() === 0, 'Modern Santa should not fall back to the generic Modern hull SVG while available.');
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
    await openAccordion('2. Asset Mapper & Auto-Center');
    await choose('orientation', 'up');
    await page.screenshot({ path: join(SHOTS, 'sandbox-retro-8bit.png') });
    await captureMobile('sandbox-retro-8bit-mobile.png');
    await page.reload({ waitUntil: 'networkidle' });
    try {
      await page.waitForFunction(() => document.querySelectorAll('#file-list .file-row').length === 6, { timeout: 30000 });
    } catch (error) {
      const state = await page.evaluate(() => ({
        rows: [...document.querySelectorAll('#file-list .file-row')].map((row) => row.textContent.trim()),
        preset: document.querySelector<HTMLSelectElement>('#chassisPreset')?.value ?? null,
        style: document.querySelector<HTMLSelectElement>('#visualStyle')?.value ?? null,
        status: document.querySelector('#status')?.textContent.trim() ?? null,
        errors: [...document.querySelectorAll('.error, .error-message, [role="alert"]')].map((node) => node.textContent.trim()),
      }));
      throw new Error(`sandbox Retro reload: expected six sheet rows; observed ${JSON.stringify(state)}`, { cause: error });
    }
    check((await page.locator('#visualStyle').inputValue()) === '8bit', 'visual style should persist after reload.');
    check((await page.locator('#orientation').inputValue()) === 'up', '8-Bit orientation should persist after reload.');
    await openAccordion('1. Style, Colors & 0G Physics');
    await choose('visualStyle', '3d');
    for (const [preset, orientation] of Object.entries(expected)) {
      await choose('chassisPreset', preset);
      await openAccordion('2. Asset Mapper & Auto-Center');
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
    problems.push(`${label}: browser test failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
  } finally {
    await context.close();
    await dev.close();
  }
}

async function mockAceAccount(context: BrowserContext, locale: string): Promise<void> {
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
  };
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
      body: JSON.stringify({ saves: [], tokens: { save: 0, load: 0 } }),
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
}

async function game(browser: Browser, origin: string, locale: string): Promise<void> {
  const label = `index.html (${locale})`;
  const contexts: BrowserContext[] = [
    await browser.newContext({ locale, viewport: { width: 1280, height: 800 } }),
    await browser.newContext({ locale, viewport: { width: 1280, height: 800 }, bypassCSP: true, reducedMotion: 'reduce' }),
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
  await page.goto(origin, { waitUntil: 'networkidle' });
  await profileLoaded;
  if (!(await opened(page, '#dlg-intro'))) problems.push(`${label}: the intro dialog did not open`);
  await checkLinks(page, origin, label);
  for (const [button, dialog] of INTRO_DIALOGS) {
    await page.click(button);
    if (!(await opened(page, dialog))) problems.push(`${label}: ${dialog} did not open from ${button}`);
    await page.keyboard.press('Escape');
    if (!(await opened(page, '#dlg-intro'))) problems.push(`${label}: the intro did not return after ${dialog}`);
  }
  const nameInput = page.locator('#intro-name');
  if (await nameInput.isEditable()) await nameInput.fill('TESTER');
  await page.waitForFunction(() => {
    const name = document.getElementById('intro-name') as HTMLInputElement | null;
    return name?.value === 'BROWSERTEST' || name?.value === 'TESTER';
  });
  for (const style of ['retro', 'modern', 'futuristic'] as const) {
    if (style !== 'retro') {
      await page.click('#intro-settings');
      if (!(await opened(page, '#dlg-settings'))) problems.push(`${label}: settings did not open to select ${style}`);
      await page.waitForFunction((wanted) => {
        const option = document.getElementById(`set-style-${wanted}`) as HTMLInputElement | null;
        return option?.disabled === false;
      }, style);
      await page.check(`#set-style-${style}`);
      await page.waitForFunction((wanted) => document.body.dataset['style'] === wanted, style);
      await page.keyboard.press('Escape');
      if (!(await opened(page, '#dlg-intro'))) problems.push(`${label}: settings did not return to the intro after selecting ${style}`);
    }
    await page.click('#intro-start');
    await page.waitForTimeout(1800);
    if (style === 'futuristic') {
      const retry = await page.evaluate(() => {
        const state = window as unknown as { __futuristicDecodeAttempts?: number; __futuristicDecodeFirstFailed?: boolean };
        return { attempts: state.__futuristicDecodeAttempts ?? 0, failed: state.__futuristicDecodeFirstFailed ?? false };
      });
      if (!retry.failed || retry.attempts < 2) problems.push(label + ': production Futuristic player sheet should retry after one transient decode failure (attempts=' + String(retry.attempts) + ').');
    }
    // Freeze the run and render deterministic live-world fixtures at three
    // mastery ranks; these exercise the production presenter stack, not a
    // screenshot-only mock of the ship.
    await page.evaluate(() => {
      const api = (window as unknown as { __STAR_EATER_TEST__?: { pause: () => void } }).__STAR_EATER_TEST__;
      if (api === undefined) throw new Error('Browser-test state fixture API is unavailable');
      api.pause();
    });
    const rankFrames: string[] = [];
    const layerFrames: string[] = [];
    for (const rank of [1, 5, 10]) {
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
            beamEnergyUse: module('beamWeapon', 'energyUse'),
            beamCooldown: module('beamWeapon', 'cooldown'),
            beamOverheat: module('beamWeapon', 'overheatChance'),
            beamDuration: module('beamWeapon', 'duration'),
            ionPower: layer('ionCore')?.variation ?? 1,
          },
        };
      });
      productionShipFixtures.set(style + '|' + String(rank), fixture);
      if (layerFrames.includes(fixture.signature)) problems.push(label + ': ' + style + ' canonical ship layers did not change between mastery ranks');
      layerFrames.push(fixture.signature);
      const frame = await page.locator('#arena').evaluate((node) => (node as HTMLCanvasElement).toDataURL());
      if (rankFrames.includes(frame)) problems.push(label + ': ' + style + ' ship output did not change between mastery ranks');
      rankFrames.push(frame);
      if (style === 'futuristic' && rank === 10) {
        const hudLayout = await page.evaluate(() => {
          const hud = document.querySelector<HTMLElement>('.hud');
          const item = document.getElementById('hud-miniboss-item');
          if (hud === null || !(item instanceof HTMLElement) || item.hidden) return { checked: false, overlaps: [] as string[] };
          const bounds = item.getBoundingClientRect();
          const overlaps = [...hud.querySelectorAll<HTMLElement>('.hud-item')]
            .filter((peer) => peer !== item && !peer.hidden)
            .filter((peer) => {
              const other = peer.getBoundingClientRect();
              return bounds.left < other.right - 1 && bounds.right > other.left + 1
                && bounds.top < other.bottom - 1 && bounds.bottom > other.top + 1;
            })
            .map((peer) => peer.id || peer.textContent.trim() || 'unnamed HUD item');
          return { checked: true, overlaps };
        });
        if (hudLayout.checked && hudLayout.overlaps.length > 0) {
          problems.push(label + ': Futuristic mini-boss HUD readout overlaps another HUD item: ' + hudLayout.overlaps.join(', '));
        }
      }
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
    await page.click('#btn-pause');
    if (!(await opened(page, '#dlg-pause'))) problems.push(`${label}: the pause dialog did not open in ${style}`);
    await page.click('#dlg-pause button[value="quit"]');
    if (!(await opened(page, '#dlg-intro'))) problems.push(`${label}: quitting did not return to the title after ${style}`);
  }

  // Start at the first real boss level in a browser-test-only practice run.
  // This exercises production boss sprites and attack presentation, not a
  // hand-built boss mock.
  for (const style of ['retro', 'modern', 'futuristic'] as const) {
    const bossPage = await play.newPage();
    watch(bossPage, label + ' boss ' + style);
    await bossPage.goto(origin + '?invincible&level=15', { waitUntil: 'networkidle' });
    if (!(await opened(bossPage, '#dlg-intro'))) problems.push(label + ': boss fixture intro did not open for ' + style);
    await bossPage.click('#intro-settings');
    if (!(await opened(bossPage, '#dlg-settings'))) problems.push(label + ': boss fixture settings did not open for ' + style);
    await bossPage.waitForFunction((wanted) => {
      const option = document.getElementById('set-style-' + wanted) as HTMLInputElement | null;
      return option?.disabled === false;
    }, style);
    await bossPage.check('#set-style-' + style);
    await bossPage.waitForFunction((wanted) => document.body.dataset['style'] === wanted, style);
    await bossPage.keyboard.press('Escape');
    await bossPage.click('#intro-start');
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
    await bossPage.goto(origin + '?invincible&level=' + String(level), { waitUntil: 'networkidle' });
    if (!(await opened(bossPage, '#dlg-intro'))) problems.push(label + ': boss fixture intro did not open for ' + bossId);
    await bossPage.click('#intro-settings');
    if (!(await opened(bossPage, '#dlg-settings'))) problems.push(label + ': boss fixture settings did not open for ' + bossId);
    await bossPage.check('#set-style-futuristic');
    await bossPage.waitForFunction(() => document.body.dataset['style'] === 'futuristic');
    await bossPage.keyboard.press('Escape');
    await bossPage.click('#intro-start');
    const bossLoaded = await bossPage.waitForFunction((wanted) => {
      const api = (window as unknown as { __STAR_EATER_TEST__?: { world: () => { bosses: { dead: boolean; def: { id: string } }[] } | null } }).__STAR_EATER_TEST__;
      return api?.world()?.bosses.some((boss) => !boss.dead && boss.def.id === wanted) ?? false;
    }, bossId, { timeout: 12000 }).then(() => true).catch(() => false);
    if (!bossLoaded) problems.push(label + ': expected boss ' + bossId + ' did not enter the Futuristic production world at level ' + String(level));
    const bossSpriteLoaded = await bossPage.evaluate((wanted) => {
      const api = (window as unknown as { __STAR_EATER_TEST__?: { world: () => { bosses: { dead: boolean; def: { id: string; sprite: string; color: string; size: number } }[] } | null; spriteAvailable: (name: string, color: string, size: number) => boolean } }).__STAR_EATER_TEST__;
      const boss = api?.world()?.bosses.find((entry) => !entry.dead && entry.def.id === wanted);
      return boss !== undefined && api?.spriteAvailable(boss.def.sprite, boss.def.color, boss.def.size) === true;
    }, bossId);
    if (!bossSpriteLoaded) problems.push(label + ': Futuristic boss sprite did not load for ' + bossId);
    const attackStarted = await bossPage.waitForFunction((wanted) => {
      const api = (window as unknown as { __STAR_EATER_TEST__?: { world: () => { bosses: { dead: boolean; def: { id: string }; running: unknown }[] } | null } }).__STAR_EATER_TEST__;
      return api?.world()?.bosses.some((boss) => !boss.dead && boss.def.id === wanted && boss.running !== null) ?? false;
    }, bossId, { timeout: 20000 }).then(() => true).catch(() => false);
    if (!attackStarted) problems.push(label + ': expected boss ' + bossId + ' did not start an attack in the fixture window');
    await bossPage.screenshot({ path: join(SHOTS, label + '-production-boss-' + bossId + '-active.png') });
    await bossPage.close();
  }

  const axePage = await axe.newPage();
  await axePage.goto(origin, { waitUntil: 'networkidle' });
  await opened(axePage, '#dlg-intro');
  await axePage.click('#intro-settings');
  if (await opened(axePage, '#dlg-settings')) await axePage.check('#set-motion');
  await axePage.keyboard.press('Escape');
  await opened(axePage, '#dlg-intro');
  await audit(axePage, `${label} intro`);
  await dialogsIn(axePage, label, 'retro');
  await dialogsIn(axePage, label, 'modern');
  await audit(axePage, `${label} modern intro`);
  await dialogsIn(axePage, label, 'futuristic');
  await audit(axePage, `${label} futuristic intro`);
  await axePage.evaluate(() => {
    document.body.dataset['style'] = 'retro';
  });
  await axePage.click('#intro-start');
  await axePage.waitForTimeout(1000);
  await audit(axePage, `${label} playing`);
  await axePage.click('#btn-pause');
  if (await opened(axePage, '#dlg-pause')) {
    await audit(axePage, `${label} paused`);
    await styled(axePage, label, '#dlg-pause', 'retro');
  }
  for (const context of contexts) await context.close();
}

mkdirSync(SHOTS, { recursive: true });
process.env['VITE_LEADERBOARD_URL'] = 'http://127.0.0.1:4173/api';
await build({ root, mode: 'browser-test', build: { outDir: 'dist-browser-test', emptyOutDir: true } });
const server = await preview({
  root,
  mode: 'browser-test',
  logLevel: 'error',
  build: { outDir: 'dist-browser-test' },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true, open: false },
});
const browser = await chromium.launch();
try {
  const origin = server.resolvedUrls?.local[0];
  if (origin === undefined) throw new Error('vite preview did not report a local URL.');
  await documents(browser, origin);
  for (const locale of ['en-US', 'hr-HR']) await game(browser, origin, locale);
  await sandbox(browser);
} finally {
  await browser.close();
  await server.close();
}
for (const problem of problems) process.stderr.write(`${problem}\n`);
process.stdout.write(`Browser gate: ${String(problems.length)} problem(s).\n`);
process.exitCode = problems.length === 0 ? 0 : 1;