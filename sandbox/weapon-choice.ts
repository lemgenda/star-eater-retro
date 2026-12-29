/** The colour and the effect of each weapon, as the hangar offers them. */
import { byId, make } from '../js/modules/ui/dom.ts';
import { isCustomColour } from '../shared/ship-colours.ts';
import { PLAYER_WEAPONS, type PlayerWeapon, WEAPON_EFFECTS, type WeaponColours, type WeaponEffects, weaponEffectsSchema } from '../shared/weapon-loadout.ts';
import type { WorkbenchParts } from './workbench-config.ts';

const idOf = (kind: 'Color' | 'Effect', weapon: PlayerWeapon): string => `fire${kind}${weapon.charAt(0).toUpperCase()}${weapon.slice(1)}`;
const colourOf = (weapon: PlayerWeapon): HTMLInputElement => byId(idOf('Color', weapon), HTMLInputElement);
const effectOf = (weapon: PlayerWeapon): HTMLSelectElement => byId(idOf('Effect', weapon), HTMLSelectElement);

export class WeaponChoice {
  constructor(changed: () => void) {
    for (const weapon of PLAYER_WEAPONS) {
      const colour = colourOf(weapon);
      colour.addEventListener('input', () => {
        colour.dataset['chosen'] = 'true';
        changed();
      });
      const effect = effectOf(weapon);
      effect.replaceChildren(...WEAPON_EFFECTS[weapon].map((name) => {
        const option = make('option', name);
        option.value = name;
        return option;
      }));
      effect.addEventListener('change', changed);
    }
  }

  /** A colour not yet picked follows the decal, as in the game. */
  read(): { readonly weaponColours: WeaponColours; readonly weaponEffects: WeaponEffects } {
    const colour = (weapon: PlayerWeapon): string | null => {
      const { dataset, value } = colourOf(weapon);
      return dataset['chosen'] === 'true' ? value : null;
    };
    return {
      weaponColours: { blaster: colour('blaster'), beam: colour('beam'), ion: colour('ion') },
      weaponEffects: weaponEffectsSchema.parse({ blaster: effectOf('blaster').value, beam: effectOf('beam').value, ion: effectOf('ion').value }),
    };
  }

  /** Take the choice of a file; an effect no weapon has becomes the first one. */
  apply({ weaponColours, weaponEffects }: NonNullable<WorkbenchParts['weapons']>): void {
    for (const weapon of PLAYER_WEAPONS) {
      const colour = weaponColours[weapon]?.toLowerCase() ?? null;
      const chosen = colour !== null && isCustomColour(colour);
      colourOf(weapon).dataset['chosen'] = String(chosen);
      if (chosen) colourOf(weapon).value = colour;
      effectOf(weapon).value = WEAPON_EFFECTS[weapon].find((name) => name === weaponEffects[weapon]) ?? WEAPON_EFFECTS[weapon][0];
    }
  }
}
