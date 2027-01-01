/**
 * The game in one language, from the first start to the end of a run.
 */
import { NEUTRAL_ZONE } from '../first-language.ts';
import { misplaced } from '../holo-windows.ts';
import { declineSanta } from '../santa-invitation.ts';
import { startCampaign } from '../start-screen.ts';
import { mockAceAccount } from './account.ts';
import { checkLinks } from './documents.ts';
import { bossFights, NO_SCENES, problems, productionShipFixtures, SHOTS, watch } from './evidence.ts';
import { dialogsIn, INTRO_DIALOGS } from './intro-dialogs.ts';
import { layoutFits } from './layout.ts';
import { audit, opened, styled } from './page-checks.ts';
import { chooseStyle } from './stage1-page.ts';
import { stage1 } from './stage1.ts';
import { join } from 'node:path';
import type { Browser, BrowserContext } from 'playwright';

/** The game in one language: runtime in a normal context, axe in a CSP-bypassing one. */
export async function game(browser: Browser, origin: string, locale: string): Promise<void> {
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
    // Starting a run awaits the run ticket before creating the world.
    await page.waitForFunction(() => {
      const api = (window as unknown as { __STAR_EATER_TEST__?: { world: () => unknown } }).__STAR_EATER_TEST__;
      const world = api?.world();
      return world !== null && world !== undefined;
    });
    // The pictures below take minutes on a loaded computer; nobody may shoot the ship down meanwhile.
    await page.evaluate(() => {
      const { options } = (window as unknown as { __STAR_EATER_TEST__: { world: () => { options: { invincible?: boolean } } } }).__STAR_EATER_TEST__.world();
      options.invincible = true;
    });
    await page.waitForTimeout(1800);

    // The live background: its pictures are there, it is seen behind the arena, it
    // moves with the ship, and it stands still with less motion.
    const backgroundAudit = await page.evaluate(async (activeStyle) => {
      const failures: string[] = [];
      const canvas = document.querySelector<HTMLCanvasElement>('.starfield > .starfield-canvas');
      if (canvas?.checkVisibility() !== true) return { failures: [activeStyle + ' background is not visible'] };
      const counts = (canvas.dataset['pictures'] ?? '').split(' ').map(Number);
      if (counts[0] !== 6) failures.push(activeStyle + ' must show exactly six base pictures; found ' + String(counts[0]));
      if (counts.length !== 5 || counts.some((count) => !(count > 0))) failures.push(activeStyle + ' background has a layer without a picture: ' + counts.join(' '));
      const room = canvas.parentElement?.getBoundingClientRect();
      const box = canvas.getBoundingClientRect();
      if (room === undefined || Math.abs(room.width - box.width) > 1 || Math.abs(room.height - box.height) > 1) failures.push(activeStyle + ' background does not fill its room');
      const { player } = (window as unknown as { __STAR_EATER_TEST__: { world: () => { player: { pos: { x: number; y: number } } } } }).__STAR_EATER_TEST__.world();
      // Read a copy: reading the canvas back would change how Chromium draws it.
      const copy = document.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      const ctx = copy.getContext('2d', { willReadFrequently: true });
      if (ctx === null) throw new Error('Canvas 2D is not available for the background audit');
      const seenAt = async (x: number, y: number): Promise<string> => {
        for (let frame = 0; frame < 3; frame++) {
          Object.assign(player.pos, { x, y });
          await new Promise(requestAnimationFrame);
        }
        ctx.clearRect(0, 0, copy.width, copy.height);
        ctx.drawImage(canvas, 0, 0);
        return copy.toDataURL();
      };
      const left = await seenAt(200, 200);
      const pixels = ctx.getImageData(0, 0, copy.width, copy.height).data;
      let lit = 0;
      for (let at = 0; at < pixels.length; at += 4) if (Math.max(pixels[at] ?? 0, pixels[at + 1] ?? 0, pixels[at + 2] ?? 0) > 16) lit += 1;
      if (lit < pixels.length / 4 / 50) failures.push(activeStyle + ' background is nearly black: ' + String(lit) + ' lit pixels');
      if (left === await seenAt(1080, 520)) failures.push(activeStyle + ' background does not move with the ship');
      document.body.classList.add('reduced-motion');
      if (await seenAt(200, 200) !== await seenAt(1080, 520)) failures.push(activeStyle + ' background must stand still with less motion');
      document.body.classList.remove('reduced-motion');
      return { failures };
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
