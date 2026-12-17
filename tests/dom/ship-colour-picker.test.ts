/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Profile, Tier } from '../../shared/accounts-contract.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ShipColourPicker } from '../../js/modules/ui/ship-colour-picker.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';

const profile = (tier: Tier, shipBase: string | null = null, shipDecal: string | null = null, custom: Partial<Profile> = {}): Profile => ({
  nickname: 'Comet',
  email: 'a@b.co',
  tier,
  avatarSeed: 1,
  country: null,
  locale: 'en',
  public: true,
  joinedAt: 0,
  nicknameChangeAt: null,
  shipBase,
  shipDecal,
  shipBaseCustom: null,
  shipDecalCustom: null,
  visualStyle: null,
  futuristicDesign: null,
  ...custom,
});

const radios = (id: string): HTMLInputElement[] => [...byId(id, HTMLElement).querySelectorAll('input')];
const pick = (id: string, value: string): void => {
  const radio = radios(id).find((r) => r.value === value);
  if (radio === undefined) throw new Error(`no swatch ${value}`);
  radio.checked = true;
  radio.dispatchEvent(new Event('change', { bubbles: true }));
};
const preview = (): CSSStyleDeclaration => byId('ship-preview', HTMLElement).style;

beforeEach(() => {
  loadIndexHtml();
  setLocale('en');
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ShipColourPicker', () => {
  it('locks every swatch for a tourist and changes nothing', () => {
    const picker = new ShipColourPicker();
    picker.show(profile('tourist'));
    expect(radios('ship-base').every((r) => r.disabled)).toBe(true);
    expect(radios('ship-decal').every((r) => r.disabled)).toBe(true);
    expect(picker.update()).toEqual({});
  });

  it('lets a pilot pick the base colour only, and maps gold back to the default', () => {
    const picker = new ShipColourPicker();
    picker.show(profile('pilot'));
    expect(radios('ship-base').find((r) => r.checked)?.value).toBe('gold');
    expect(radios('ship-decal').every((r) => r.disabled)).toBe(true);
    expect(byId('ship-note', HTMLElement).textContent).not.toBe('');
    expect(picker.update()).toEqual({ shipBase: null, shipBaseCustom: null });
    pick('ship-base', 'scarlet');
    expect(picker.update()).toEqual({ shipBase: 'scarlet', shipBaseCustom: null });
    expect(preview().getPropertyValue('--ship-hull')).toBe('#f53900');
    expect(preview().getPropertyValue('--ship-decal')).toBe('#f53900');
  });

  it('lets an ace pick separate Modern hull and decal colours, and clears the decal with None', () => {
    document.body.dataset['style'] = 'modern';
    const picker = new ShipColourPicker();
    picker.show(profile('ace', 'violet', 'plum'));
    expect(radios('ship-decal')[0]?.value).toBe('');
    expect(radios('ship-decal').find((r) => r.checked)?.value).toBe('plum');
    expect(preview().getPropertyValue('--ship-decal')).toBe('#a851e2');
    const ids = { shipBaseCustom: null, shipDecalCustom: null };
    expect(picker.update()).toEqual({ shipBase: 'violet', shipDecal: 'plum', ...ids });
    pick('ship-decal', '');
    expect(picker.update()).toEqual({ shipBase: 'violet', shipDecal: null, ...ids });
    expect(preview().getPropertyValue('--ship-hull-mask')).toContain('url(');
  });

  it('takes any colour from the free picker, selects Custom and outlines a dark hull', () => {
    document.body.dataset['style'] = 'modern';
    const picker = new ShipColourPicker();
    picker.show(profile('ace', null, null, { shipDecalCustom: '#a0e5ff' }));
    expect(radios('ship-decal').find((r) => r.checked)?.value).toBe('custom');
    expect(byId('ship-decal-custom', HTMLInputElement).value).toBe('#a0e5ff');
    const hull = byId('ship-base-custom', HTMLInputElement);
    hull.value = '#030414';
    hull.dispatchEvent(new Event('input', { bubbles: true }));
    expect(radios('ship-base').find((r) => r.checked)?.value).toBe('custom');
    expect(picker.update()).toEqual({ shipBase: null, shipBaseCustom: '#030414', shipDecal: null, shipDecalCustom: '#a0e5ff' });
    expect(preview().getPropertyValue('--ship-hull')).toBe('#030414');
    expect(byId('ship-preview', HTMLElement).classList.contains('ship-preview-outline')).toBe(true);
    expect(byId('ship-outline-note', HTMLElement).textContent).not.toBe('');
    pick('ship-base', 'pearl');
    expect(byId('ship-outline-note', HTMLElement).textContent).toBe('');
  });

  it('shows only one colour control in Retro and applies it to the full preview', () => {
    document.body.dataset['style'] = 'retro';
    const picker = new ShipColourPicker();
    picker.show(profile('pilot'));
    expect(byId('ship-base-label', HTMLElement).hidden).toBe(false);
    expect(byId('ship-decal-label', HTMLElement).hidden).toBe(true);
    pick('ship-base', 'scarlet');
    expect(preview().getPropertyValue('--ship-decal')).toBe('#f53900');
    expect(picker.update()).toEqual({ shipBase: 'scarlet', shipBaseCustom: null });
  });

  it('lets a Pilot choose the separate Modern decal colour', () => {
    document.body.dataset['style'] = 'modern';
    const picker = new ShipColourPicker();
    picker.show(profile('pilot'));
    expect(byId('ship-decal-label', HTMLElement).hidden).toBe(false);
    expect(radios('ship-decal').every((radio) => radio.disabled)).toBe(false);
    pick('ship-decal', 'jade');
    expect(picker.update()).toMatchObject({ shipDecal: 'jade', shipDecalCustom: null });
  });

  it('shows the fixed WebP designs, including seasonal Santa, in Futuristic without colour pickers', () => {
    document.body.dataset['style'] = 'futuristic';
    const picker = new ShipColourPicker();
    picker.show(profile('ace', null, null, { futuristicDesign: 'comet' }));
    expect(byId('ship-futuristic-design-field', HTMLElement).hidden).toBe(false);
    expect(byId('ship-base-label', HTMLElement).hidden).toBe(true);
    expect(byId('ship-decal-label', HTMLElement).hidden).toBe(true);
    expect(byId('ship-futuristic-design', HTMLSelectElement).value).toBe('comet');
    byId('ship-futuristic-design', HTMLSelectElement).value = 'striker';
    expect(picker.update()).toEqual({ futuristicDesign: 'striker' });
  });

  it('offers Santa as the seasonal Modern avatar to Pilots and disables it outside the window', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-20T12:00:00Z'));
    document.body.dataset['style'] = 'modern';
    const picker = new ShipColourPicker();
    picker.show(profile('pilot'));
    const select = byId('ship-futuristic-design', HTMLSelectElement);
    expect(byId('ship-futuristic-design-field', HTMLElement).hidden).toBe(false);
    expect(select.querySelector<HTMLOptionElement>('option[value="santa"]')?.disabled).toBe(false);
    expect(select.querySelector<HTMLOptionElement>('option[value="comet"]')?.hidden).toBe(true);
    select.value = 'santa';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(picker.update()).toMatchObject({ futuristicDesign: 'santa' });

    vi.setSystemTime(new Date('2027-01-16T12:00:00Z'));
    picker.show(profile('pilot'));
    expect(select.querySelector<HTMLOptionElement>('option[value="santa"]')?.disabled).toBe(true);
  });

  it('also exposes fixed Futuristic designs to a Moderator with style access', () => {
    document.body.dataset['style'] = 'futuristic';
    const picker = new ShipColourPicker();
    picker.show(profile('moderator', null, null, { futuristicDesign: 'shadow' }));
    expect(byId('ship-futuristic-design-field', HTMLElement).hidden).toBe(false);
    expect(byId('ship-futuristic-design', HTMLSelectElement).value).toBe('shadow');
    byId('ship-futuristic-design', HTMLSelectElement).value = 'hunter';
    expect(picker.update()).toEqual({ futuristicDesign: 'hunter' });
  });

  it('locks the free pickers for a tourist', () => {
    new ShipColourPicker().show(profile('tourist'));
    expect(byId('ship-base-custom', HTMLInputElement).disabled).toBe(true);
    expect(byId('ship-decal-custom', HTMLInputElement).disabled).toBe(true);
  });
});
