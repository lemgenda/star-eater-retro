import { describe, expect, it, vi } from 'vitest';
import { filmsAhead, SceneDirector } from '../../js/modules/scenes/scene-director.ts';
import { filmName } from '../../js/modules/scenes/film-shelf.ts';
import { SCENE_IDS, type SceneId } from '../../js/modules/scenes/scene-ids.ts';
import { t } from '../../js/modules/ui/i18n.ts';
import { damageBossBy } from '../../js/modules/combat/damage.ts';
import { botInput } from '../../tooling/bot-pilot.ts';
import { newWorld, run } from '../helpers/world.ts';

function setup(enabled = true, filmed = true) {
  const played: SceneId[] = [];
  const ends: ((shown: boolean) => void)[] = [];
  /** What each scene is told about the next one. */
  const following: (() => boolean)[] = [];
  const player = {
    play: vi.fn((id: SceneId, _text: unknown, follows: () => boolean) => {
      played.push(id);
      following.push(follows);
      return new Promise<boolean>((resolve) => ends.push(resolve));
    }),
    press: vi.fn(),
    skip: vi.fn(() => ends.at(-1)?.(true)),
  };
  const films = { prepare: vi.fn() };
  const director = new SceneDirector({ player, films, enabled: () => enabled, filmed: () => filmed });
  return { director, player, films, played, following, end: (shown = true) => ends.at(-1)?.(shown) };
}
const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

