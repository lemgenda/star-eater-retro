/**
 * The ship colour picker in the profile form (design Section 10, phase
 * H): radio swatches from the curated palette, a Custom option backed by
 * a free colour input, and a live preview. Retro uses one hull colour,
 * Modern uses separate hull and decal colours, and Futuristic selects a
 * fixed PNG design. A dark custom hull gets a light outline.
 */
import { can, type Profile, type ProfileUpdate } from '../../../shared/accounts-contract.ts';
import type { FuturisticShipDesign } from '../../../shared/ship-designs.ts';
import { isSantaShipAvailable } from '../../../shared/seasonal-ships.ts';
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

type ShipFields = Pick<ProfileUpdate, 'shipBase' | 'shipBaseCustom' | 'shipDecal' | 'shipDecalCustom' | 'futuristicDesign'>;

export class ShipColourPicker {
  readonly #base: Group = { swatches: byId('ship-base', HTMLElement), custom: byId('ship-base-custom', HTMLInputElement) };
  readonly #decal: Group = { swatches: byId('ship-decal', HTMLElement), custom: byId('ship-decal-custom', HTMLInputElement) };
  readonly #preview = byId('ship-preview', HTMLElement);
  readonly #design = byId('ship-futuristic-design', HTMLSelectElement);
  #mayBase = false;
  #mayDecal = false;
  #mayDesign = false;
  #initialDesign = 'hunter';

  constructor() {
    this.#preview.style.setProperty('--ship-hull-mask', `url("${hullUrl}")`);
    this.#preview.style.setProperty('--ship-decal-mask', `url("${decalUrl}")`);
    this.#design.addEventListener('change', () => {
      this.#drawPreview();
    });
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
    const style = document.body.dataset['style'] ?? 'retro';
    const retro = style === 'retro';
    const modern = style === 'modern';
    const futuristic = style === 'futuristic';
    this.#mayBase = !futuristic && can(profile.tier, 'shipBaseColour');
    this.#mayDecal = modern && can(profile.tier, 'shipDecalColour');
    this.#mayDesign = (futuristic && can(profile.tier, 'styleFuturistic')) || (modern && can(profile.tier, 'styleModern'));
    this.#visibility('ship-base-label', retro || modern);
    this.#visibility('ship-base', retro || modern);
    this.#visibility('ship-base-custom', retro || modern);
    this.#visibility('ship-decal-label', modern);
    this.#visibility('ship-decal', modern);
    this.#visibility('ship-decal-custom', modern);
    this.#visibility('ship-preview', !futuristic);
    this.#visibility('ship-outline-note', !futuristic);
    this.#visibility('ship-futuristic-design-field', this.#mayDesign);
    const santaOption = this.#design.querySelector<HTMLOptionElement>('option[value="santa"]');
    if (santaOption !== null) santaOption.disabled = !isSantaShipAvailable();
    this.#design.value = modern ? (profile.futuristicDesign === 'santa' ? 'santa' : 'hunter') : profile.futuristicDesign ?? 'hunter';
    this.#initialDesign = this.#design.value;
    for (const option of Array.from(this.#design.options)) {
      const modernOnlyOption = modern && !['hunter', 'santa'].includes(option.value);
      option.hidden = modernOnlyOption;
      option.disabled = modernOnlyOption || (option.value === 'santa' && !isSantaShipAvailable());
    }
    const standardOption = this.#design.querySelector<HTMLOptionElement>('option[value="hunter"]');
    if (standardOption !== null) standardOption.textContent = modern ? t('ship.design.standard') : t('ship.design.hunter');
    const base = profile.shipBaseCustom ?? profile.shipBase;
    const decal = profile.shipDecalCustom ?? profile.shipDecal;
    this.#fill(this.#base, 'ship-base', PALETTE.base, base ?? PALETTE.defaultBase, !this.#mayBase, false);
    this.#fill(this.#decal, 'ship-decal', PALETTE.decal, decal ?? NONE, !this.#mayDecal, true);
    setText(byId('ship-note', HTMLElement), modern ? t('ship.note') : retro ? t('ship.retroNote') : '');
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
      ...(this.#mayDesign && (document.body.dataset['style'] !== 'modern' || this.#design.value !== this.#initialDesign) && (this.#design.value !== 'santa' || isSantaShipAvailable()) ? { futuristicDesign: (document.body.dataset['style'] === 'modern' && this.#design.value === 'hunter' ? null : this.#design.value) as FuturisticShipDesign | null } : {}),
    };
  }

  #visibility(id: string, visible: boolean): void {
    const element = byId(id, HTMLElement);
    element.hidden = !visible;
    if (id.endsWith('-custom')) {
      const field = element.closest('.field');
      if (field !== null) (field as HTMLElement).hidden = !visible;
    }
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
    const style = document.body.dataset['style'] ?? 'retro';
    const shownDecal = style === 'retro' ? hull : decalHex(decal === NONE ? null : decal);
    this.#preview.style.setProperty('--ship-hull', hull);
    this.#preview.style.setProperty('--ship-decal', shownDecal ?? 'transparent');
    const outline = needsOutline(hull);
    this.#preview.classList.toggle('ship-preview-outline', outline);
    setText(byId('ship-outline-note', HTMLElement), outline ? t('ship.outline') : '');
  }
}
