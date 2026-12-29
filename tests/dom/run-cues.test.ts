/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../js/modules/core/event-bus.ts';
import { DEFAULT_BINDINGS } from '../../js/modules/persistence/settings.ts';
import { nextEndlessBossLevel } from '../../js/modules/progression/level-planner.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { Hud } from '../../js/modules/ui/hud.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { Notice } from '../../js/modules/ui/notice.ts';
import { PerkModal } from '../../js/modules/ui/perk-modal.ts';
import { assistHint, RunEndDialogs, type RunEndSession } from '../../js/modules/ui/run-end-dialogs.ts';
import { blasterCard, connectRunNotices, keyName, rewardCard, upgradeCard } from '../../js/modules/ui/run-notices.ts';
import type { GameEvents } from '../../js/modules/world/events.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { config, newWorld } from '../helpers/world.ts';

const cfg = config();
const text = (id: string): string => byId(id, HTMLElement).textContent;

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('HUD cues', () => {
  it('shows nothing of the last run until the new one has values', () => {
    const hud = new Hud();
    const row = byId('hud-row', HTMLElement);
    expect(row.dataset['idle']).toBe('true');
    hud.update(newWorld());
    expect(row.dataset['idle']).toBeUndefined();
    hud.reset();
    expect(row.dataset['idle']).toBe('true');
  });

  it('shows the combo progress to the next Purple Star from its first level', () => {
    const hud = new Hud();
    const early = newWorld();
    early.run.combo = 7;
    hud.update(early);
    expect(byId('hud-combo-goal', HTMLElement).hidden).toBe(true);
    const world = newWorld({ startLevel: cfg.rules.collectables.purple.fromLevel });
    world.run.combo = 13;
    hud.update(world);
    expect(byId('hud-combo-goal', HTMLElement).hidden).toBe(false);
    expect(text('hud-combo-goal')).toBe(`Purple 3 / ${String(cfg.rules.collectables.purple.combo)}`);
    world.run.purpleThisLevel = cfg.rules.collectables.purple.maxPerLevel;
    hud.update(world);
    expect(byId('hud-combo-goal', HTMLElement).hidden).toBe(true);
  });

  it('warns at the last campaign life', () => {
    const hud = new Hud();
    const world = newWorld();
    hud.update(world);
    expect(byId('hud-lives-item', HTMLElement).dataset['warn']).toBe('false');
    world.player.lives = 1;
    hud.update(world);
    expect(byId('hud-lives-item', HTMLElement).dataset['warn']).toBe('true');
  });

  it('names the next big boss level in Endless Mode only', () => {
    const hud = new Hud();
    hud.update(newWorld());
    expect(byId('hud-next-boss-item', HTMLElement).hidden).toBe(true);
    const world = newWorld({ mode: 'endless' });
    hud.update(world);
    const first = cfg.progression.endless.bossFirst;
    expect(byId('hud-next-boss-item', HTMLElement).hidden).toBe(false);
    expect(text('hud-next-boss')).toBe(`level ${String(first)} (${String(first - world.run.level)} to go)`);
    world.run.level = first;
    hud.update(world);
    expect(text('hud-next-boss')).toBe('this level');
  });

  it('finds the next big boss level on the cadence', () => {
    const { bossFirst: first, bossEvery: every } = cfg.progression.endless;
    expect(nextEndlessBossLevel(cfg, 76)).toBe(first);
    expect(nextEndlessBossLevel(cfg, first)).toBe(first);
    expect(nextEndlessBossLevel(cfg, first + 1)).toBe(first + every);
    expect(nextEndlessBossLevel(cfg, first + every)).toBe(first + every);
  });
});

describe('perk picks', () => {
  it('shows how often each perk was picked, of how often it can be', () => {
    const magnet = cfg.endless.perks.list.find((p) => p.id === 'magnet');
    if (magnet === undefined) throw new Error('Config has no magnet perk');
    const modal = new PerkModal(cfg, new ModalController());
    const picked = modal.choose(['magnet', 'salvager'], { magnet: 2 }, 'boss');
    const buttons = byId('perk-choices', HTMLElement).querySelectorAll('button');
    expect(buttons[0]?.querySelector('small')?.textContent).toBe(`Picked 2 of ${String(magnet.maxPicks)}`);
    expect(buttons[1]?.querySelector('small')?.textContent).toMatch(/^Picked 0 of/u);
    buttons[0]?.click();
    return expect(picked).resolves.toBe('magnet');
  });
});

