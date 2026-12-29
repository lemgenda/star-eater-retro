/** The upgrades of the workbench: one slider from 1 to 10 for each, in a group for each weapon. */
import { byId, make } from '../js/modules/ui/dom.ts';
import type { WeaponSliders } from './weapon-numbers.ts';

export type UpgradeSteps = WeaponSliders & { readonly hull: number; readonly shield: number; readonly engine: number };
type UpgradeId = keyof UpgradeSteps;

const GROUPS: readonly { readonly title: string; readonly sliders: readonly (readonly [UpgradeId, string])[] }[] = [
  { title: 'Ship', sliders: [['hull', 'Structural Integrity'], ['shield', 'Shield Capacitor'], ['engine', 'Rear Jets']] },
  { title: 'StarBlaster', sliders: [['projDmg', 'Customized Projectiles'], ['projRate', 'Loading Belt'], ['projRange', 'Targeting Sensor'], ['projSpeed', 'Blaster Barrel']] },
  { title: 'Nose Beam', sliders: [['beamDmg', 'Laser Amplifier'], ['beamWidth', 'Laser Regulator'], ['beamReach', 'Focus Adjuster'], ['beamSpeed', 'Collider']] },
  { title: 'Ion Pulse', sliders: [['ionRadius', 'Pulse Generator'], ['ionSpeed', 'Frequency Modulator'], ['ionPower', 'Ionizer'], ['ionCool', 'Coolant Plasma']] },
];

/** What the page opens with. */
export const UPGRADE_DEFAULTS: UpgradeSteps = {
  hull: 10, shield: 10, engine: 10,
  projDmg: 10, projRate: 10, projRange: 1, projSpeed: 10,
  beamDmg: 10, beamWidth: 1, beamReach: 1, beamSpeed: 10,
  ionRadius: 1, ionSpeed: 10, ionPower: 10, ionCool: 10,
};

const isUpgrade = (id: string): id is UpgradeId => Object.hasOwn(UPGRADE_DEFAULTS, id);

export class UpgradeSliders {
  /** The steps now; always the same object, so the page may keep it. */
  readonly steps: Record<UpgradeId, number> = { ...UPGRADE_DEFAULTS };

  constructor(root: HTMLElement, changed: () => void) {
    root.append(...GROUPS.map((group, at) => this.#group(group, at)));
    root.addEventListener('input', ({ target }) => {
      if (!(target instanceof HTMLInputElement)) return;
      const id = target.dataset['k'] ?? '';
      if (!isUpgrade(id)) return;
      this.#set(id, Number(target.value));
      changed();
    });
  }

  /** Take the steps of a file; names the workbench does not know are left out. */
  apply(saved: Readonly<Record<string, number>>): void {
    for (const [id, step] of Object.entries(saved)) {
      if (!isUpgrade(id)) continue;
      byId(`upgrade-${id}`, HTMLInputElement).value = String(step);
      this.#set(id, step);
    }
  }

  #set(id: UpgradeId, step: number): void {
    this.steps[id] = step;
    byId(`val-${id}`, HTMLElement).textContent = String(step);
  }

  #group({ title, sliders }: (typeof GROUPS)[number], at: number): HTMLElement {
    const heading = make('h2', title);
    heading.id = `g-upgrades-${String(at)}`;
    const group = make('section', undefined, 'sb-group');
    group.setAttribute('aria-labelledby', heading.id);
    group.append(heading, ...sliders.map(([id, name]) => this.#row(id, name)));
    return group;
  }

  #row(id: UpgradeId, name: string): HTMLElement {
    const label = make('label', name);
    label.htmlFor = `upgrade-${id}`;
    const input = make('input');
    Object.assign(input, { type: 'range', id: `upgrade-${id}`, min: '1', max: '10', value: String(this.steps[id]) });
    input.dataset['k'] = id;
    const value = make('span', String(this.steps[id]), 'val');
    value.id = `val-${id}`;
    const row = make('div', undefined, 'row');
    row.append(label, input, value);
    return row;
  }
}
