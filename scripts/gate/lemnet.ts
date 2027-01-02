/**
 * LemNet in the built site, as an admin plays it: the trained Admiral arrives
 * and commands, under the security policy the site has, and the fixed rules
 * take its place when its file is broken.
 */
import { NEUTRAL_ZONE } from '../first-language.ts';
import { declineSanta } from '../santa-invitation.ts';
import { mockAceAccount } from './account.ts';
import { NO_SCENES, problems, SHOTS, watch } from './evidence.ts';
import { opened } from './page-checks.ts';
import { join } from 'node:path';
import type { Browser } from 'playwright';

const MODEL = '**/models/lemnet_admiral.bin';
const FALLBACK = 'lemnet.admiralFallback';

interface Seen {
  readonly round: number;
  readonly trained: boolean;
  /** Ships or bosses that follow an order now. */
  readonly ordered: number;
}

/** Starts LemNet in a page of its own and looks at the fight; `broken` spoils the file of the model. */
async function play(browser: Browser, origin: string, locale: string, broken: boolean): Promise<void> {
  const label = `LemNet (${locale}${broken ? ', without its model' : ''})`;
  const context = await browser.newContext({ locale, timezoneId: NEUTRAL_ZONE, viewport: { width: 1280, height: 800 } });
  await mockAceAccount(context, locale);
  await context.route('**/api/v1/me', async (route) => {
    const me = { nickname: 'BROWSERTEST', role: 'admin', tier: 'ace', locale: locale === 'hr-HR' ? 'hr' : 'en', rights: ['playCampaign', 'playEndless', 'devTools'] };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(me) });
  });
  const page = await context.newPage();
  const said: string[] = [];
  let asked = 0;
  page.on('request', (request) => {
    if (request.url().includes('lemnet_admiral')) asked += 1;
  });
  page.on('console', (message) => said.push(message.text()));
  if (broken) await context.route(MODEL, (route) => route.fulfill({ status: 200, contentType: 'application/octet-stream', body: 'not a model' }));
  else watch(page, label);
  await page.goto(origin + NO_SCENES, { waitUntil: 'networkidle' });
  await declineSanta(page);
  if (asked > 0) problems.push(`${label}: the start screen fetched the model, which only a run of LemNet needs`);
  await page.locator('#console-lemnet:not([aria-disabled="true"])').click();
  const seen = await page.waitForFunction((): Seen | null => {
    const api = (window as unknown as { __STAR_EATER_TEST__?: { world: () => { enemies: { order: unknown }[]; bosses: { order: unknown }[]; options: { invincible?: boolean }; run: { lemnet: { round: number; admiral: { trained: boolean } } | null } } | null } }).__STAR_EATER_TEST__;
    const world = api?.world() ?? null;
    if (world?.run.lemnet == null) return null;
    world.options.invincible = true;
    const ordered = [...world.enemies, ...world.bosses].filter(({ order }) => order != null).length;
    return ordered === 0 ? null : { round: world.run.lemnet.round, trained: world.run.lemnet.admiral.trained, ordered };
  }, undefined, { timeout: 30_000 }).then((handle) => handle.jsonValue());
  if (seen?.trained !== !broken) problems.push(`${label}: the wrong Admiral commands: ${JSON.stringify(seen)}`);
  if (said.some((text) => text.includes(FALLBACK)) !== broken) problems.push(`${label}: the log ${broken ? 'does not say' : 'says'} that the fixed rules took over`);
  await page.keyboard.press('Escape');
  if (!(await opened(page, '#dlg-pause'))) problems.push(`${label}: the pause window did not open`);
  // The window unfolds first.
  await page.waitForFunction(() => document.getAnimations().every((one) => one.playState !== 'running' || one.effect?.getComputedTiming().iterations === Infinity));
  const facts = await page.locator('#pause-facts').innerText();
  if (!facts.includes('Admiral')) problems.push(`${label}: the pause window does not name the Admiral: ${facts}`);
  await page.screenshot({ path: join(SHOTS, `lemnet-${locale}-${broken ? 'rules' : 'trained'}.png`) });
  await context.close();
}

export async function lemnet(browser: Browser, origin: string, locale: string): Promise<void> {
  await play(browser, origin, locale, false);
  await play(browser, origin, locale, true);
}
