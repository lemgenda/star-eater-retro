/**
 * @vitest-environment jsdom
 */
import { MODERN_SHIP_DESIGN_IDS } from '../../shared/ship-designs.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Profile } from '../../shared/accounts-contract.ts';
import { AccountsError } from '../../js/modules/accounts/api-transport.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { HangarForm } from '../../js/modules/ui/hangar-form.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ShipLoadoutForm } from '../../js/modules/ui/ship-loadout-form.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';
import { profile } from '../helpers/fake-backend.ts';

const input = (id: string): HTMLInputElement => byId(id, HTMLInputElement);
const pick = (id: string, colour: string): void => {
  input(id).value = colour;
  input(id).dispatchEvent(new Event('input', { bubbles: true }));
};
const design = (): HTMLSelectElement => byId('ship-futuristic-design', HTMLSelectElement);
const modernDesign = (): HTMLSelectElement => byId('ship-modern-design', HTMLSelectElement);
const choose = (id: string, select = design()): void => {
  select.value = id;
  select.dispatchEvent(new Event('change'));
};
const shown = (id: string): boolean => byId(id, HTMLElement).closest('[hidden]') === null;
const form = (style: string, over: Partial<Profile> = {}): ShipLoadoutForm => {
  document.body.dataset['style'] = style;
  const ship = new ShipLoadoutForm();
  ship.show(profile(over));
  return ship;
};
const SUMMER = new Date('2026-07-01T12:00:00Z');
const CHRISTMAS = new Date('2026-12-24T12:00:00Z');

