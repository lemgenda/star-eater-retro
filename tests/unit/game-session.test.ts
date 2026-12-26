/** The run lifecycle: what a ranked run stores, and what each state refuses. */
import { describe, expect, it } from 'vitest';
import * as z from 'zod';
import type { LeaderboardPort } from '../../js/modules/leaderboard/leaderboard-port.ts';
import type { RunSubmission, RunTicket } from '../../shared/leaderboard-contract.ts';
import { GameSession, type StartOptions } from '../../js/modules/app/game-session.ts';
import { LeaderboardService } from '../../js/modules/leaderboard/leaderboard-service.ts';
import { loadMeta, updateMeta } from '../../js/modules/persistence/meta-progress.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { NO_INPUT, type World } from '../../js/modules/world/types.ts';
import { config } from '../helpers/world.ts';

const NOW = Date.UTC(2026, 11, 23);
const TICKET: RunTicket = { runId: '00000000-0000-4000-8000-000000000001', seed: 7, mode: 'campaign', issuedAt: NOW, expiresAt: NOW + 1 };
const START: StartOptions = { mode: 'campaign', assist: false, name: 'Ace', options: { disableInversion: false } };

function session(bonusPerk?: () => boolean) {
  const storage = new VersionedStorage(new MemoryStore());
  const log: string[] = [];
  const submitted: RunSubmission[] = [];
  const port: LeaderboardPort = {
    online: true,
    createRun: () => Promise.resolve(TICKET),
    submit: (run) => {
      submitted.push(run);
      return Promise.resolve({ accepted: true, name: run.name, board: 'campaign', rank: 1, weeklyRank: 1 });
    },
    board: () => Promise.reject(new RangeError('not used')),
  };
  const s = new GameSession(config(), new LeaderboardService(port, storage, () => NOW), storage, {
    attach: () => () => log.push('detach'),
    gameOver: () => log.push('over'),
    victory: () => log.push('victory'),
    perkOffer: () => log.push('perk'),
    ...(bonusPerk === undefined ? {} : { bonusPerk }),
    tokenCollected: (kind, _world, ticket) => log.push(`token:${kind}:${String(ticket.seed)}`),
  });
  const pending = (): number => storage.read(STORAGE_KEYS.pendingRuns, z.array(z.unknown()))?.length ?? 0;
  return { s, storage, log, submitted, pending };
}

function worldOf(s: GameSession): World {
  if (s.world === null) throw new Error('no world');
  return s.world;
}

function gameOver(s: GameSession): void {
  const world = worldOf(s);
  world.events.enqueue('game:over', { score: 0, level: 1, canContinue: false });
  world.events.flush();
}

