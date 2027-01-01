/**
 * What the Stage 1 scenarios do on the page and read from it.
 */
import { stringsEn } from '../../js/modules/ui/strings-en.ts';
import { stringsHr } from '../../js/modules/ui/strings-hr.ts';
import { turnTo } from '../holo-windows.ts';
import { declineSanta } from '../santa-invitation.ts';
import { startCampaign } from '../start-screen.ts';
import { NO_SCENES } from './evidence.ts';
import type { CheckedStyle } from './page-checks.ts';
import type { Page } from 'playwright';

/** The slice of the browser-test API (`js/main.ts`) the Stage 1 scenarios drive. */
export interface StageWindow {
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

/**
 * Compare the visible game text with the string table of the browser's
 * language. The style was changed in settings first, which once turned a
 * Croatian game into an English one.
 */
export async function inspectLanguage(page: Page, locale: string): Promise<{ lang: string; formLanguage: string; checked: number; wrong: string[]; notice: string; noticeTranslated: boolean }> {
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

/** Change one setting and change it back: the whole form is stored each time, the language too. */
async function changeASetting(page: Page): Promise<void> {
  await page.click('#intro-settings');
  await page.waitForSelector('#dlg-settings[open]');
  for (let turn = 0; turn < 2; turn += 1) await page.click('label[for="set-music-muted"]');
  await page.click('#dlg-settings .holo-close');
  await page.waitForSelector('#dlg-settings', { state: 'hidden' });
}

/** Choose a style in the profile, the way a signed-in player does, from the start screen. */
export async function chooseStyle(page: Page, style: CheckedStyle): Promise<void> {
  await page.click('#intro-profile');
  await page.waitForSelector('#dlg-profile[open]');
  await page.waitForFunction((wanted) =>
    document.querySelector<HTMLOptionElement>(`#profile-style option[value="${wanted}"]`)?.disabled === false, style);
  await turnTo(page, '#dlg-profile', '#profile-style');
  await page.selectOption('#profile-style', style);
  await page.waitForFunction((wanted) =>
    document.body.dataset['style'] === wanted && (window as unknown as StageWindow).__STAR_EATER_TEST__.activeStyle() === wanted, style);
  await page.click('#dlg-profile .holo-close');
  await page.waitForSelector('#dlg-profile', { state: 'hidden' });
}

/** Load a level 15 boss run in Modern, and hold until its boss is in the world. */
export async function startStage1Run(page: Page, origin: string): Promise<void> {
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
export async function resumeStage1Run(page: Page): Promise<void> {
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
export async function switchStage1Style(page: Page, style: CheckedStyle, reduceMotion = false): Promise<void> {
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
export async function holdStage1Effects(page: Page): Promise<boolean> {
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
export async function settleNotice(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const notice = document.querySelector<HTMLElement>('#notice');
    return notice !== null && !notice.hidden && notice.getAnimations().every((animation) => animation.playState === 'finished');
  });
}

/** What a player can see and reach right now, read from layout rather than from markup alone. */
export async function inspectStage1(page: Page): Promise<{
  tint: number; flash: number; effectNodes: number; effectShapes: number; notice: boolean; noticeAboveEffects: boolean; pause: boolean; mute: boolean;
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
      effectShapes: document.querySelectorAll('.modern-effect:not([hidden])').length,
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

export const WORLD_EFFECTS = ['purpleWave', 'ionRing', 'bossGlow', 'bossTransition', 'wreck'] as const;
type WorldEffect = (typeof WORLD_EFFECTS)[number];

/**
 * Turn each world effect on alone and compare pixels and SVG nodes with the
 * frame without it, to find which layers paint it. The run is held, so the
 * only difference between the two frames is the effect. It ends with all of
 * them on, spread over the arena, for the screenshot.
 */
export async function paintedBy(page: Page): Promise<{ painters: Record<string, string>; steady: boolean; gradients: number; home: { x: number; y: number } }> {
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
