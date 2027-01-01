/**
 * Whether the parts of the screen stand clear of each other and fit it.
 */
import { CAMERA_SCREEN, checkCameraCutout } from '../camera-cutout.ts';
import { NEUTRAL_ZONE } from '../first-language.ts';
import { cutChoices, scrolling, tooWide } from '../holo-windows.ts';
import { mockAceAccount } from './account.ts';
import { NO_SCENES, problems } from './evidence.ts';
import type { CheckedStyle } from './page-checks.ts';
import { settleNotice } from './stage1-page.ts';
import type { Browser, Page } from 'playwright';

/** Windows as wide as the screen leave room for the camera of an iPhone. */
export async function cameraCutout(browser: Browser, origin: string, locale: string, label: string): Promise<void> {
  const context = await browser.newContext({ locale, timezoneId: NEUTRAL_ZONE, viewport: CAMERA_SCREEN, isMobile: true, hasTouch: true });
  try {
    await mockAceAccount(context, locale);
    for (const fault of await checkCameraCutout(context, origin + NO_SCENES)) problems.push(`${label}: ${fault}`);
  } finally {
    await context.close();
  }
}

/** On the narrowest phone a notice keeps clear of the radar and the pause button beside it. */
export async function noticeStandsClear(page: Page): Promise<boolean> {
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

/** Wide windows have the gauges beside the field, squarer ones above it. Nothing covers it or another part, and it gets most of the width. */
async function gaugesFit(page: Page, label: string): Promise<void> {
  for (const [width, height, least] of [[1920, 1080, 0.8], [2000, 970, 0.8], [1366, 768, 0.74], [1280, 720, 0.7], [1180, 820, 0.7]] as const) {
    await page.setViewportSize({ width, height });
    const found = await page.evaluate((wanted) => {
      window.scrollTo(0, 0);
      const field = document.querySelector('#arena')?.getBoundingClientRect();
      if (field === undefined) return ['no play field'];
      const faults: string[] = [];
      const seen: { readonly name: string; readonly box: DOMRect }[] = [];
      if (field.width / window.innerWidth < wanted) faults.push(`the play field has ${String(Math.round(field.width))} px`);
      if (field.bottom > window.innerHeight + 1) faults.push('the play field leaves the window');
      for (const item of document.querySelectorAll<HTMLElement>('.hud-item, .power, .boss-bar, .rank-tag, .topbar-best, .icon-button, .topbar > .music-display')) {
        const box = item.getBoundingClientRect();
        if (box.width === 0 || !item.checkVisibility() || item.closest('dialog') !== null) continue;
        const name = item.id === '' ? item.dataset['hud'] ?? item.className : item.id;
        if (box.left < -1 || box.right > window.innerWidth + 1) faults.push(`${name} leaves the window`);
        if (box.right > field.left + 1 && box.left < field.right - 1 && box.bottom > field.top + 1 && box.top < field.bottom - 1) faults.push(`${name} covers the play field`);
        const under = seen.find((other) => box.right > other.box.left + 1 && box.left < other.box.right - 1 && box.bottom > other.box.top + 1 && box.top < other.box.bottom - 1);
        if (under !== undefined) faults.push(`${name} covers ${under.name}`);
        seen.push({ name, box });
      }
      return faults;
    }, least);
    for (const fault of found) problems.push(`${label} at ${String(width)} x ${String(height)}: ${fault}`);
  }
}

/** The canvas is as large as the 16:9 field in a low, wide window, and every page of every window fits a 320 px screen. */
export async function layoutFits(page: Page, label: string, style: CheckedStyle): Promise<void> {
  const size = page.viewportSize();
  await page.setViewportSize({ width: 1366, height: 650 });
  const ratio = await page.evaluate(() => {
    const box = document.querySelector('#arena')?.getBoundingClientRect();
    return box === undefined ? 0 : box.width / box.height;
  });
  if (Math.abs(ratio - 16 / 9) > 0.02) problems.push(`${label}: the ${style} play field is not 16:9 in a low, wide window (${ratio.toFixed(2)})`);
  await gaugesFit(page, `${label} ${style}`);
  const cut = await cutChoices(page);
  if (cut.length > 0) problems.push(`${label}: ${style} select boxes cut their words: ${cut.join(', ')}`);
  await page.setViewportSize({ width: 667, height: 375 });
  const scrolled = await scrolling(page);
  if (scrolled.length > 0) problems.push(`${label}: ${style} windows scroll on a phone: ${scrolled.join(', ')}`);
  await page.setViewportSize({ width: 320, height: 568 });
  const outside = await tooWide(page);
  if (await page.locator('#stats-list > *').count() === 0) outside.push('no statistics');
  if (outside.length > 0) problems.push(`${label}: ${style} windows leave a 320 px screen: ${outside.join(', ')}`);
  if (size !== null) await page.setViewportSize(size);
}
