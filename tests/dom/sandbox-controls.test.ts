// @vitest-environment jsdom
/** The controls of the workbench that moved out of its page. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExactValues } from '../../sandbox/exact-values.ts';
import { UPGRADE_DEFAULTS, UpgradeSliders } from '../../sandbox/upgrade-sliders.ts';
import { WeaponChoice } from '../../sandbox/weapon-choice.ts';
import { byId, make } from '../../js/modules/ui/dom.ts';
import { DEFAULT_WEAPON_COLOURS, DEFAULT_WEAPON_EFFECTS } from '../../shared/weapon-loadout.ts';

const slide = (id: string, value: string): void => {
  const input = byId(id, HTMLInputElement);
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};

beforeEach(() => {
  document.body.replaceChildren();
});

describe('UpgradeSliders', () => {
  it('has a named slider for every upgrade and keeps its steps', () => {
    const changed = vi.fn();
    const sliders = new UpgradeSliders(document.body, changed);
    expect([...document.querySelectorAll('input')].map((input) => input.id)).toEqual(Object.keys(UPGRADE_DEFAULTS).map((id) => `upgrade-${id}`));
    expect([...document.querySelectorAll('input')].every((input) => input.labels?.length === 1)).toBe(true);
    const { steps } = sliders;
    slide('upgrade-beamDmg', '4');
    expect(steps).toEqual({ ...UPGRADE_DEFAULTS, beamDmg: 4 });
    expect(byId('val-beamDmg', HTMLElement).textContent).toBe('4');
    expect(changed).toHaveBeenCalledOnce();
  });

  it('takes the steps of a file and leaves out names it does not know', () => {
    const sliders = new UpgradeSliders(document.body, () => undefined);
    sliders.apply({ hull: 3, warpDrive: 9 });
    expect(sliders.steps).toEqual({ ...UPGRADE_DEFAULTS, hull: 3 });
    expect(byId('upgrade-hull', HTMLInputElement).value).toBe('3');
  });
});

describe('ExactValues', () => {
  it('keeps the value of a file until the slider moves', () => {
    const input = make('input');
    Object.assign(input, { type: 'range', id: 'drift', min: '0', max: '100', step: '1' });
    const shown = make('span');
    shown.id = 'val-drift';
    document.body.append(input, shown);
    const values = new ExactValues();
    const share = (value: string): number => Number(value) / 100;
    values.show('drift', 12.3, 0.1234);
    expect(shown.textContent).toBe(input.value);
    expect(values.read('drift', share)).toBe(0.1234);
    slide('drift', '40');
    expect(values.read('drift', share)).toBe(0.4);
  });
});

describe('WeaponChoice', () => {
  function choice(changed = vi.fn()): WeaponChoice {
    for (const weapon of ['Blaster', 'Beam', 'Ion']) {
      const colour = make('input');
      Object.assign(colour, { type: 'color', id: `fireColor${weapon}` });
      const effect = make('select');
      effect.id = `fireEffect${weapon}`;
      document.body.append(colour, effect);
    }
    return new WeaponChoice(changed);
  }

  it('starts with the choice of a new player and follows the controls', () => {
    const changed = vi.fn();
    const weapons = choice(changed);
    expect(weapons.read()).toEqual({ weaponColours: DEFAULT_WEAPON_COLOURS, weaponEffects: DEFAULT_WEAPON_EFFECTS });
    slide('fireColorBeam', '#12ab34');
    expect(weapons.read().weaponColours).toEqual({ ...DEFAULT_WEAPON_COLOURS, beam: '#12ab34' });
    expect(changed).toHaveBeenCalledOnce();
  });

  it('takes a file, and the first effect for one no weapon has', () => {
    const weapons = choice();
    weapons.apply({ weaponColours: { blaster: '#ABCDEF', beam: null, ion: 'red' }, weaponEffects: { blaster: 'flaming', beam: 'rainbow', ion: 'ice' } });
    expect(weapons.read()).toEqual({
      weaponColours: { blaster: '#abcdef', beam: null, ion: null },
      weaponEffects: { ...DEFAULT_WEAPON_EFFECTS, blaster: 'flaming', ion: 'ice' },
    });
  });
});