describe('game over note', () => {
  function dialogs() {
    const session = { finish: vi.fn(() => Promise.resolve({ status: 'offline', localRank: null } as const)), continueRun: vi.fn(), continueIntoEndless: vi.fn(), quitToTitle: vi.fn() } satisfies RunEndSession;
    const modals = new ModalController();
    return { modals, view: new RunEndDialogs({ modals, session, scoreSubmitted: vi.fn(), backToTitle: () => Promise.resolve(), again: () => Promise.resolve(), tiles: () => [], summary: () => [], gate: { closed: false, prompt: vi.fn() }, santaSettled: () => Promise.resolve(true) }) };
  }

  it('says where a continue starts and what it keeps', async () => {
    const { modals, view } = dialogs();
    const world = newWorld({ mode: 'endless' });
    world.run.checkpoint = { level: 90, score: 41200 };
    const done = view.gameOver(world, true);
    expect(byId('over-note', HTMLElement).hidden).toBe(false);
    expect(text('over-note')).toBe('Continue from level 90 with 41200 points. Perks and upgrades are kept.');
    modals.close(byId('dlg-over', HTMLDialogElement), 'continue');
    await done;
  });

  it('suggests Assist mode after an early campaign loss without it', () => {
    expect(assistHint(newWorld())).toContain(`+${String(cfg.rules.player.assistLives)}`);
    expect(assistHint(newWorld({ assist: true }))).toBe('');
    expect(assistHint(newWorld({ startLevel: cfg.progression.bossLevels[0]?.level ?? 15 }))).toBe('');
    expect(assistHint(newWorld({ mode: 'endless' }))).toBe('');
  });
});

describe('Notice', () => {
  const nodes = () => ({ root: byId('notice', HTMLElement), title: byId('notice-title', HTMLElement), text: byId('notice-text', HTMLElement) });

  it('shows cards in order for five seconds of play each', () => {
    const notice = new Notice(nodes());
    notice.show({ title: 'A', text: 'first' });
    notice.show({ title: 'B', text: 'second' });
    expect(byId('notice', HTMLElement).hidden).toBe(false);
    expect(text('notice-title')).toBe('A');
    notice.sync(0);
    notice.sync(4.9);
    expect(text('notice-title')).toBe('A');
    notice.sync(0.2);
    expect(text('notice-title')).toBe('B');
    notice.sync(5);
    expect(byId('notice', HTMLElement).hidden).toBe(true);
  });

  it('drops every card when cleared', () => {
    const notice = new Notice(nodes());
    notice.show({ title: 'A', text: 'first' });
    notice.show({ title: 'B', text: 'second' });
    notice.clear();
    expect(byId('notice', HTMLElement).hidden).toBe(true);
    notice.sync(10);
    expect(byId('notice', HTMLElement).hidden).toBe(true);
  });
});

describe('run notices', () => {
  it('reads key codes the way a player does', () => {
    expect(keyName('KeyQ')).toBe('Q');
    expect(keyName('Slash')).toBe('/');
    expect(keyName('Digit4')).toBe('4');
    expect(keyName('ArrowUp')).toBe('Up');
    expect(keyName('Space')).toBe('Space');
  });

  it('names the key and use of an unlocked power', () => {
    const world = newWorld();
    const card = rewardCard(world, 'shield', DEFAULT_BINDINGS);
    expect(card.title).toBe('Shield unlocked');
    expect(card.text).toContain('Press Q');
    const second = rewardCard(world, 'ionPulse', { ...DEFAULT_BINDINGS, ion: ['', 'Period'] });
    expect(second.text).toContain('Press .');
  });

  it('explains the StarBlaster with its shots and fire key', () => {
    const world = newWorld();
    world.run.arsenal.bullets = 20;
    expect(blasterCard(world, DEFAULT_BINDINGS).text).toContain('20 shots. Fire with Space');
  });

  it('shows a lasting upgrade with its new value, and whether the run keeps it', () => {
    const world = newWorld({ mode: 'endless' });
    const pool = world.player.health;
    if (pool === null) throw new Error('Endless world has no health pool');
    expect(upgradeCard(world, 'hullPlate', true)).toEqual({ title: `Hull Plate: hull ${String(Math.round(pool.hullMax))}`, text: 'Kept for the rest of this Survival run.' });
    expect(upgradeCard(world, 'batteryBank', false).text).toBe('Test run: not kept.');
  });

  it('shows and speaks cards for unlocks and upgrades, not for other pickups', () => {
    const world = newWorld({ mode: 'endless' });
    const events = new EventBus<GameEvents>();
    const show = vi.fn();
    const say = vi.fn();
    const off = connectRunNotices(events, world, { show, say, keys: () => DEFAULT_BINDINGS, kept: () => true });
    events.emit('collectable:collected', { kind: 'goldStar', score: 2, combo: 0, pos: { x: 0, y: 0 }, swept: false });
    expect(show).not.toHaveBeenCalled();
    events.emit('collectable:collected', { kind: 'shieldUpgrade', score: 0, combo: 0, pos: { x: 0, y: 0 }, swept: false });
    events.emit('powerup:unlocked', { id: 'radar' });
    events.emit('weapon:unlocked', { weapon: 'starBlaster' });
    expect(show).toHaveBeenCalledTimes(3);
    expect(say).toHaveBeenCalledWith(expect.stringMatching(/^Shield Upgrade: shield \d+\. Kept/));
    expect(say).toHaveBeenCalledWith('Passive: warns you before stars and bombs appear.');
    off();
    events.emit('powerup:unlocked', { id: 'shield' });
    expect(show).toHaveBeenCalledTimes(3);
  });
});