beforeEach(() => {
  loadIndexHtml();
  setLocale('en');
  vi.useFakeTimers({ toFake: ['Date'], now: SUMMER });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the ship form in the hangar', () => {
  it('has colour wheels only: no predefined colours in any style', () => {
    for (const style of ['retro', 'modern']) {
      form(style);
      expect(byId('ship-colours', HTMLElement).querySelectorAll('input[type="radio"]')).toHaveLength(0);
    }
    expect(byId('hangar-form', HTMLElement).querySelectorAll('input[type="color"]')).toHaveLength(5);
  });

  it('invites a signed-out player to sign in', () => {
    new ShipLoadoutForm().show(null);
    expect(shown('hangar-form')).toBe(false);
    expect(shown('hangar-signin')).toBe(true);
  });

  it('offers the hull colour alone in Retro and keeps the colour of an old palette choice', () => {
    const ship = form('retro', { shipBase: 'scarlet' });
    expect(['ship-base', 'ship-decal', 'ship-decal-none', 'ship-futuristic-design', 'ship-weapon-colours', 'ship-weapon-effects'].filter(shown)).toEqual(['ship-base']);
    expect(input('ship-base').value).toBe('#f53900');
    pick('ship-base', '#123456');
    expect(ship.update()).toEqual({ shipBase: null, shipBaseCustom: '#123456' });
  });

  it('leaves the default hull unset until a colour is picked, and outlines a dark one', () => {
    const ship = form('retro');
    expect(ship.update()).toEqual({ shipBase: null, shipBaseCustom: null });
    pick('ship-base', '#030414');
    expect(byId('ship-preview', HTMLElement).classList.contains('ship-preview-outline')).toBe(true);
    expect(byId('ship-outline-note', HTMLElement).textContent).not.toBe('');
  });

  it('offers hull, decal or none, and a colour per weapon in Modern', () => {
    const ship = form('modern', { shipDecal: 'plum' });
    expect(input('ship-decal').value).toBe('#a851e2');
    expect(input('ship-fire-beam').value).toBe('#a851e2');
    input('ship-decal-none').click();
    expect(ship.update()).toMatchObject({ shipDecalCustom: null });
    expect(input('ship-fire-blaster').value).toBe('#ff9f1c');
    pick('ship-decal', '#a0e5ff');
    expect(input('ship-decal-none').checked).toBe(false);
    pick('ship-fire-ion', '#00ff88');
    expect(ship.update()).toEqual({
      shipBase: null, shipBaseCustom: null, shipDecal: null, shipDecalCustom: '#a0e5ff',
      weaponColours: { blaster: null, beam: null, ion: '#00ff88' }, modernDesign: 'starfighter',
    });
    expect(shown('ship-futuristic-design')).toBe(false);
  });

  it('warns when a chosen fire colour is close to enemy fire, and only then', () => {
    form('modern');
    const note = byId('ship-fire-note', HTMLElement);
    expect(note.textContent).toBe('');
    pick('ship-fire-beam', '#ff3050');
    expect(note.textContent).toContain('Nose Beam');
    pick('ship-fire-beam', '#00ff88');
    expect(note.textContent).toBe('');
  });

  it('offers the ship and an effect per weapon in Futuristic, without the effects enemies use', () => {
    const ship = form('futuristic', { futuristicDesign: 'comet', weaponEffects: { blaster: 'alien', beam: 'plasma', ion: 'ice' } });
    expect(shown('ship-colours')).toBe(false);
    const effects = (weapon: string): string[] => [...byId(`ship-effect-${weapon}`, HTMLElement).querySelectorAll('input')].map((radio) => radio.value);
    expect(effects('blaster')).toEqual(['bullet', 'flaming', 'alien']);
    expect(effects('beam')).toEqual(['plasma', 'alien']);
    expect(effects('ion')).toHaveLength(5);
    choose('striker');
    byId('ship-effect-beam', HTMLElement).querySelector<HTMLInputElement>('input[value="alien"]')?.click();
    expect(ship.update()).toEqual({ futuristicDesign: 'striker', weaponEffects: { blaster: 'alien', beam: 'alien', ion: 'ice' } });
  });

  it.each(['modern', 'futuristic'])('offers no colours or weapons for Santa in %s', (style) => {
    vi.setSystemTime(CHRISTMAS);
    const ship = form(style);
    choose('santa', style === 'modern' ? modernDesign() : design());
    expect(['ship-colours', 'ship-weapon-colours', 'ship-weapon-effects'].some(shown)).toBe(false);
    expect(shown('ship-santa-note')).toBe(true);
    expect(ship.update()).toEqual({ futuristicDesign: 'santa' });
  });

  it('puts the standard ship back when the season is over', () => {
    form('futuristic', { futuristicDesign: 'santa' });
    expect(design().value).toBe('hunter');
    expect(design().querySelector<HTMLOptionElement>('option[value="santa"]')?.disabled).toBe(true);
  });

  it('does not overwrite the Futuristic ship from Modern', () => {
    vi.setSystemTime(CHRISTMAS);
    expect(form('modern', { futuristicDesign: 'shadow' }).update()).not.toHaveProperty('futuristicDesign');
  });

  it('offers the four ships of Modern, with a picture of the first and the last step in the chosen colours', async () => {
    const ship = form('modern', { modernDesign: 'scout', shipBaseCustom: '#12ab34' });
    expect(shown('ship-modern-design')).toBe(true);
    expect([...modernDesign().options].filter((option) => !option.disabled).map((option) => option.value)).toEqual(MODERN_SHIP_DESIGN_IDS);
    expect(modernDesign().value).toBe('scout');
    const preview = byId('ship-preview', HTMLElement);
    const image = (): string => decodeURIComponent(preview.style.getPropertyValue('--ship-image'));
    await vi.waitFor(() => { expect(image().split('data-ship-art="scout"')).toHaveLength(3); });
    expect(image()).toContain('#12ab34');
    choose('interceptor', modernDesign());
    expect(image()).toContain('data-ship-art="interceptor"');
    expect(ship.update()).toMatchObject({ modernDesign: 'interceptor' });
  });

  it('leaves Santa in Modern for one of the four ships', () => {
    vi.setSystemTime(CHRISTMAS);
    const ship = form('modern', { futuristicDesign: 'santa', modernDesign: 'battlestar' });
    expect(modernDesign().value).toBe('santa');
    choose('battlestar', modernDesign());
    expect(ship.update()).toMatchObject({ modernDesign: 'battlestar', futuristicDesign: null });
  });
});

describe('saving the ship', () => {
  const submit = (): void => {
    byId('hangar-form', HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
  };
  const message = (): HTMLElement => byId('hangar-error', HTMLElement);

  it('sends the fields and hands the saved profile on', async () => {
    document.body.dataset['style'] = 'retro';
    const updateProfile = vi.fn((fields: object) => Promise.resolve(profile({ ...fields })));
    const hangar = new HangarForm({ updateProfile });
    const saved: Profile[] = [];
    hangar.onSaved = (next) => {
      saved.push(next);
      hangar.show(next);
    };
    hangar.show(profile());
    pick('ship-base', '#123456');
    submit();
    await vi.waitFor(() => {
      expect(message().dataset['ok']).toBe('true');
    });
    expect(updateProfile).toHaveBeenCalledWith({ shipBase: null, shipBaseCustom: '#123456' });
    expect(saved[0]?.shipBaseCustom).toBe('#123456');
    expect(input('ship-base').value).toBe('#123456');
  });

  it('shows why a save failed and keeps the choice', async () => {
    document.body.dataset['style'] = 'retro';
    const hangar = new HangarForm({ updateProfile: () => Promise.reject(new AccountsError('unavailable')) });
    hangar.show(profile());
    pick('ship-base', '#123456');
    submit();
    await vi.waitFor(() => {
      expect(message().textContent).not.toBe('');
    });
    expect(message().dataset['ok']).toBeUndefined();
    expect(input('ship-base').value).toBe('#123456');
  });
});
