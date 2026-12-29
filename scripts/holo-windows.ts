/**
 * The windows in the green holoscreen, for the browser gate: every page of a
 * window opens from its tab, keeps its words and controls inside the window,
 * and none is wider than the smallest screen.
 */
import type { Page } from 'playwright';

/** Presses each tab of the open window in turn and lets `look` see its page. */
export async function eachPage(page: Page, dialog: string, look: (name: string) => Promise<void>): Promise<void> {
  const tabs = await page.locator(`${dialog} [role="tab"]`).evaluateAll((nodes) => nodes.filter((node) => node.checkVisibility()).map((node) => node.id));
  for (const tab of tabs) {
    await page.click(`#${tab}`);
    await look(tab);
  }
  if (tabs.length === 0) await look(dialog.slice(1));
}

/** Turns the cards of the open window, as a player does, until `part` is on show. */
export async function turnTo(page: Page, dialog: string, part: string): Promise<void> {
  const next = page.locator(`${dialog} .holo-cards [data-turn="next"]`);
  for (let turns = 0; turns < 8 && !(await page.locator(part).isVisible()) && await next.isVisible(); turns++) await next.click();
}

/** What of the open window is cut off or stands outside it. */
export function misplaced(page: Page, dialog: string): Promise<string[]> {
  return page.evaluate((selector) => {
    const box = document.querySelector<HTMLElement>(`${selector}[open]`);
    if (box === null) return ['the window is not open'];
    const outer = box.getBoundingClientRect();
    const found: string[] = [];
    if (outer.left < -1 || outer.top < -1 || outer.right > innerWidth + 1 || outer.bottom > innerHeight + 1) found.push('the window leaves the screen');
    for (const node of box.querySelectorAll<HTMLElement>('button, a, input:not([aria-hidden]), select, .holo-body')) {
      if (!node.checkVisibility()) continue;
      const own = node.getBoundingClientRect();
      if (own.left < outer.left - 1 || own.right > outer.right + 1) found.push(node.id === '' ? node.className : node.id);
    }
    return found;
  }, dialog);
}

/** Opens every page of every window at the present size of the page; returns those that are too wide. */
export function tooWide(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    // The windows follow a new size of the page in its next frame.
    await new Promise<void>((done) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          done();
        });
      });
    });
    const found: string[] = [];
    for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog.holo')) {
      const pages = [...dialog.querySelectorAll<HTMLElement>('.holo-page')];
      const before = pages.map((part) => part.hidden);
      dialog.showModal();
      for (const shown of pages) {
        for (const part of pages) part.hidden = part !== shown;
        // Its parts, not the window: the line along the cut corners of Modern lies over the border.
        const right = dialog.getBoundingClientRect().right + 1;
        const parts = [...dialog.children, ...dialog.querySelectorAll('.holo-main > *'), shown];
        if (right > innerWidth + 2 || parts.some((part) => part.scrollWidth > part.clientWidth + 1 || part.getBoundingClientRect().right > right)) found.push(`${dialog.id} ${shown.id}`);
      }
      for (const [i, part] of pages.entries()) part.hidden = before[i] ?? true;
      dialog.close();
    }
    return found;
  });
}

/** Opens every page of every window; returns those that scroll. On a sideways phone they turn cards instead (ui/holo/holo-cards.ts). */
export function scrolling(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    // Cards are cut in the frame after a change.
    const cutAnew = async (): Promise<void> => {
      for (let frame = 0; frame < 3; frame++) {
        await new Promise((done) => {
          requestAnimationFrame(done);
        });
      }
    };
    const found: string[] = [];
    for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog.holo')) {
      const pages = [...dialog.querySelectorAll<HTMLElement>('.holo-page')];
      const before = pages.map((part) => part.hidden);
      dialog.showModal();
      for (const shown of pages) {
        for (const part of pages) part.hidden = part !== shown;
        await cutAnew();
        for (const part of dialog.querySelectorAll<HTMLElement>('.holo-body, .holo-tabs, .holo-side')) {
          if (part.clientHeight > 0 && part.scrollHeight > part.clientHeight + 1) found.push(`${dialog.id} ${shown.id} ${part.className} (${String(part.scrollHeight)} in ${String(part.clientHeight)} px)`);
        }
      }
      for (const [i, part] of pages.entries()) part.hidden = before[i] ?? true;
      dialog.close();
    }
    return found;
  });
}

/** Every choice of every select box whose words do not fit into the closed box. */
export function cutChoices(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const pen = document.createElement('canvas').getContext('2d');
    if (pen === null) return ['no canvas to measure words with'];
    const found: string[] = [];
    for (const select of document.querySelectorAll<HTMLSelectElement>('dialog.holo select')) {
      const dialog = select.closest('dialog');
      if (dialog === null) continue;
      const wasOpen = dialog.open;
      const hidden: HTMLElement[] = [];
      for (let part: HTMLElement | null = select; part !== null && part !== dialog; part = part.parentElement) if (part.hidden) hidden.push(part);
      for (const part of hidden) part.hidden = false;
      if (!wasOpen) dialog.showModal();
      const look = getComputedStyle(select);
      const room = select.clientWidth - Number.parseFloat(look.paddingLeft) - Number.parseFloat(look.paddingRight);
      pen.font = `${look.fontWeight} ${look.fontSize} ${look.fontFamily}`;
      pen.letterSpacing = look.letterSpacing;
      for (const { text } of select.options) if (pen.measureText(text).width > room + 1) found.push(`${select.id}: ${text}`);
      if (!wasOpen) dialog.close();
      for (const part of hidden) part.hidden = true;
    }
    return found;
  });
}
