/**
 * Checks that hold for any page or dialog: axe-core, and the look of an open dialog in a
 * style.
 */
import { problems, root, SHOTS } from './evidence.ts';
import type { AxeResults } from 'axe-core';
import { join } from 'node:path';
import type { Page } from 'playwright';

const AXE = join(root, 'node_modules', 'axe-core', 'axe.min.js');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
/** Per checked style: the smallest legible dialog text, and whether dialogs are square. */
const STYLE_CHECKS = {
  retro: { minFontPx: 8, square: true, font: null },
  modern: { minFontPx: 12, square: false, font: '16px "Exo 2"' },
  futuristic: { minFontPx: 12, square: false, font: '16px "Exo 2"' },
} as const;
export type CheckedStyle = keyof typeof STYLE_CHECKS;

/** A green window that still unfolds is smaller than it will be: judge it once it stands. */
async function atRest(page: Page): Promise<void> {
  await page.waitForFunction(() => [...document.querySelectorAll('.start-window, .holo')].every((view) =>
    view.getAnimations().every((motion) => motion.playState !== 'running')));
}

export async function audit(page: Page, label: string): Promise<void> {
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

export async function opened(page: Page, selector: string): Promise<boolean> {
  return page.waitForSelector(`${selector}[open]`, { timeout: 5000 }).then(
    () => true,
    () => false,
  );
}

/** Checks the open dialog in `style` and saves a screenshot of it. */
export async function styled(page: Page, label: string, name: string, style: CheckedStyle, part = ''): Promise<void> {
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
