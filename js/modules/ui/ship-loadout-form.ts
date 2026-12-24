/**
 * The ship form in the hangar (design Section 10). Retro has a hull colour,
 * Modern adds the decal and the fire of each weapon, and Futuristic chooses a
 * prepared ship and an effect for each weapon. Every colour is a free colour
 * wheel. The seasonal Santa ship brings its own colours and weapons.
 */
import { can, type Profile, type ProfileUpdate } from '../../../shared/accounts-contract.ts';
import { FUTURISTIC_SHIP_DESIGN_IDS, type FuturisticShipDesign } from '../../../shared/ship-designs.ts';
import { isSantaShipAvailable } from '../../../shared/seasonal-ships.ts';
import { baseHex, decalHex, needsOutline } from '../../../shared/ship-colours.ts';
import { DEFAULT_VISUAL_STYLE, VISUAL_STYLE_IDS, type VisualStyleId } from '../../../shared/visual-styles.ts';
import {
  DEFAULT_WEAPON_COLOURS,
  DEFAULT_WEAPON_EFFECTS,
  PLAYER_WEAPONS,
  weaponEffectsSchema,
  type PlayerWeapon,
  type WeaponColours,
} from '../../../shared/weapon-loadout.ts';
import hullUrl from '../../../assets/images/design/player-avatar.svg?url';
import decalUrl from '../../../assets/images/design/player-decal.svg?url';
import santaUrl from '../../../assets/images/styles/modern/ships/santa.svg?url';
import { looksLikeEnemyFire } from '../render/enemy-fire-colours.ts';
import { shipSheetUrl } from '../render/futuristic-ship-sheets.ts';
import { ION_COLOUR, WEAPON_COLOUR } from '../render/ship-module-painter.ts';
import { byId, setText } from './dom.ts';
import { EffectChoice } from './effect-choice.ts';
import { t } from './i18n.ts';

type ShipFields = Pick<ProfileUpdate, 'shipBase' | 'shipBaseCustom' | 'shipDecal' | 'shipDecalCustom' | 'futuristicDesign' | 'weaponColours' | 'weaponEffects'>;

const OWN_FIRE: Readonly<Record<PlayerWeapon, string>> = { ...WEAPON_COLOUR, ion: ION_COLOUR };
/** The ship every style starts with; Modern has this one and Santa. */
const STANDARD: FuturisticShipDesign = 'hunter';

const wheel = (id: string): HTMLInputElement => byId(id, HTMLInputElement);
const hide = (id: string, hidden: boolean): void => {
  byId(id, HTMLElement).hidden = hidden;
};
const shownStyle = (): VisualStyleId =>
  VISUAL_STYLE_IDS.find((id) => id === document.body.dataset['style']) ?? DEFAULT_VISUAL_STYLE;

export class ShipLoadoutForm {
  readonly #design = byId('ship-futuristic-design', HTMLSelectElement);
  readonly #hullWheel = wheel('ship-base');
  readonly #decalWheel = wheel('ship-decal');
  readonly #noDecal = wheel('ship-decal-none');
  readonly #preview = byId('ship-preview', HTMLElement);
  readonly #effects = { blaster: new EffectChoice('blaster'), beam: new EffectChoice('beam'), ion: new EffectChoice('ion') };
  #style: VisualStyleId = DEFAULT_VISUAL_STYLE;
  /** Null is the default hull. */
  #hull: string | null = null;
  /** Null draws no decal. */
  #decal: string | null = null;
  #fire: WeaponColours = DEFAULT_WEAPON_COLOURS;
  #shownDesign: string = STANDARD;

