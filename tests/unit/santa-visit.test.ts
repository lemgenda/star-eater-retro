import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SantaAnswer, SantaReport, SantaStart, SantaStatus } from '../../shared/santa-contract.ts';
import { AccountsError } from '../../js/modules/accounts/api-transport.ts';
import { GameSession } from '../../js/modules/app/game-session.ts';
import { SantaAdventure } from '../../js/modules/app/santa-adventure.ts';
import { loadEndlessRun } from '../../js/modules/endless/endless-run.ts';
import { LeaderboardService } from '../../js/modules/leaderboard/leaderboard-service.ts';
import { OfflineLeaderboard } from '../../js/modules/leaderboard/http-leaderboard.ts';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { takeDamage } from '../../js/modules/endless/endless-damage.ts';
import { loadHighScores } from '../../js/modules/persistence/high-scores.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { NO_INPUT, type World } from '../../js/modules/world/types.ts';
import { SNAPSHOT_FORMAT } from '../../js/modules/saves/run-snapshot.ts';
import { STEP } from '../../js/modules/core/game-loop.ts';
import { config, runUntil } from '../helpers/world.ts';

const RUN = '11111111-1111-4111-8111-111111111111';
const season = { skill: 5, presentRarity: 2, nickTokenRarity: 7 };

/** The server of the event, as far as a visit sees it. */
class FakeSanta {
  reports: SantaReport[] = [];
  tokens: string[] = [];
  answers: (SantaAnswer | AccountsError)[] = [];
  save: SantaStart['save'] = null;
  lives = 3;
  presents = 0;

  status = (): Promise<SantaStatus> => Promise.reject(new AccountsError('offline'));

  start = (): Promise<SantaStart> =>
    Promise.resolve({
      ticket: { runId: RUN, seed: 9, mode: 'endless', issuedAt: 0, expiresAt: 9e12 },
      season, lives: this.lives, presents: this.presents, save: this.save,
    });

  report = (report: SantaReport): Promise<SantaAnswer> => {
    this.reports.push(report);
    const answer = this.answers.shift() ?? { season, newLives: null };
    return answer instanceof AccountsError ? Promise.reject(answer) : Promise.resolve(answer);
  };

  gainNickToken = (runId: string): Promise<void> => {
    this.tokens.push(runId);
    return Promise.resolve();
  };
}

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function setup() {
  const server = new FakeSanta();
  const storage = new VersionedStorage(new MemoryStore());
  const ended = vi.fn();
  const over = vi.fn();
  const santa: SantaAdventure = new SantaAdventure({ api: server, session: () => session, ended });
  const session: GameSession = new GameSession(config(), new LeaderboardService(new OfflineLeaderboard(), storage), storage, {
    attach: (world) => santa.attach(world),
    gameOver: over,
    victory: () => undefined,
    perkOffer: () => undefined,
    bonusPerk: () => false,
    santaLevel: (snapshot) => {
      santa.level(snapshot);
    },
  });
  const play = async (): Promise<World> => {
    session.startSanta({ name: 'Ana', options: { disableInversion: false }, ...(await santa.begin()) });
    const world = session.world;
    if (world === null) throw new Error('no run');
    runUntil(world, (w) => w.flow.phase === 'active', 10);
    await tick();
    return world;
  };
  const pick = (world: World, kind: 'present' | 'nickToken'): void => {
    collect(world, spawnCollectable(world, kind, world.player.pos));
    world.events.flush();
  };
  const die = (world: World): void => {
    takeDamage(world, 'projectile', 99_999);
    session.step(NO_INPUT, STEP);
  };
  return { server, storage, session, santa, ended, over, play, pick, die };
}

let s: ReturnType<typeof setup>;
beforeEach(() => {
  s = setup();
});

