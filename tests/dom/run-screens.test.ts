/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../js/modules/core/event-bus.ts';
import { defaultProfile } from '../../js/modules/profile/hangar-profile.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { HangarModal } from '../../js/modules/ui/hangar-modal.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { LevelMap, mapTiers } from '../../js/modules/ui/level-map.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { RunEndDialogs, type RunEndSession } from '../../js/modules/ui/run-end-dialogs.ts';
import { RunSummary } from '../../js/modules/ui/run-summary.ts';
import type { GameEvents } from '../../js/modules/world/events.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { config, newWorld } from '../helpers/world.ts';

const cfg = config();
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const pos = { x: 0, y: 0 };

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('campaign map', () => {
  it('marks tiers beaten, reached and ahead from the best level', () => {
    expect(mapTiers(cfg, { endlessUnlocked: false, bestLevel: 0, bossesDefeated: 0 }).map((t) => t.state)).toEqual([
      'reached',
      'ahead',
      'ahead',
      'ahead',
      'ahead',
    ]);
    const tiers = mapTiers(cfg, { endlessUnlocked: false, bestLevel: 33, bossesDefeated: 2 });
    expect(tiers.map((t) => t.state)).toEqual(['beaten', 'beaten', 'reached', 'ahead', 'ahead']);
    expect(tiers[2]).toMatchObject({ from: 31, to: 45, boss: cfg.progression.bossLevels[2]?.boss });
  });

  it('lists the tiers in words, adds Endless once unlocked and shows the best level', () => {
    const map = new LevelMap(cfg, byId('level-map', HTMLOListElement), byId('level-map-best', HTMLElement));
    map.render({ endlessUnlocked: false, bestLevel: 0, bossesDefeated: 0 });
    const list = byId('level-map', HTMLOListElement);
    expect(list.children).toHaveLength(5);
    expect(list.children[0]?.textContent).toBe('Levels 1-15Meteor Commanderreached');
    expect(byId('level-map-best', HTMLElement).hidden).toBe(true);
    map.render({ endlessUnlocked: true, bestLevel: 80, bossesDefeated: 5 });
    expect(list.children).toHaveLength(6);
    expect(list.children[5]?.textContent).toContain('Levels 76+');
    expect(byId('level-map-best', HTMLElement).textContent).toBe('Best level reached on this device: 80');
  });
});

describe('run summary', () => {
  it('is empty before a run', () => {
    expect(new RunSummary().lines()).toEqual([]);
  });

  it('counts clears, upgrades, mastery gained, badges and continues', () => {
    const summary = new RunSummary();
    const world = newWorld({ mode: 'endless' });
    const events = new EventBus<GameEvents>();
    const off = summary.attach(world, events);
    events.emit('level:cleared', { level: 76, bonus: 0, noHit: false });
    events.emit('level:cleared', { level: 77, bonus: 0, noHit: false });
    events.emit('collectable:collected', { kind: 'hullPlate', score: 0, combo: 0, pos, swept: false });
    events.emit('collectable:collected', { kind: 'bullet', score: 0, combo: 0, pos, swept: false });
    events.emit('mastery:badge', { track: 'x', badge: 'Sharpshooter' });
    world.run.mastery.counters.blasterShots += 120;
    world.run.continues = 2;
    expect(summary.lines()).toEqual([
      { label: 'Levels cleared', value: '2' },
      { label: 'Upgrades collected', value: '1' },
      { label: 'Mastery gained', value: 'StarBlaster: 120 shots' },
      { label: 'Badges earned', value: 'Sharpshooter' },
      { label: 'Continues used', value: '2' },
    ]);
    off();
    events.emit('level:cleared', { level: 78, bonus: 0, noHit: false });
    expect(summary.lines()[0]?.value).toBe('2');
  });

  it('counts the enemies of the player, not those of the wingmen', () => {
    const summary = new RunSummary();
    const events = new EventBus<GameEvents>();
    summary.attach(newWorld({ mode: 'endless' }), events);
    events.emit('enemy:killed', { id: 1, type: 'shooter.teal', points: 0, cause: 'wingman', pos });
    events.emit('enemy:killed', { id: 2, type: 'shooter.teal', points: 1, cause: 'starBlaster', pos });
    expect(summary.tiles()[1]?.value).toBe('1');
  });

  it('shows only what was gained; the tiles hold time, enemies and bosses', () => {
    const summary = new RunSummary();
    summary.attach(newWorld(), new EventBus<GameEvents>());
    const lines = summary.lines();
    expect(lines).toEqual([{ label: 'Levels cleared', value: '0' }]);
    expect(summary.tiles().map((line) => line.value)).toEqual(['0 min', '0', '0']);
  });

  it('shows on the result screen, not on the continue choice', async () => {
    const modals = new ModalController();
    const session = {
      finish: vi.fn(() => Promise.resolve({ status: 'offline', localRank: null } as const)),
      continueRun: vi.fn(),
      continueIntoEndless: vi.fn(),
      quitToTitle: vi.fn(),
    } satisfies RunEndSession;
    const view = new RunEndDialogs({ modals, session, scoreSubmitted: vi.fn(), backToTitle: () => Promise.resolve(), again: () => Promise.resolve(), tiles: () => [], summary: () => [{ label: 'Levels cleared', value: '3' }], gate: { closed: false, prompt: vi.fn() }, santaSettled: () => Promise.resolve(true) });
    const box = byId('over-summary', HTMLElement);
    const choice = view.gameOver(newWorld({ mode: 'endless' }), true);
    expect(box.hidden).toBe(true);
    modals.close(byId('dlg-over', HTMLDialogElement), 'finish');
    await settle();
    expect(box.hidden).toBe(false);
    expect(box.querySelector('dt')?.textContent).toBe('Levels cleared');
    expect(box.querySelector('dd')?.textContent).toBe('3');
    modals.close(byId('dlg-over', HTMLDialogElement), 'finish');
    await choice;
  });
});

describe('hangar detail', () => {
  it('shows the rank, the best value and the uses still needed', () => {
    const goal = cfg.arsenal.starBlaster.stats.fireInterval.milestone;
    const profile = { ...defaultProfile(), counters: { ...defaultProfile().counters, blasterShots: goal * 0.35 } };
    new HangarModal(cfg, () => profile).render();
    const card = byId('hangar-tables', HTMLElement).querySelector('.hangar-track');
    const metric = (label: string): string | null => {
      const term = [...(card?.querySelectorAll('dt') ?? [])].find((item) => item.textContent === label);
      return term?.nextElementSibling?.textContent ?? null;
    };
    // Rank = min(10, floor(10 * n / N)) (spec 20.5).
    expect(metric('Rank')).toBe('3 / 10');
    expect(metric('Best')).not.toBeNull();
    expect(metric('Progress')).toMatch(/^[\d,]+ \/ [\d,]+ \(35%\), [\d,]+ to go$/);
  });

  it('lists each rank milestone with the rank that unlocks it', () => {
    new HangarModal(cfg, defaultProfile).render();
    const text = byId('hangar-tables', HTMLElement).textContent;
    expect(text).toContain('Dual Laser wing beams');
    expect(text).toContain('at Damage per second rank 8');
  });
});
