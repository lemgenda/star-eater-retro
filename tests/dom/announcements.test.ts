/**
 * What a run tells the player in words: the live region and the notice cards.
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSettings } from '../../js/modules/persistence/settings.ts';
import { Announcer } from '../../js/modules/ui/announcer.ts';
import { setLocale, t } from '../../js/modules/ui/i18n.ts';
import type { NoticeCard } from '../../js/modules/ui/notice.ts';
import { connectRunNotices, keyName } from '../../js/modules/ui/run-notices.ts';
import { newWorld } from '../helpers/world.ts';

beforeEach(() => {
  setLocale('en');
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function announcer() {
  const world = newWorld();
  const region = document.createElement('div');
  const a = new Announcer(region);
  // The world starts its first level on creation; that event is not under test.
  world.events.flush();
  const disconnect = a.connect(world.events);
  /** Everything announced since the last call, in order. */
  const heard = (): string[] => {
    world.events.flush();
    const lines: string[] = [];
    while (region.textContent !== '') {
      lines.push(region.textContent);
      region.textContent = '';
      vi.advanceTimersByTime(500);
    }
    return lines;
  };
  return { events: world.events, region, heard, disconnect, a };
}

describe('announcer', () => {
  it('speaks one message at a time, 500 ms apart', () => {
    const { a, region } = announcer();
    a.say('one');
    a.say('two');
    expect(region.textContent).toBe('one');
    vi.advanceTimersByTime(499);
    expect(region.textContent).toBe('one');
    vi.advanceTimersByTime(1);
    expect(region.textContent).toBe('two');
  });

  it('names each change of the run', () => {
    const { events, heard } = announcer();
    events.enqueue('level:started', { level: 4, isBoss: false, mission: null });
    events.enqueue('boss:intro', { boss: 'meteorCommander', mini: false, skill: null });
    events.enqueue('boss:phase', { boss: 'meteorCommander', phase: 2 });
    events.enqueue('player:lifeGained', { lives: 4 });
    events.enqueue('token:collected', { kind: 'save' });
    events.enqueue('token:collected', { kind: 'load' });
    events.enqueue('weapon:unlocked', { weapon: 'starBlaster' });
    events.enqueue('weapon:unlocked', { weapon: 'noseBeam' });
    events.enqueue('level:cleared', { level: 4, bonus: 0, noHit: false });
    events.enqueue('warp:countdown', { seconds: 3 });
    events.enqueue('checkpoint:reached', { level: 80, score: 0 });
    events.enqueue('game:victory', { score: 1 });
    events.enqueue('game:over', { score: 0, level: 1, canContinue: false });
    expect(heard()).toEqual([
      t('announce.level', { level: 4 }),
      t('announce.boss', { boss: t('boss.meteorCommander') }),
      t('announce.phase', { phase: 2 }),
      t('announce.lifeGained', { lives: 4 }),
      t('announce.saveToken'),
      t('announce.loadToken'),
      t('announce.unlocked', { power: t('reward.starBlaster') }),
      t('announce.unlocked', { power: t('reward.noseBeam') }),
      t('announce.cleared'),
      t('announce.warp', { seconds: 3 }),
      t('announce.checkpoint', { level: 80 }),
      t('announce.victory'),
      t('announce.gameOver'),
    ]);
  });

  it('tells a lost life from a destroyed hull, and leaves boss levels to the boss', () => {
    const { events, heard } = announcer();
    events.enqueue('level:started', { level: 5, isBoss: true, mission: null });
    events.enqueue('beam:changed', { status: 'ready', overheated: false });
    events.enqueue('player:hit', { livesLeft: 2, source: 'beam', hullDestroyed: false });
    events.enqueue('player:hit', { livesLeft: 0, source: 'beam', hullDestroyed: true });
    events.enqueue('beam:changed', { status: 'locked', overheated: true });
    expect(heard()).toEqual([t('announce.lifeLost', { lives: 2 }), t('announce.hullDestroyed'), t('announce.overheated')]);
  });

  it('announces a broken shield once, and again after it recovered', () => {
    const { events, heard, disconnect } = announcer();
    for (const shield of [10, 0, 0, 5, 0]) events.enqueue('player:damaged', { amount: 1, shield, hull: 41.2, source: 'beam' });
    const down = t('announce.shieldDown', { hull: 42 });
    expect(heard()).toEqual([down, down]);
    disconnect();
    events.enqueue('level:cleared', { level: 1, bonus: 0, noHit: false });
    expect(heard()).toEqual([]);
  });
});