  constructor() {
    this.#design.addEventListener('change', () => {
      this.#draw();
    });
    this.#hullWheel.addEventListener('input', () => {
      this.#hull = this.#hullWheel.value.toLowerCase();
      this.#draw();
    });
    this.#decalWheel.addEventListener('input', () => {
      this.#decal = this.#decalWheel.value.toLowerCase();
      this.#draw();
    });
    this.#noDecal.addEventListener('change', () => {
      this.#decal = this.#noDecal.checked ? null : this.#decalWheel.value.toLowerCase();
      this.#draw();
    });
    for (const weapon of PLAYER_WEAPONS) {
      const input = wheel(`ship-fire-${weapon}`);
      input.addEventListener('input', () => {
        this.#fire = { ...this.#fire, [weapon]: input.value.toLowerCase() };
        this.#draw();
      });
    }
  }

  /** Fill the form from the profile, for the style on screen; signed out, an invitation shows instead. */
  show(profile: Profile | null): void {
    const editable = profile !== null && can(profile.tier, 'shipBaseColour');
    hide('hangar-form', !editable);
    hide('hangar-signin', editable);
    if (!editable) return;
    this.#style = shownStyle();
    this.#hull = profile.shipBaseCustom ?? (profile.shipBase === null ? null : baseHex(profile.shipBase));
    this.#decal = profile.shipDecalCustom ?? decalHex(profile.shipDecal);
    this.#fire = profile.weaponColours ?? DEFAULT_WEAPON_COLOURS;
    this.#decalWheel.value = this.#decal ?? '#f3f5f7';
    this.#fillDesigns(profile.futuristicDesign);
    if (this.#style === 'futuristic') {
      const effects = profile.weaponEffects ?? DEFAULT_WEAPON_EFFECTS;
      for (const weapon of PLAYER_WEAPONS) this.#effects[weapon].show(effects[weapon]);
    }
    this.#draw();
  }

  /** The fields this style lets the player change. */
  update(): ShipFields {
    const design = FUTURISTIC_SHIP_DESIGN_IDS.find((id) => id === this.#design.value) ?? STANDARD;
    if (this.#style === 'futuristic') {
      if (design === 'santa') return { futuristicDesign: design };
      const effects = Object.fromEntries(PLAYER_WEAPONS.map((weapon) => [weapon, this.#effects[weapon].value]));
      return { futuristicDesign: design, weaponEffects: weaponEffectsSchema.parse(effects) };
    }
    const hull = { shipBase: null, shipBaseCustom: this.#hull };
    if (this.#style === 'retro') return hull;
    // Modern knows two ships only; an untouched choice keeps the Futuristic design saved in the profile.
    const changed = design === this.#shownDesign ? {} : { futuristicDesign: design === 'santa' ? design : null };
    return design === 'santa' ? changed : { ...hull, shipDecal: null, shipDecalCustom: this.#decal, weaponColours: this.#fire, ...changed };
  }

  #fillDesigns(saved: FuturisticShipDesign | null): void {
    const modern = this.#style === 'modern';
    const santa = isSantaShipAvailable();
    for (const option of this.#design.options) {
      const offered = option.value === 'santa' ? santa : !modern || option.value === STANDARD;
      option.hidden = !offered;
      option.disabled = !offered;
      if (option.value === STANDARD) setText(option, t(modern ? 'ship.design.standard' : 'ship.design.hunter'));
    }
    const wanted = saved ?? STANDARD;
    const offered = [...this.#design.options].some((option) => option.value === wanted && !option.disabled);
    this.#design.value = offered ? wanted : STANDARD;
    this.#shownDesign = this.#design.value;
    hide('ship-futuristic-design-field', this.#style === 'retro' || (modern && !santa));
  }

  #draw(): void {
    const style = this.#style;
    const santa = style !== 'retro' && this.#design.value === 'santa';
    hide('ship-colours', style === 'futuristic' || santa);
    hide('ship-decal-field', style !== 'modern');
    hide('ship-decal-none-field', style !== 'modern');
    hide('ship-weapon-colours', style !== 'modern' || santa);
    hide('ship-weapon-effects', style !== 'futuristic' || santa);
    hide('ship-santa-note', !santa);
    const hull = baseHex(this.#hull);
    this.#hullWheel.value = hull;
    this.#noDecal.checked = this.#decal === null;
    if (this.#decal !== null) this.#decalWheel.value = this.#decal;
    for (const weapon of PLAYER_WEAPONS) wheel(`ship-fire-${weapon}`).value = this.#fire[weapon] ?? this.#decal ?? OWN_FIRE[weapon];
    const close = PLAYER_WEAPONS.filter((weapon) => {
      const colour = this.#fire[weapon];
      return colour !== null && looksLikeEnemyFire(colour);
    });
    setText(
      byId('ship-fire-note', HTMLElement),
      close.length === 0 ? '' : t('ship.nearEnemy', { weapons: close.map((weapon) => t(`ship.weapon.${weapon}`)).join(', ') }),
    );
    this.#drawPreview(hull, santa);
  }

  #drawPreview(hull: string, santa: boolean): void {
    const outline = this.#style !== 'futuristic' && !santa && needsOutline(hull);
    this.#preview.classList.toggle('ship-preview-outline', outline);
    setText(byId('ship-outline-note', HTMLElement), outline ? t('ship.outline') : '');
    const design = FUTURISTIC_SHIP_DESIGN_IDS.find((id) => id === this.#design.value) ?? STANDARD;
    const image = this.#style === 'futuristic' ? shipSheetUrl(design) : santa ? santaUrl : null;
    this.#preview.dataset['art'] = image === null ? 'colours' : this.#style !== 'futuristic' ? 'image' : santa ? 'santa-sheet' : 'sheet';
    const css = this.#preview.style;
    css.setProperty('--ship-image', image === null ? 'none' : `url("${image}")`);
    css.setProperty('--ship-hull-mask', `url("${hullUrl}")`);
    css.setProperty('--ship-decal-mask', `url("${decalUrl}")`);
    css.setProperty('--ship-hull', hull);
    css.setProperty('--ship-decal', this.#style === 'retro' ? hull : (this.#decal ?? 'transparent'));
  }
}