describe('a visit to Santa Adventure', () => {
  it('sends the start of every level, and a Present at once', async () => {
    const world = await s.play();
    expect(s.server.reports).toHaveLength(1);
    expect(s.server.reports[0]).toMatchObject({ runId: RUN, presents: 0, lives: 3, level: world.run.level });
    expect(s.server.reports[0]?.save).not.toBeNull();
    s.pick(world, 'present');
    await tick();
    expect(s.server.reports.at(-1)).toMatchObject({ presents: 1, lives: 3, save: null });
  });

  it('starts over with the lives and Presents kept when the stored run is damaged', async () => {
    for (const data of ['{"mode":"endless"', '{"mode":"endless"}']) {
      const s = setup();
      Object.assign(s.server, { save: { format: SNAPSHOT_FORMAT, data }, lives: 2, presents: 12 });
      const world = await s.play();
      expect(world.run).toMatchObject({ level: 76, score: 12 });
      expect(world.player.lives).toBe(2);
    }
  });

  it('goes on where the run was left, with the lives and Presents of the server', async () => {
    const world = await s.play();
    world.run.level = 7;
    await tick();
    const save = s.server.reports[0]?.save;
    if (save == null) throw new Error('no save');
    s.session.quitToTitle();
    Object.assign(s.server, { save: { format: save.format, data: save.data }, lives: 1, presents: 12 });
    const again = await s.play();
    expect(again.player.lives).toBe(1);
    expect(again.run.score).toBe(12);
    expect(again.run.santa).toEqual(season);
  });

  it('keeps nothing in the other modes: no Survival run, no high score, no save point', async () => {
    const world = await s.play();
    expect(loadEndlessRun(s.storage)).toBeNull();
    expect(s.session.savePoint).toBeNull();
    world.player.lives = 1;
    s.die(world);
    expect(s.over).toHaveBeenCalledWith(world, false);
    s.session.quitToTitle();
    expect(loadHighScores(s.storage)).toEqual([]);
  });

  it('sends the last state again when the connection comes back', async () => {
    const world = await s.play();
    s.server.answers = [new AccountsError('offline')];
    s.pick(world, 'present');
    await tick();
    const sent = s.server.reports.length;
    expect(await s.santa.settle()).toBe(true);
    expect(s.server.reports).toHaveLength(sent + 1);
    expect(s.server.reports.at(-1)?.presents).toBe(1);
    expect(s.ended).not.toHaveBeenCalled();
  });

  it('says so when the end of the run could not be sent', async () => {
    const world = await s.play();
    s.server.answers = [new AccountsError('offline'), new AccountsError('offline')];
    s.pick(world, 'present');
    await tick();
    expect(await s.santa.settle()).toBe(false);
  });

  it('sends a lost life at once', async () => {
    const world = await s.play();
    s.die(world);
    await tick();
    expect(s.server.reports.at(-1)).toMatchObject({ lives: 2, level: world.run.level });
    expect(s.over).not.toHaveBeenCalled();
  });

  it('ends when the run was opened elsewhere', async () => {
    const world = await s.play();
    s.server.answers = [new AccountsError('conflict')];
    s.pick(world, 'present');
    await tick();
    expect(s.ended).toHaveBeenCalledWith('conflict');
  });

  it('reports the nickname token once', async () => {
    const world = await s.play();
    s.pick(world, 'nickToken');
    await tick();
    expect(s.server.tokens).toEqual([RUN]);
  });
});

describe('midnight during a visit', () => {
  it('sets the lives back to three, and keeps what was lost meanwhile', async () => {
    const world = await s.play();
    world.player.lives = 2;
    s.server.answers = [{ season, newLives: 3 }];
    s.pick(world, 'present');
    world.player.lives = 1;
    await tick();
    expect(world.player.lives).toBe(2);
    expect(s.server.reports.at(-1)?.lives).toBe(2);
  });

  it('keeps the new lives for the next visit when the run had just ended', async () => {
    const world = await s.play();
    world.player.lives = 1;
    s.server.answers = [{ season, newLives: 3 }];
    s.die(world);
    expect(world.player.lives).toBe(0);
    expect(await s.santa.settle()).toBe(true);
    expect(s.server.reports.at(-1)?.lives).toBe(3);
  });

  it('takes the skill of the new day at the next level', async () => {
    const world = await s.play();
    s.server.answers = [{ season: { ...season, skill: 6 }, newLives: null }];
    s.pick(world, 'present');
    await tick();
    expect(world.run.santa?.skill).toBe(5);
    world.events.emit('level:started', { level: 2, isBoss: false, mission: null });
    expect(world.run.santa?.skill).toBe(6);
  });
});
