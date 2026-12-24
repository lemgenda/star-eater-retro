/**
 * The touch buttons show the state of what they fire: the ring is the charge
 * of a power, the heat left of the Nose Beam or the bullets left, and the
 * name for screen readers carries the same state. The fire and beam buttons
 * exist once the ship has the weapon.
 */
import { hasNoseBeam } from '../weapons/nose-beam.ts';
import type { World } from '../world/types.ts';
import { byId } from './dom.ts';
import { t } from './i18n.ts';
import { powerCharge } from './power-gauge.ts';
import { beamView, powerText } from './power-view.ts';

function show(button: HTMLButtonElement, name: string, status: string, text: string, charge: number): void {
  if (button.hidden) button.hidden = false;
  if (button.dataset['status'] !== status) button.dataset['status'] = status;
  const label = `${name}: ${text}`;
  if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
  const lit = charge.toFixed(2);
  if (button.style.getPropertyValue('--charge') !== lit) button.style.setProperty('--charge', lit);
}

export class TouchStatus {
  readonly #shield = byId('touch-shield', HTMLButtonElement);
  readonly #ion = byId('touch-ion', HTMLButtonElement);
  readonly #fire = byId('touch-fire', HTMLButtonElement);
  readonly #beam = byId('touch-beam', HTMLButtonElement);

  update(world: World): void {
    const { shield, ionPulse } = world.powers;
    show(this.#shield, t('touch.shield'), shield.status, powerText(shield), powerCharge(world, 'shield'));
    show(this.#ion, t('touch.ion'), ionPulse.status, powerText(ionPulse), powerCharge(world, 'ionPulse'));
    const gun = world.run.arsenal;
    if (gun.blaster) show(this.#fire, t('touch.fire'), gun.bullets > 0 ? 'ready' : 'locked', `${gun.bullets} / ${gun.capacity}`, gun.capacity > 0 ? gun.bullets / gun.capacity : 0);
    else this.#fire.hidden = true;
    if (hasNoseBeam(world)) {
      const beam = beamView(world);
      show(this.#beam, t('touch.beam'), beam.status, beam.text, 1 - beam.heat);
    } else this.#beam.hidden = true;
  }
}