describe('ranked runs', () => {
  it('stores the score at game over, before it is sent, and clears it once accepted', async () => {
    const { s, log, submitted, pending } = session();
    await s.start(START);
    expect(s.practice).toBe(false);
    worldOf(s).run.bestScore = 1234;
    gameOver(s);
    expect(s.state).toBe('over');
    expect(log).toEqual(['over']);
    expect(pending()).toBe(1);
    expect(await s.finish(false)).toMatchObject({ status: 'ranked' });
    expect(submitted).toMatchObject([{ runId: TICKET.runId, name: 'Ace', score: 1234, victory: false }]);
    expect(pending()).toBe(0);
  });

  it('opens Survival with the bonus perk only after a finished campaign', async () => {
    for (const finished of [false, true]) {
      const { s, storage, log } = session();
      if (finished) updateMeta(storage, { level: 75, bosses: 5, endless: true });
      await s.start({ ...START, mode: 'endless' });
      for (let i = 0; i < 10; i++) s.step(NO_INPUT, 1 / 60);
      expect(s.state).toBe(finished ? 'choosing' : 'playing');
      expect(log).toEqual(finished ? ['perk'] : []);
    }
  });

  it('asks its host about the bonus perk before the progress on this device', async () => {
    for (const given of [true, false]) {
      const { s, storage, log } = session(() => given);
      if (!given) updateMeta(storage, { level: 75, bosses: 5, endless: true });
      await s.start({ ...START, mode: 'endless' });
      for (let i = 0; i < 10; i++) s.step(NO_INPUT, 1 / 60);
      expect(log).toEqual(given ? ['perk'] : []);
      expect(loadMeta(storage).endlessUnlocked).toBe(!given);
    }
  });

  it('leaves the campaign progress alone after Survival without the campaign', async () => {
    const { s, storage } = session();
    await s.start({ ...START, mode: 'endless' });
    expect(worldOf(s).run.unlocks.has('endless')).toBe(true);
    gameOver(s);
    await s.finish(false);
    expect(loadMeta(storage)).toEqual({ endlessUnlocked: false, bestLevel: 0, bossesDefeated: 0 });
  });

  it('reports a token with the ticket of its run', async () => {
    const { s, log } = session();
    await s.start({ ...START, tokens: { save: 0, load: 0 } });
    worldOf(s).events.enqueue('token:collected', { kind: 'save' });
    worldOf(s).events.flush();
    expect(log).toEqual(['token:save:7']);
  });

  it('never stores, reports or ranks a practice run', async () => {
    const { s, storage, log, submitted, pending } = session();
    await s.start({ ...START, startLevel: 5, tokens: { save: 0, load: 0 } });
    expect(s.practice).toBe(true);
    worldOf(s).events.enqueue('token:collected', { kind: 'save' });
    gameOver(s);
    expect(log).toEqual(['over']);
    expect(s.savePoint).toBeNull();
    expect(await s.finish(false)).toEqual({ status: 'practice', localRank: null });
    expect([pending(), submitted.length, loadMeta(storage).bestLevel]).toEqual([0, 0, loadMeta(session().storage).bestLevel]);
  });
});

describe('session states', () => {
  it('refuses every run action from the title', () => {
    const { s } = session();
    s.pause();
    s.resume();
    s.step(NO_INPUT, 1 / 60);
    s.continueRun();
    s.continueIntoEndless();
    s.choosePerk('magnet');
    s.quitToTitle();
    expect(s.jumpToLevel(3)).toBe(false);
    expect(s.state).toBe('title');
    expect(() => s.finishedRun(false)).toThrow('No run in progress');
  });

  it('keeps play running when an action does not fit it', async () => {
    const { s } = session();
    await s.start(START);
    s.resume();
    s.continueRun();
    s.continueIntoEndless();
    expect(s.jumpToLevel(3)).toBe(false);
    expect(s.state).toBe('playing');
  });

  it('ignores an ending or a perk offer that arrives while paused', async () => {
    const { s, log, pending } = session();
    await s.start(START);
    s.pause();
    const { events } = worldOf(s);
    events.enqueue('perk:offered', { choices: ['magnet'], reason: 'miniBoss' });
    events.enqueue('game:victory', { score: 1 });
    gameOver(s);
    expect(s.state).toBe('paused');
    expect(log).toEqual([]);
    expect(pending()).toBe(0);
  });

  it('waits for an offered perk, and never continues a campaign run that is over', async () => {
    const { s, log } = session();
    await s.start(START);
    const world = worldOf(s);
    world.run.perkOffer = ['magnet'];
    world.events.enqueue('perk:offered', { choices: ['magnet'], reason: 'miniBoss' });
    world.events.flush();
    expect(s.state).toBe('choosing');
    s.choosePerk('plating');
    expect(s.state).toBe('choosing');
    s.choosePerk('magnet');
    expect(s.state).toBe('playing');
    gameOver(s);
    s.continueRun();
    expect(s.state).toBe('over');
    s.quitToTitle();
    expect(s.world).toBeNull();
    expect(log).toEqual(['perk', 'over', 'detach']);
  });

  it('goes on from a victory into Endless Mode and unlocks it', async () => {
    const { s, storage, log } = session();
    await s.start(START);
    const world = worldOf(s);
    world.events.enqueue('game:victory', { score: 1 });
    world.events.flush();
    expect(s.state).toBe('victory');
    s.continueIntoEndless();
    expect(s.state).toBe('playing');
    expect(world.run.mode).toBe('endless');
    expect(loadMeta(storage).endlessUnlocked).toBe(true);
    expect(log).toEqual(['victory']);
  });
});
