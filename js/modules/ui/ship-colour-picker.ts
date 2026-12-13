/**
 * The ship colour picker in the profile form (design Section 10, phase
 * H): radio swatches from the curated palette, a Custom option backed by
 * a free colour input, and a live preview. Pilots pick the base colour;
 * Aces also pick the decal colour. A custom hull too dark for the arena
 * is drawn with a light outline, and the form says so.
 */
import { can, type Profile, type ProfileUpdate } from '../../../shared/accounts-contract.ts';
import { baseHex, decalHex, isCustomColour, needsOutline, PALETTE } from '../../../shared/ship-colours.ts';
import hullUrl from '../../../assets/images/design/player-avatar.svg?url';
import decalUrl from '../../../assets/images/design/player-decal.svg?url';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
import type { StringKey } from './strings-en.ts';

const NONE = '';
const CUSTOM = 'custom';
const colourName = (id: string): string => t(`ship.colour.${id}` as StringKey);

/** One colour group: its radio swatches and its free colour input. */
interface Group {
  readonly swatches: HTMLElement;
  readonly custom: HTMLInputElement;
}

type ShipFields = Pick<ProfileUpdate, 'shipBase' | 'shipBaseCustom' | 'shipDecal' | 'shipDecalCustom'>;

export class ShipColourPicker {
  readonly #base: Group = { swatches: byId('ship-base', HTMLElement), custom: byId('ship-base-custom', HTMLInputElement) };
  readonly #decal: Group = { swatches: byId('ship-decal', HTMLElement), custom: byId('ship-decal-custom', HTMLInputElement) };
  readonly #preview = byId('ship-preview', HTMLElement);
  #mayBase = false;
  #mayDecal = false;

  constructor() {
    this.#preview.style.setProperty('--ship-hull-mask', `url("${hullUrl}")`);
    this.#preview.style.setProperty('--ship-decal-mask', `url("${decalUrl}")`);
    for (const group of [this.#base, this.#decal]) {
      group.swatches.addEventListener('change', () => {
        this.#drawPreview();
      });
      // Picking a free colour chooses the Custom swatch of its group.
      group.custom.addEventListener('input', () => {
        const radio = group.swatches.querySelector<HTMLInputElement>(`input[value="${CUSTOM}"]`);
        if (radio !== null) radio.checked = true;
        this.#drawPreview();
      });
    }
  }

  /** Draw the swatches for the profile's tier and choice. */
  show(profile: Profile): void {
    this.#mayBase = can(profile.tier, 'shipBaseColour');
    this.#mayDecal = can(profile.tier, 'shipDecalColour');
    const base = profile.shipBaseCustom ?? profile.shipBase;
    const decal = profile.shipDecalCustom ?? profile.shipDecal;
    this.#fill(this.#base, 'ship-base', PALETTE.base, base ?? PALETTE.defaultBase, !this.#mayBase, false);
    this.#fill(this.#decal, 'ship-decal', PALETTE.decal, decal ?? NONE, !this.#mayDecal, true);
    setText(byId('ship-note', HTMLElement), this.#mayDecal ? t('ship.note') : t('ship.decalLocked'));
    this.#drawPreview();
  }

  /** The colour fields of a profile update, only those this tier may change. */
  update(): ShipFields {
    const base = this.#value(this.#base);
    const decal = this.#value(this.#decal);
    const baseCustom = isCustomColour(base);
    const decalCustom = isCustomColour(decal);
    return {
      ...(this.#mayBase
        ? {
            shipBase: baseCustom || base === PALETTE.defaultBase || base === NONE ? null : base,
            shipBaseCustom: baseCustom ? base : null,
          }
        : {}),
      ...(this.#mayDecal
        ? { shipDecal: decalCustom || decal === NONE ? null : decal, shipDecalCustom: decalCustom ? decal : null }
        : {}),
    };
  }

  #fill(
    group: Group,
    name: string,
    colours: readonly { id: string; hex: string }[],
    chosen: string,
    disabled: boolean,
    withNone: boolean,
  ): void {
    const custom = isCustomColour(chosen);
    if (custom) group.custom.value = chosen;
    group.custom.disabled = disabled;
    const options = [
      ...(withNone ? [{ id: NONE, hex: '' }] : []),
      ...colours,
      { id: CUSTOM, hex: '' },
    ];
    group.swatches.replaceChildren(
      ...options.map((c) => {
        const label = document.createElement('label');
        label.className = 'swatch';
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = name;
        radio.value = c.id;
        radio.checked = c.id === CUSTOM ? custom : c.id === chosen;
        radio.disabled = disabled;
        const chip = document.createElement('span');
        chip.className = this.#chipClass(c.id);
        if (c.hex !== '') chip.style.setProperty('--swatch', c.hex);
        chip.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.textContent = this.#chipName(c.id);
        label.append(radio, chip, text);
        return label;
      }),
    );
  }

  #chipClass(id: string): string {
    if (id === NONE) return 'swatch-chip swatch-none';
    if (id === CUSTOM) return 'swatch-chip swatch-custom';
    return 'swatch-chip';
  }

  #chipName(id: string): string {
    if (id === NONE) return t('ship.none');
    if (id === CUSTOM) return t('ship.custom');
    return colourName(id);
  }

  /** The group's choice: a palette id, NONE, or the custom `#rrggbb` colour. */
  #value(group: Group): string {
    const chosen = group.swatches.querySelector<HTMLInputElement>('input:checked')?.value ?? NONE;
    return chosen === CUSTOM ? group.custom.value.toLowerCase() : chosen;
  }

  #drawPreview(): void {
    const base = this.#value(this.#base);
    const decal = this.#value(this.#decal);
    const hull = baseHex(base === NONE ? null : base);
    this.#preview.style.setProperty('--ship-hull', hull);
    this.#preview.style.setProperty('--ship-decal', decalHex(decal === NONE ? null : decal) ?? 'transparent');
    const outline = needsOutline(hull);
    this.#preview.classList.toggle('ship-preview-outline', outline);
    setText(byId('ship-outline-note', HTMLElement), outline ? t('ship.outline') : '');
  }
}