describe('run notices', () => {
  function notices(mode: 'campaign' | 'endless', kept = true) {
    const world = newWorld({ mode });
    const cards: NoticeCard[] = [];
    const said: string[] = [];
    // The start of the first level is not what these tests are about.
    world.events.flush();
    connectRunNotices(world.events, world, {
      show: (card) => cards.push(card),
      say: (text) => said.push(text),
      keys: () => defaultSettings().bindings,
      kept: () => kept,
    });
    return { world, cards, said };
  }

  it('names the wingmen that come, and says when one is lost and when they leave', () => {
    const { world, cards, said } = notices('endless');
    world.events.enqueue('wingmen:arrived', { role: 'pirate', count: 1, seconds: 40 });
    world.events.enqueue('wingman:destroyed', { role: 'pirate', pos: { x: 0, y: 0 } });
    world.events.enqueue('wingmen:left', { role: 'pirate' });
    world.events.flush();
    expect(cards).toEqual([{ title: 'Pirate support', text: t('item.pirateSupport.text') }]);
    expect(said).toEqual([`Pirate support. ${t('item.pirateSupport.text')}`, 'A wingman was shot down.', 'Your wingmen fly off.']);
  });

  it('shows how to use a new weapon and says it', () => {
    const { world, cards, said } = notices('campaign');
    world.events.enqueue('weapon:unlocked', { weapon: 'starBlaster' });
    world.events.enqueue('weapon:unlocked', { weapon: 'noseBeam' });
    world.events.flush();
    expect(cards.map((c) => c.title)).toEqual([
      t('announce.unlocked', { power: t('reward.starBlaster') }),
      t('announce.unlocked', { power: t('reward.noseBeam') }),
    ]);
    expect(said).toEqual(cards.map((c) => c.text));
  });

  it('shows a component level with its value, and whether it is kept', () => {
    for (const kept of [true, false]) {
      const { world, cards } = notices('endless', kept);
      world.events.enqueue('component:raised', { id: 'maneuveringThrusters', level: 1, value: 0.12 });
      world.events.enqueue('component:raised', { id: 'structuralIntegrity', level: 2, value: 110.04 });
      world.events.flush();
      const end = t(kept ? 'notice.kept' : 'notice.notKept');
      expect(cards.map((c) => c.text)).toEqual([
        `${t('notice.component.maneuveringThrusters', { value: 12 })} ${end}`,
        `${t('notice.component.structuralIntegrity', { value: 110 })} ${end}`,
      ]);
    }
  });

  it('shows and says the mission of an Endless level and the pauses between waves', () => {
    const { world, cards, said } = notices('endless');
    world.events.enqueue('level:started', { level: 80, isBoss: false, mission: { id: 'waves', goal: 3, size: 6 } });
    world.events.enqueue('wave:cleared', { wave: 1, goal: 3, seconds: 15 });
    world.events.enqueue('wave:started', { wave: 2 });
    world.events.enqueue('level:started', { level: 90, isBoss: true, mission: { id: 'bosses', goal: 1 } });
    world.events.flush();
    expect(cards.map((c) => c.title)).toEqual([t('mission.waves'), t('mission.waveCleared', { wave: 1, goal: 3 })]);
    expect(said).toEqual([...cards.map((c) => `${c.title}. ${c.text}`), t('mission.wave', { wave: 2 })]);
  });

  it('says why a pickup was refused, and stays quiet for one that is no component', () => {
    const { world, cards, said } = notices('endless');
    const { x, y } = world.player.pos;
    world.events.enqueue('collectable:refused', { kind: 'greenStar', pos: { x, y } });
    world.events.enqueue('collectable:refused', { kind: 'structuralElement', pos: { x, y } });
    world.events.flush();
    expect(said).toEqual([t('notice.refused', { component: t('component.structuralIntegrity') })]);
    expect(cards).toEqual([]);
  });

  it('writes key codes as a player reads them', () => {
    expect(['KeyQ', 'Digit1', 'ArrowUp', 'Slash', 'Numpad5', 'Space'].map(keyName)).toEqual(['Q', '1', 'Up', '/', '5', 'Space']);
  });
});
