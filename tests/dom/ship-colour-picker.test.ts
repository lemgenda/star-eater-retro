/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Profile, Tier } from '../../shared/accounts-contract.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ShipColourPicker } from '../../js/modules/ui/ship-colour-picker.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';

const profile = (tier: Tier, shipBase: string | null = null, shipDecal: string | null = null): Profile => ({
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
    expect(picker.update()).toEqual({ shipBase: null });
    pick('ship-base', 'crimson');
    expect(picker.update()).toEqual({ shipBase: 'crimson' });
    expect(preview().getPropertyValue('--ship-hull')).toBe('#dc143c');
    expect(preview().getPropertyValue('--ship-decal')).toBe('transparent');
  });

  it('lets an ace pick a decal, shows the saved choice and clears it with None', () => {
    const picker = new ShipColourPicker();
    picker.show(profile('ace', 'violet', 'ruby'));
    expect(radios('ship-decal')[0]?.value).toBe('');
    expect(radios('ship-decal').find((r) => r.checked)?.value).toBe('ruby');
    expect(preview().getPropertyValue('--ship-decal')).toBe('#e0115f');
    expect(picker.update()).toEqual({ shipBase: 'violet', shipDecal: 'ruby' });
    pick('ship-decal', '');
    expect(picker.update()).toEqual({ shipBase: 'violet', shipDecal: null });
    expect(preview().getPropertyValue('--ship-hull-mask')).toContain('url(');
  });
});
