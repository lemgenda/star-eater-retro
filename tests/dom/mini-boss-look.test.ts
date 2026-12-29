/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ShipLook } from '../../js/modules/accounts/ship-look.ts';
import { defaultSettings } from '../../js/modules/persistence/settings.ts';
import { Effects } from '../../js/modules/render/effects.ts';
import { ModernEffectsLayer } from '../../js/modules/render/modern-effects-layer.ts';
import { TARGET_COLOUR, targetMarks } from '../../js/modules/render/target-mark.ts';
import { sceneText } from '../../js/modules/ui/cutscene.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import type { NoticeCard } from '../../js/modules/ui/notice.ts';
import { connectRunNotices } from '../../js/modules/ui/run-notices.ts';
import type { World } from '../../js/modules/world/types.ts';
import { installCanvas, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';
import { newWorld, runUntil } from '../helpers/world.ts';

beforeEach(() => {
  loadIndexHtml();
  setLocale('en');
});

afterEach(() => {
  setLocale('en');
});

/** Level 11 with known skills, in the fight. */
function pair(): World {
  const world = newWorld({ startLevel: 11, invincible: true });
  runUntil(world, (w) => w.flow.phase === 'bossFight', 10);
  world.bosses = world.bosses.map((boss, i) => ({ ...boss, skill: i === 0 ? 'bigMeteor' : 'meteorSpread' }));
  return world;
}

describe('the card of mini bosses', () => {
  it('names them with their skills, and the reward when they are beaten', () => {
    const world = pair();
    expect(sceneText(world, 'intro')).toMatchObject({ title: '2 x Mini Meteor Commander', sub: 'Big Meteor + Meteor Spread' });
    expect(sceneText(world, 'defeat').sub).toBe('Next level: 2 x Purple Star');
    setLocale('hr');
    expect(sceneText(world, 'intro').sub).toBe('Veliki meteor + Kiša meteora');
  });

  it('names a single one without a number', () => {
    expect(sceneText(newWorld({ startLevel: 7 }), 'intro').title).toBe('Mini Meteor Commander');
  });

  it.each([
    [7, 'Star Power for 10 seconds'],
    [26, 'Shield, for one level'],
    [66, 'StarBlaster with a full magazine'],
  ])('tells the reward of level %i when play starts', (level, text) => {
    const world = newWorld({ startLevel: level + 1 });
    const cards: NoticeCard[] = [];
    connectRunNotices(world.events, world, { show: (card) => cards.push(card), say: () => undefined, keys: () => defaultSettings().bindings, kept: () => true });
    runUntil(world, (w) => w.flow.phase === 'active', 10);
    const card = cards.find((c) => c.title === 'Mini boss reward');
    expect(card?.text).toContain(text);
  });
});

describe('the target mark', () => {
  it('rings the marked boss, dashes the next and shows what each has left', () => {
    installCanvas();
    const world = pair();
    const [a, b] = world.bosses;
    if (a === undefined || b === undefined) throw new Error('no pair');
    world.target = { boss: a.id, next: b.id, timer: 0.5 };
    b.hp = b.maxHp / 2;
    expect(targetMarks(world, (boss) => boss.pos).map((m) => [m.marked, m.next, m.bar.left])).toEqual([[true, false, 1], [false, true, 0.5]]);

    const look = (): ShipLook => ({ hull: '#daa520', decal: '#ffffff', futuristicDesign: 'white', ...STANDARD_WEAPONS });
    const layer = new ModernEffectsLayer(byId('arena', HTMLCanvasElement), look);
    layer.render(world, new Effects(), 1280, 720, 1, false);
    const host = document.querySelector('.modern-effects-layer');
    expect(host?.querySelectorAll(`path[stroke="${TARGET_COLOUR}"]`)).toHaveLength(1);
    expect(host?.querySelectorAll(`circle[stroke-dasharray][stroke="${TARGET_COLOUR}"]`)).toHaveLength(1);
    layer.dispose();
  });

  it('is not drawn for a single boss', () => {
    expect(targetMarks(newWorld({ startLevel: 7 }), (boss) => boss.pos)).toEqual([]);
  });
});
