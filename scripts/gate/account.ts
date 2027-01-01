/**
 * A signed-in player on a server that answers from here.
 */
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { servePilot } from '../pilot-portrait.ts';
import { serveSanta } from '../santa-invitation.ts';
import { serveGameSetup } from '../serve-game-setup.ts';
import type { BrowserContext } from 'playwright';

/** The best score of every board: a name of twelve letters, the most there may be, and a number of eight digits. */
const RECORD = { rank: 1, name: 'Orbiter_2026', score: 98_765_432, level: 75, mode: 'campaign', bosses: 5, continues: 0, assist: false, createdAt: 1_760_000_000_000, pilotRank: 'elite', pilotRole: 'player' } as const;

export async function mockAceAccount(context: BrowserContext, locale: string): Promise<readonly VisualStyleId[]> {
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
  await context.route('**/api/v1/me/messages', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ messages: [], unread: 0 }) });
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
      body: JSON.stringify({ board, entries: [RECORD] }),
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
