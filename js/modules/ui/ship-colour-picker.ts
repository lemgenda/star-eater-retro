/**
 * The ship colour picker in the profile form (design Section 10, phase
 * H): radio swatches from the curated palette and a live preview. Pilots
 * pick the base colour; Aces also pick the decal colour.
 */
import { can, type Profile, type ProfileUpdate } from '../../../shared/accounts-contract.ts';
import { baseHex, decalHex, PALETTE } from '../../../shared/ship-colours.ts';
import hullUrl from '../../../assets/images/design/player-avatar.svg?url';
import decalUrl from '../../../assets/images/design/player-decal.svg?url';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
import type { StringKey } from './strings-en.ts';

const NONE = '';
const colourName = (id: string): string => t(`ship.colour.${id}` as StringKey);

export class ShipColourPicker {
  readonly #base = byId('ship-base', HTMLElement);
  readonly #decal = byId('ship-decal', HTMLElement);
  readonly #preview = byId('ship-preview', HTMLElement);
  #mayBase = false;
  #mayDecal = false;

  constructor() {
    this.#preview.style.setProperty('--ship-hull-mask', `url("${hullUrl}")`);
    this.#preview.style.setProperty('--ship-decal-mask', `url("${decalUrl}")`);
    for (const group of [this.#base, this.#decal]) {
      group.addEventListener('change', () => {
        this.#drawPreview();
      });
    }
  }

  /** Draw the swatches for the profile's tier and choice. */
  show(profile: Profile): void {
    this.#mayBase = can(profile.tier, 'shipBaseColour');
    this.#mayDecal = can(profile.tier, 'shipDecalColour');
    this.#fill(this.#base, 'ship-base', PALETTE.base, profile.shipBase ?? PALETTE.defaultBase, !this.#mayBase, false);
    this.#fill(this.#decal, 'ship-decal', PALETTE.decal, profile.shipDecal ?? NONE, !this.#mayDecal, true);
    setText(byId('ship-note', HTMLElement), this.#mayDecal ? t('ship.note') : t('ship.decalLocked'));
    this.#drawPreview();
  }

  /** The colour fields of a profile update, only those this tier may change. */
  update(): Pick<ProfileUpdate, 'shipBase' | 'shipDecal'> {
    const base = this.#chosen(this.#base);
    const decal = this.#chosen(this.#decal);
    return {
      ...(this.#mayBase ? { shipBase: base === PALETTE.defaultBase || base === NONE ? null : base } : {}),
      ...(this.#mayDecal ? { shipDecal: decal === NONE ? null : decal } : {}),
    };
  }

  #fill(
    group: HTMLElement,
    name: string,
    colours: readonly { id: string; hex: string }[],
    chosen: string,
    disabled: boolean,
    withNone: boolean,
  ): void {
    const options = [...(withNone ? [{ id: NONE, hex: '' }] : []), ...colours];
    group.replaceChildren(
      ...options.map((c) => {
        const label = document.createElement('label');
        label.className = 'swatch';
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = name;
        radio.value = c.id;
        radio.checked = c.id === chosen;
        radio.disabled = disabled;
        const chip = document.createElement('span');
        chip.className = c.id === NONE ? 'swatch-chip swatch-none' : 'swatch-chip';
        if (c.id !== NONE) chip.style.setProperty('--swatch', c.hex);
        chip.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.textContent = c.id === NONE ? t('ship.none') : colourName(c.id);
        label.append(radio, chip, text);
        return label;
      }),
    );
  }

  #chosen(group: HTMLElement): string {
    return group.querySelector<HTMLInputElement>('input:checked')?.value ?? NONE;
  }

  #drawPreview(): void {
    const base = this.#chosen(this.#base);
    const decal = this.#chosen(this.#decal);
    this.#preview.style.setProperty('--ship-hull', baseHex(base === NONE ? null : base));
    const decalColour = decalHex(decal === NONE ? null : decal);
    this.#preview.style.setProperty('--ship-decal', decalColour ?? 'transparent');
  }
}
