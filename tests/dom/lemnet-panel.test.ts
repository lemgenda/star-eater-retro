/**
 * The cards, the fleet and the messages of LemNet (owner, 2026-12-29).
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { killEnemy } from '../../js/modules/combat/damage.ts';
import type { StrategyId } from '../../js/modules/config/lemnet-schema.ts';
import { newLemnet, type LemnetState } from '../../js/modules/lemnet/lemnet-state.ts';
import type { Fleet } from '../../js/modules/lemnet/prices.ts';
import { RULE_ADMIRAL } from '../../js/modules/lemnet/rule-admiral.ts';
import { Cutscene } from '../../js/modules/ui/cutscene.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { Hud } from '../../js/modules/ui/hud.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { LemnetPanel } from '../../js/modules/ui/lemnet/lemnet-panel.ts';
import { learned } from '../../js/modules/ui/lemnet/lemnet-words.ts';
import { MissionPanel } from '../../js/modules/ui/mission-panel.ts';
import { startRun } from '../../js/modules/simulation/simulation.ts';
import type { World } from '../../js/modules/world/types.ts';
import { installCanvas, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { config, runUntil } from '../helpers/world.ts';

const FLEET: Fleet = { ships: ['rammer.teal', 'rammer.teal', 'rammer.teal'], bosses: [] };
const node = (id: string): HTMLElement => byId(id, HTMLElement);
const gone = (): (string | undefined)[] => [...document.querySelectorAll<HTMLElement>('#lemnet-fleet .lemnet-unit')].map((unit) => unit.dataset['gone']);

function setup(strategy: StrategyId = 'swarm', fleet: Fleet = FLEET, round = 1) {
  loadIndexHtml();
  installCanvas();
  const say = vi.fn<(message: string) => void>();
  const get = vi.fn((name: string) => Object.assign(document.createElement('canvas'), { title: name }));
  const sprites = { get, pixels: () => document.createElement('canvas'), style: 'retro' as const };
  const state = newLemnet({ ...RULE_ADMIRAL, buy: () => ({ strategy, fleet }) });
  const world = startRun(config(), { seed: 11, mode: 'endless', assist: false, startLevel: 75 + round, options: { disableInversion: false, invincible: true }, lemnet: state });
  return { panel: new LemnetPanel({ sprites, say }), say, sprites, state, world };
}

const fight = (world: World): boolean => world.flow.phase === 'active' || world.flow.phase === 'bossFight';
const known = (over: Partial<LemnetState['watch']>, lessons: LemnetState['lessons'] = {}): string => {
  const state = newLemnet(RULE_ADMIRAL);
  Object.assign(state.watch, over);
  state.lessons = lessons;
  return learned(state);
};

beforeEach(() => {
  setLocale('en');
});

describe('the card before a round', () => {
  it('names the strategy, the fleet and the budget, and speaks them once', () => {
    const { panel, say, world } = setup();
    panel.update(world);
    panel.update(world);
    const card = node('lemnet-card');
    expect(card.getAttribute('aria-hidden')).toBe('true');
    expect(card.hidden).toBe(false);
    expect(card.textContent).toContain('Swarm');
    expect(card.textContent).toContain('3x');
    expect(card.textContent).toContain('Fleet budget 3.4 of 60');
    expect(node('lemnet-fleet').hidden).toBe(true);
    expect(say.mock.calls).toEqual([['Round 1. Swarm. Many small ships from every side. Fleet: 3 Teal Rammer.']]);
  });

  it('gives time to read before the first ship arrives', () => {
    const { world } = setup();
    runUntil(world, (w) => w.enemies.length > 0, 10);
    expect(world.time).toBeGreaterThanOrEqual(world.config.lemnet.cards.before - world.config.rules.levelFlow.intro);
    expect(world.flow.phase).toBe('intro');
  });

  it('is there in place of the scene of a boss', () => {
    const { panel, world } = setup('flagship', { ships: ['rammer.teal'], bosses: [{ boss: 'meteorCommander', skill: 'orbitalStrike' }] }, 5);
    panel.update(world);
    expect(world.flow.phase).toBe('bossIntro');
    expect(node('lemnet-card').textContent).toContain('Flagship');
    new Cutscene({ root: node('cutscene'), kicker: node('cutscene-kicker'), title: node('cutscene-title'), sub: node('cutscene-sub') }).sync(world, false);
    expect(node('cutscene').dataset['scene']).toBe('none');
  });
});

describe('the fight', () => {
  it('shows what is left of the fleet, and what the Admiral does', () => {
    const { panel, say, world } = setup();
    runUntil(world, (w) => fight(w) && w.enemies.length === 3 && w.run.lemnet?.tactic !== null, 20);
    panel.update(world);
    expect(node('lemnet-card').hidden).toBe(true);
    expect(gone()).toEqual(['false', 'false', 'false']);
    expect(node('lemnet-fleet').textContent).toContain('3 / 3');
    expect(node('lemnet-message').hidden).toBe(false);
    expect(say).toHaveBeenLastCalledWith('The Admiral is surrounding you.');
    const [ship] = world.enemies;
    if (ship === undefined) throw new Error('no ship');
    killEnemy(world, ship, 'starBlaster');
    panel.update(world);
    expect(gone()).toEqual(['false', 'false', 'true']);
    expect(node('lemnet-fleet').textContent).toContain('2 / 3');
    world.time += 6;
    panel.update(world);
    expect(node('lemnet-message').hidden).toBe(true);
  });

  it('shows one picture for each kind of a large fleet', () => {
    const { panel, world } = setup('swarm', { ships: Array.from({ length: 12 }, () => 'rammer.teal' as const), bosses: [] }, 20);
    runUntil(world, fight, 10);
    panel.update(world);
    expect(gone()).toEqual(['false']);
    expect(node('lemnet-fleet').textContent).toContain('12x');
  });

  it('counts the ships that wait, and says when they come', () => {
    const { panel, say, world, state } = setup('ambush', { ships: ['rammer.teal', 'rammer.teal', 'rammer.teal', 'rammer.teal'], bosses: [] }, 3);
    runUntil(world, fight, 10);
    panel.update(world);
    expect(state.reserve).toHaveLength(2);
    expect(node('lemnet-fleet').textContent).toContain('4 / 4');
    runUntil(world, () => state.reserve.length === 0, 40);
    panel.update(world);
    expect(say).toHaveBeenLastCalledWith('The hidden ships join the fight.');
  });
});

describe('the card after a round', () => {
  it('tells the result and counts down to the next round', () => {
    const { panel, world } = setup();
    runUntil(world, (w) => { if (fight(w)) for (const ship of [...w.enemies]) killEnemy(w, ship, 'starBlaster'); return w.flow.phase === 'clear'; }, 30);
    panel.update(world);
    const words = node('lemnet-card').textContent;
    expect(words).toContain('Fleet destroyed');
    expect(words).toContain('3.4 to 4.5');
    expect(words).toContain('Round 2 starts in 5');
    expect(words).toContain('Nothing yet');
  });

  it('goes away with the run', () => {
    const { panel, world } = setup();
    panel.update(world);
    panel.update(null);
    expect(node('lemnet-card').hidden).toBe(true);
    expect(node('lemnet-card').childElementCount).toBe(0);
  });
});

describe('what the Admiral has learned', () => {
  it('is the plainest habit, or the tactic that takes most off the player', () => {
    expect(known({ side: -0.6, retreat: 0.8 })).toBe('You turn left when you flee');
    expect(known({ side: 0.6 })).toBe('You turn right when you flee');
    expect(known({ retreat: 0.8 })).toBe('You keep away from its ships');
    expect(known({ retreat: -0.8 })).toBe('You fly at its ships');
    expect(known({}, { free: 0.01, pincer: 0.04 })).toBe('Attacks from two sides hurt you most');
    expect(known({})).toBe('Nothing yet');
  });
});

describe('the counters', () => {
  it('count rounds and leave the mission and the next boss out', () => {
    const { world, sprites } = setup('swarm', FLEET, 4);
    new Hud().update(world);
    new MissionPanel(sprites).update(world);
    expect(node('hud-level').textContent).toBe('4');
    expect(node('hud-row').dataset['lemnet']).toBe('true');
    expect(document.querySelector('[data-hud="level"] > .hud-label')?.textContent).toBe('Round');
    expect(node('hud-next-boss-item').hidden).toBe(true);
    expect(node('mission').hidden).toBe(true);
  });
});
