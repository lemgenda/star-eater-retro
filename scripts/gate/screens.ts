/**
 * What a player sees around a run: start screen, portraits, the turn of a phone, films
 * and scenes.
 */
import { cutScenes, SCENE_STYLES } from '../cut-scenes.ts';
import { deviceNotice } from '../device-notice.ts';
import { firstLanguage, NEUTRAL_ZONE } from '../first-language.ts';
import { landscape } from '../landscape.ts';
import { offlinePage } from '../offline-page.ts';
import { openingFilm, type OpeningTools } from '../opening.ts';
import { pilotPortrait } from '../pilot-portrait.ts';
import { declineSanta, lookAtSanta } from '../santa-invitation.ts';
import { startScreen, type StartScreenTools } from '../start-screen.ts';
import { mockAceAccount } from './account.ts';
import { NO_SCENES, problems, SHOTS, watch } from './evidence.ts';
import { audit, opened } from './page-checks.ts';
import { chooseStyle } from './stage1-page.ts';
import type { Browser } from 'playwright';

/** The start screen of a player who has a run and saved games, in a context where axe may run. */
export async function startScreens(browser: Browser, origin: string, locale: string, label: string): Promise<void> {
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
export async function portraits(browser: Browser, origin: string, locale: string, label: string): Promise<void> {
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
export async function phoneTurns(browser: Browser, origin: string, locale: string, label: string): Promise<void> {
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
export async function scenesOf(browser: Browser, origin: string, locale: string, label: string): Promise<void> {
  await firstLanguage(browser, origin, label, (context) => mockAceAccount(context, locale), (condition, message) => {
    if (!condition) problems.push(message);
  });
  const openingTools: OpeningTools = {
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
  };
  await openingFilm(browser, openingTools);
  await deviceNotice(browser, openingTools);
  await offlinePage(browser, openingTools);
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
