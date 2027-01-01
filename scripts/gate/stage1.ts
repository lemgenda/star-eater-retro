/**
 * Stage 1: effects, notices and ships of a boss fight, in every style, on a computer and
 * on a phone.
 */
import { NEUTRAL_ZONE } from '../first-language.ts';
import { mockAceAccount } from './account.ts';
import { recordStage1Scenario, SHOTS, watch } from './evidence.ts';
import { cameraCutout, noticeStandsClear } from './layout.ts';
import { type CheckedStyle, opened } from './page-checks.ts';
import { holdStage1Effects, inspectLanguage, inspectStage1, paintedBy, resumeStage1Run, type StageWindow, startStage1Run, switchStage1Style, WORLD_EFFECTS } from './stage1-page.ts';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';

/**
 * Stage 1 overlay combinations: the production renderer, HUD, notice and
 * cutscene are active together, and each screenshot shows the whole
 * combination its scenario names.
 */
export async function stage1(browser: Browser, page: Page, origin: string, locale: string, label: string): Promise<void> {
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
  // Modern loads its object layer on demand and draws on the canvas until then.
  await page.waitForSelector('.modern-object-layer', { state: 'attached' });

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
    modern.effectNodes > 5 && modern.effectShapes > 5 && modern.hudReadable && modern.pause && modern.mute && modern.effectsPointerEvents === 'none' &&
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
  await cameraCutout(browser, origin, locale, label);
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
