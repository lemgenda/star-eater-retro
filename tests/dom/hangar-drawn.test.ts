/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Profile, ProfileUpdate } from '../../shared/accounts-contract.ts';
import { TestShip } from '../../js/modules/app/test-ship.ts';
import { noComponents } from '../../js/modules/endless/components.ts';
import { defaultProfile } from '../../js/modules/profile/hangar-profile.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { HangarBay } from '../../js/modules/ui/hangar-bay.ts';
import { HANGAR_PARTS } from '../../js/modules/ui/hangar-cards.ts';
import { ModernOutfit, RetroOutfit } from '../../js/modules/ui/hangar-drawn.ts';
import { STAGE } from '../../js/modules/ui/hangar-outfit.ts';
import { ModernScene } from '../../js/modules/ui/hangar-scene-modern.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ShipTurntable } from '../../js/modules/ui/ship-turntable.ts';
import { installCanvas, installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { profile } from '../helpers/fake-backend.ts';
import { config } from '../helpers/world.ts';

const SUMMER = new Date('2026-07-01T12:00:00Z');
const CHRISTMAS = new Date('2026-12-24T12:00:00Z');

const click = (id: string): void => { byId(id, HTMLButtonElement).click(); };
const text = (id: string): string => byId(id, HTMLElement).textContent;
const wheel = (name: string): HTMLInputElement => byId(`bay-colour-${name}`, HTMLInputElement);
const pick = (name: string, colour: string): void => {
  wheel(name).value = colour;
  wheel(name).dispatchEvent(new Event('input', { bubbles: true }));
};
const shown = (id: string): boolean => !byId(id, HTMLElement).hidden;

function open(style: 'modern' | 'retro', over: Partial<Profile> = {}, calm = false) {
  let current = profile(over);
  const save = vi.fn((update: ProfileUpdate) => {
    current = Object.assign({}, current, update);
    return Promise.resolve();
  });
  const bay = new HangarBay({
    config: config(), progress: defaultProfile, levels: noComponents, testing: () => false, testShip: new TestShip(() => false), profile: () => current, save, click: vi.fn(), calm: () => calm,
  });
  const show = (which = style): void => {
    bay.dialog.showModal();
    bay.show(which, which === 'modern' ? ModernOutfit : RetroOutfit);
  };
  show();
  const saved = async (): Promise<ProfileUpdate | undefined> => {
    click('bay-select');
    await vi.waitFor(() => { expect(text('bay-message')).toBe('Ship saved.'); });
    return save.mock.lastCall?.[0];
  };
  return { bay, save, show, saved };
}

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  installCanvas();
  setLocale('en');
  vi.useFakeTimers({ now: SUMMER, toFake: ['Date', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the hangar of Modern', () => {
  it('opens on the saved ship and colours, with nothing to save', () => {
    open('modern', { modernDesign: 'scout', shipBase: 'scarlet', shipDecal: 'plum' });
    expect(text('bay-ship-name')).toBe('Scout');
    expect([shown('bay-colours'), shown('bay-effects')]).toEqual([true, false]);
    expect(['hull', 'decal', 'beam'].map((name) => wheel(name).value)).toEqual(['#f53900', '#a851e2', '#a851e2']);
    expect(byId('bay-select', HTMLButtonElement).disabled).toBe(true);
  });

  it('saves the ship, the hull, the decal and the fire of each weapon together', async () => {
    const { saved, save } = open('modern', { futuristicDesign: 'shadow' });
    click('bay-next');
    pick('hull', '#12ab34');
    pick('decal', '#a0e5ff');
    pick('ion', '#00ff88');
    expect(save).not.toHaveBeenCalled();
    expect(await saved()).toEqual({
      modernDesign: 'battlestar', shipBase: null, shipBaseCustom: '#12ab34', shipDecal: null, shipDecalCustom: '#a0e5ff',
      weaponColours: { blaster: null, beam: null, ion: '#00ff88' },
    });
    expect(byId('bay-select', HTMLButtonElement).disabled).toBe(true);
  });

  it('takes the decal off and puts the same one back', () => {
    open('modern', { shipDecalCustom: '#a0e5ff' });
    click('bay-no-decal');
    expect(byId('bay-no-decal', HTMLElement).getAttribute('aria-pressed')).toBe('true');
    expect(wheel('blaster').value).toBe('#ff9f1c');
    expect(byId('bay-select', HTMLButtonElement).disabled).toBe(false);
    click('bay-no-decal');
    expect(wheel('decal').value).toBe('#a0e5ff');
    expect(byId('bay-select', HTMLButtonElement).disabled).toBe(true);
  });

  it('warns about fire like the enemy\u2019s and a dark hull, and only then', () => {
    open('modern');
    expect(text('bay-note')).toBe('');
    pick('beam', '#ff3050');
    expect(text('bay-note')).toContain('Nose Beam');
    pick('beam', '#00ff88');
    expect(text('bay-note')).toBe('');
    pick('hull', '#030414');
    expect(text('bay-note')).not.toBe('');
  });

  it('offers Santa in season, with colours and weapons of his own', async () => {
    vi.setSystemTime(CHRISTMAS);
    const { saved } = open('modern');
    click('bay-previous');
    expect(text('bay-ship-name')).toBe('Santa\u2019s Sled');
    expect(['hull', 'decal', 'blaster', 'beam', 'ion'].every((name) => wheel(name).disabled)).toBe(true);
    expect(text('bay-note')).not.toBe('');
    expect(await saved()).toEqual({ futuristicDesign: 'santa' });
    click('bay-next');
    expect(await saved()).toMatchObject({ modernDesign: 'starfighter', futuristicDesign: null });
  });

  it('leaves Santa out when the season is over', () => {
    open('modern', { futuristicDesign: 'santa', modernDesign: 'interceptor' });
    expect(text('bay-ship-name')).toBe('Interceptor');
    click('bay-next');
    expect(text('bay-ship-name')).toBe('Starfighter');
  });

  it('turns the ship, stops it at a part inside the stage and turns on', () => {
    open('modern');
    const angle = (): string => byId('bay-film', HTMLElement).querySelector<HTMLElement>('img:last-child')?.style.rotate ?? '';
    vi.advanceTimersByTime(1000);
    const before = angle();
    expect(before).not.toBe('0deg');
    click('bay-part-hull');
    vi.advanceTimersByTime(700);
    expect([shown('bay-bubble'), angle()]).toEqual([true, '332deg']);
    vi.advanceTimersByTime(700);
    expect(angle()).toBe('332deg');
    click('bay-part-hull');
    vi.advanceTimersByTime(700);
    expect(angle()).not.toBe('332deg');
  });

  it('has no gradient in its scene', () => {
    const images = [...new ModernScene().element.querySelectorAll('img')].map((image) => decodeURIComponent(image.src));
    expect(images.join('')).toContain('<svg');
    expect(images.join('')).not.toMatch(/gradient/iu);
  });
});

describe('the hangar of Retro', () => {
  it('shares the ship with Modern and changes the hull colour alone', async () => {
    const { saved } = open('retro', { modernDesign: 'scout', shipDecalCustom: '#a0e5ff' });
    expect([text('bay-ship-name'), text('bay-colour-hull-name')]).toEqual(['Scout', 'Hull colour']);
    click('bay-next');
    pick('hull', '#123456');
    expect(await saved()).toEqual({ modernDesign: 'interceptor', shipBase: null, shipBaseCustom: '#123456' });
  });

  it('has no Santa and leaves him selected for the other styles', async () => {
    vi.setSystemTime(CHRISTMAS);
    const { saved } = open('retro', { futuristicDesign: 'santa' });
    expect(text('bay-ship-name')).toBe('Starfighter');
    click('bay-previous');
    expect(text('bay-ship-name')).toBe('Interceptor');
    expect(await saved()).not.toHaveProperty('futuristicDesign');
  });

  it('keeps each style to its own window after a change of style', async () => {
    const { bay, show, saved } = open('modern');
    bay.dialog.close();
    show('retro');
    expect(byId('bay-film', HTMLElement).children).toHaveLength(1);
    pick('hull', '#123456');
    expect(await saved()).toEqual({ modernDesign: 'starfighter', shipBase: null, shipBaseCustom: '#123456' });
  });
});

describe('the marks of the drawn ships', () => {
  it.each([['modern', ModernOutfit], ['retro', RetroOutfit]] as const)('puts every part of %s on the ship', (_style, Outfit) => {
    const outfit = new Outfit({ profile: () => null, calm: () => true, changed: vi.fn() });
    for (const part of HANGAR_PARTS) {
      const [x, y] = outfit.mark(part);
      expect(Math.hypot(x - STAGE.width / 2, y - 280)).toBeLessThan(150);
    }
  });
});

describe('the turntable', () => {
  const table = (calm: boolean) => {
    const angles: number[] = [];
    const turning = new ShipTurntable((angle) => { angles.push(angle); }, () => calm);
    turning.open();
    return { turning, angles };
  };

  it('goes the short way round to a part and calls back once', () => {
    const { turning, angles } = table(false);
    const arrived = vi.fn();
    turning.goTo(-28, arrived);
    vi.advanceTimersByTime(1000);
    expect(angles.slice(1).every((angle) => angle >= 332)).toBe(true);
    expect(angles.at(-1)).toBe(332);
    expect(arrived).toHaveBeenCalledTimes(1);
  });

  it('jumps to a part with Reduce motion or while held, and never turns by itself', () => {
    const { turning, angles } = table(true);
    turning.turn();
    vi.advanceTimersByTime(1000);
    expect(angles).toEqual([0]);
    const arrived = vi.fn();
    turning.goTo(90, arrived);
    expect(angles).toEqual([0, 90]);
    expect(arrived).toHaveBeenCalledTimes(1);
  });

  it('drops a run that the player left', () => {
    const { turning } = table(false);
    const arrived = vi.fn();
    turning.goTo(120, arrived);
    turning.close();
    vi.advanceTimersByTime(1000);
    expect(arrived).not.toHaveBeenCalled();
  });
});
