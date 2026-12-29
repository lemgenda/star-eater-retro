import { describe, expect, it } from 'vitest';
import { INVINCIBLE_START_LEVEL, readDevOptions } from '../../js/modules/app/dev-options.ts';
import { GameSession } from '../../js/modules/app/game-session.ts';
import { recordUse } from '../../js/modules/mastery/mastery-tracker.ts';
import { loadProfile } from '../../js/modules/profile/hangar-profile.ts';
import { isShielded, resolvePlayerHit } from '../../js/modules/combat/damage.ts';
import { OfflineLeaderboard } from '../../js/modules/leaderboard/http-leaderboard.ts';
import { LeaderboardService } from '../../js/modules/leaderboard/leaderboard-service.ts';
import { loadHighScores } from '../../js/modules/persistence/high-scores.ts';
import { loadMeta } from '../../js/modules/persistence/meta-progress.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { botInput } from '../../tooling/bot-pilot.ts';
import { config, newWorld, run } from '../helpers/world.ts';

describe('dev options', () => {
  it('honours ?invincible only on the dev server', () => {
    expect(readDevOptions('?invincible', true).invincible).toBe(true);
    expect(readDevOptions('?level=3&invincible=1', true).invincible).toBe(true);
    expect(readDevOptions('', true).invincible).toBe(false);
    expect(readDevOptions('?invincible', false).invincible).toBe(false);
  });

  it('honours ?level=N from 1 to 75 only on the dev server', () => {
    expect(readDevOptions('?level=15', true).startLevel).toBe(15);
    expect(readDevOptions('?level=75&invincible', true)).toEqual({ invincible: true, startLevel: 75, cutScenes: true });
    expect(readDevOptions('?invincible', true).startLevel).toBe(INVINCIBLE_START_LEVEL);
    expect(INVINCIBLE_START_LEVEL).toBe(14);
    for (const bad of ['?level=0', '?level=76', '?level=2.5', '?level=x', '']) {
      expect(readDevOptions(bad, true).startLevel).toBeNull();
    }
    expect(readDevOptions('?level=15', false).startLevel).toBeNull();
  });
});

describe('cut scenes option', () => {
  it('leaves the scenes out with ?cutscenes=off on the dev server only', () => {
    expect(readDevOptions('?cutscenes=off', true).cutScenes).toBe(false);
    expect(readDevOptions('', true).cutScenes).toBe(true);
    expect(readDevOptions('?cutscenes=off', false).cutScenes).toBe(true);
  });
});

describe('invincible player', () => {
  it('absorbs every kind of hit like a permanent shield', () => {
    const world = newWorld({ invincible: true });
    world.player.invulnerable = 0;
    expect(isShielded(world)).toBe(true);
    for (const source of ['contact', 'projectile', 'beam', 'hazard', 'boss'] as const) {
      expect(resolvePlayerHit(world, source, null)).toBe('absorbed');
    }
    expect(world.player.lives).toBe(3);
    expect(isShielded(newWorld())).toBe(false);
  });

  it('survives boss fights from every act without losing a life', () => {
    for (const level of [15, 30, 45, 60, 75]) {
      const world = newWorld({ invincible: true, startLevel: level, seed: level });
      let lowest = world.player.lives;
      world.events.on('player:hit', (e) => (lowest = Math.min(lowest, e.livesLeft)));
      run(world, 60, botInput);
      expect(lowest, `level ${String(level)}`).toBe(3);
      expect(world.flow.phase).not.toBe('gameOver');
    }
  }, 20_000); // Five full boss fights: about 4 s on an idle machine.

  it('keeps test runs off the leaderboard, local scores and unlock progress', async () => {
    const storage = new VersionedStorage(new MemoryStore());
    const session = new GameSession(config(), new LeaderboardService(new OfflineLeaderboard(), storage), storage, {
      attach: () => () => undefined,
      gameOver: () => undefined,
      victory: () => undefined,
      perkOffer: () => undefined,
    });
    await session.start({ mode: 'campaign', assist: false, name: 'Tester', options: { disableInversion: false, invincible: true } });
    const world = session.world;
    if (world === null) throw new Error('expected a world');
    world.run.score = 99999;
    const outcome = await session.finish(true);
    expect(outcome).toEqual({ status: 'practice', localRank: null });
    expect(loadHighScores(storage)).toEqual([]);
    expect(loadMeta(storage).endlessUnlocked).toBe(false);
    recordUse(world, 'blasterShots', 500);
    session.quitToTitle();
    expect(loadProfile(storage).counters.blasterShots).toBe(0);
  });

  it('keeps badges and mastery uses of a ranked run that is left (D-15)', async () => {
    const storage = new VersionedStorage(new MemoryStore());
    const session = new GameSession(config(), new LeaderboardService(new OfflineLeaderboard(), storage), storage, {
      attach: () => () => undefined,
      gameOver: () => undefined,
      victory: () => undefined,
      perkOffer: () => undefined,
    });
    await session.start({ mode: 'campaign', assist: false, name: 'Tester', options: { disableInversion: false } });
    const world = session.world;
    if (world === null) throw new Error('expected a world');
    recordUse(world, 'blasterShots', 100_000);
    const badges = [...world.run.mastery.badges];
    expect(badges.length).toBeGreaterThan(0);
    session.quitToTitle();
    expect(loadProfile(storage).counters.blasterShots).toBe(100_000);
    expect(loadProfile(storage).badges).toEqual(badges);
    await session.start({ mode: 'campaign', assist: false, name: 'Tester', options: { disableInversion: false } });
    expect(session.world?.run.mastery.counters.blasterShots).toBe(100_000);
    expect([...(session.world?.run.mastery.badges ?? [])]).toEqual(badges);
  });

  it('treats a dev start level as a practice run too', async () => {
    const storage = new VersionedStorage(new MemoryStore());
    const session = new GameSession(config(), new LeaderboardService(new OfflineLeaderboard(), storage), storage, {
      attach: () => () => undefined,
      gameOver: () => undefined,
      victory: () => undefined,
      perkOffer: () => undefined,
    });
    await session.start({ mode: 'campaign', assist: false, name: 'Tester', options: { disableInversion: false }, startLevel: 75 });
    expect(session.world?.run.level).toBe(75);
    const outcome = await session.finish(true);
    expect(outcome).toEqual({ status: 'practice', localRank: null });
    expect(loadHighScores(storage)).toEqual([]);
    expect(loadMeta(storage).endlessUnlocked).toBe(false);
  });
});