describe('scene director', () => {
  it('has one film name for each of the 18 scenes', () => {
    expect(SCENE_IDS).toHaveLength(18);
    expect(new Set(SCENE_IDS.map(filmName)).size).toBe(18);
    expect(filmName('skullReaper-defeat-intro')).toBe('skull-reaper-defeat-intro');
  });

  it('plays scenes that fall together one after the other and is busy until the last ends', async () => {
    const { director, played, following, end } = setup();
    const both = [director.show('main-intro'), director.show('game-over')];
    expect(director.busy).toBe(true);
    await settled();
    expect(played).toEqual(['main-intro']);
    expect(following[0]?.()).toBe(true);
    end();
    await settled();
    expect(played).toEqual(['main-intro', 'game-over']);
    expect(following[1]?.()).toBe(false);
    expect(director.busy).toBe(true);
    end(false);
    expect(await Promise.all(both)).toEqual([true, false]);
    expect(director.busy).toBe(false);
  });

  it('settles at once and never holds the game when scenes are off', async () => {
    const { director, player, films } = setup(false);
    expect(await director.show('victory')).toBe(false);
    director.prepareIntro();
    expect(director.busy).toBe(false);
    expect(player.play).not.toHaveBeenCalled();
    expect(films.prepare).not.toHaveBeenCalled();
  });

  it('ends the scene and the waiting ones when the window loses the focus, and plays the next again', async () => {
    const { director, played } = setup();
    const all = [director.show('main-intro'), director.show('victory')];
    await settled();
    director.skipAll();
    await Promise.all(all);
    expect(played).toEqual(['main-intro']);
    expect(director.busy).toBe(false);
    detachShow(director.show('game-over'));
    await settled();
    expect(played).toEqual(['main-intro', 'game-over']);
  });

  it('follows a boss: arrival, last stand under 5 % health, fall', async () => {
    const { director, played, end } = setup();
    const world = newWorld({ invincible: true, startLevel: 15, seed: 3 });
    const critical: number[] = [];
    const stop = director.attach(world);
    world.events.on('boss:critical', () => critical.push((world.bosses[0]?.hp ?? 0) / (world.bosses[0]?.maxHp ?? 1)));
    run(world, 4, botInput);
    await settled();
    expect(played).toEqual(['meteorCommander-intro']);
    end();
    await settled();
    // The full scene stands in for the short one.
    world.flow.phase = 'bossIntro';
    expect(director.covers(world)).toBe(true);
    world.flow.phase = 'bossFight';
    const boss = world.bosses[0];
    if (boss === undefined) throw new Error('no boss');
    boss.hp = boss.maxHp * 0.051;
    run(world, 0.05);
    expect(critical).toEqual([]);
    boss.hp = boss.maxHp * 0.05;
    run(world, 0.2);
    expect(critical).toEqual([0.05]);
    await settled();
    expect(played.at(-1)).toBe('meteorCommander-defeat-intro');
    end();
    boss.transition = 0;
    damageBossBy(world, boss, boss.maxHp);
    run(world, 0.1);
    await settled();
    expect(played.at(-1)).toBe('meteorCommander-defeat');
    end(false);
    await settled();
    // The film could not be shown: the short scene stays.
    world.flow.phase = 'bossDefeat';
    expect(director.covers(world)).toBe(false);
    stop();
    world.events.emit('boss:critical', { boss: 'meteorCommander' });
    expect(director.busy).toBe(false);
  });

  it('plays the last stand and the fall after a blow that skipped the last stand', async () => {
    const { director, played, end } = setup();
    const world = newWorld({ invincible: true, startLevel: 15, seed: 3 });
    const stop = director.attach(world);
    run(world, 4, botInput);
    await settled();
    end();
    await settled();
    const boss = world.bosses[0];
    if (boss === undefined) throw new Error('no boss');
    boss.transition = 0;
    boss.hp = boss.maxHp * 0.06;
    damageBossBy(world, boss, boss.maxHp);
    run(world, 0.1);
    await settled();
    expect(played).toEqual(['meteorCommander-intro', 'meteorCommander-defeat-intro']);
    end();
    await settled();
    expect(played.slice(2)).toEqual(['meteorCommander-defeat']);
    end();
    await settled();
    expect(director.busy).toBe(false);
    // The next fight against it announces its last stand anew.
    world.events.emit('boss:critical', { boss: 'meteorCommander' });
    world.events.emit('boss:intro', { boss: 'meteorCommander', mini: false, skill: null });
    world.events.emit('boss:defeated', { boss: 'meteorCommander', skill: null, reward: null, score: 0, pos: { x: 0, y: 0 }, size: 1, last: true });
    for (let scene = 0; scene < 4; scene++) {
      await settled();
      end();
    }
    await settled();
    expect(played.slice(-2)).toEqual(['meteorCommander-defeat-intro', 'meteorCommander-defeat']);
    stop();
  });

  it('plays an arrival for each of several bosses, one after the other, under its own name', async () => {
    const { director, player, played, end } = setup();
    const world = newWorld({ startLevel: 3 });
    const stop = director.attach(world);
    for (const boss of ['skullReaper', 'theMachine', 'cosmicHorror'] as const) world.events.emit('boss:intro', { boss, mini: true, skill: null });
    await settled();
    expect(played).toEqual(['skullReaper-intro']);
    for (let scene = 0; scene < 3; scene++) {
      expect(director.busy).toBe(true);
      end();
      await settled();
    }
    expect(played).toEqual(['skullReaper-intro', 'theMachine-intro', 'cosmicHorror-intro']);
    expect(player.play.mock.calls.map((call) => (call as unknown[])[1])).toMatchObject([{ title: t('boss.skullReaper') }, { title: t('boss.theMachine') }, { title: t('boss.cosmicHorror') }]);
    expect(director.busy).toBe(false);
    stop();
  });

  it('fetches only the films that a level or the next one can need', () => {
    expect(filmsAhead(newWorld({ startLevel: 3 }))).toEqual(['game-over']);
    expect(filmsAhead(newWorld({ startLevel: 14 }))).toEqual(['game-over', 'meteorCommander-intro']);
    expect(filmsAhead(newWorld({ startLevel: 15 }))).toEqual(['game-over', 'meteorCommander-intro', 'meteorCommander-defeat-intro', 'meteorCommander-defeat']);
    expect(filmsAhead(newWorld({ startLevel: 75 })).at(-1)).toBe('victory');
  });

  it('fetches the film of a new game on the start screen, not during a run', () => {
    const { director, films } = setup();
    director.prepareIntro();
    expect(films.prepare).toHaveBeenLastCalledWith(['main-intro']);
    const stop = director.attach(newWorld());
    director.prepareIntro();
    expect(films.prepare).toHaveBeenCalledTimes(1);
    stop();
    director.prepareIntro();
    expect(films.prepare).toHaveBeenCalledTimes(2);
  });
});

/** The scene goes on after the test has looked at it. */
function detachShow(task: Promise<boolean>): void {
  task.catch((error: unknown) => {
    throw error;
  });
}
