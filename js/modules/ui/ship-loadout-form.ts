/**
 * The ship form in the hangar of Retro and Modern (design Section 10). Retro
 * has a hull colour; Modern adds the ship, the decal and the fire of each
 * weapon. Every colour is a free colour wheel. The seasonal Santa ship brings
 * its own colours and weapons. Futuristic has a hangar of its own
 * (`hangar-bay.ts`).
 */
import { can, type Profile, type ProfileUpdate } from '../../../shared/accounts-contract.ts';
import { DEFAULT_FUTURISTIC_SHIP_DESIGN, DEFAULT_MODERN_SHIP_DESIGN, MODERN_SHIP_DESIGN_IDS, type ModernShipDesign } from '../../../shared/ship-designs.ts';
import { isSantaShipAvailable } from '../../../shared/seasonal-ships.ts';
import { baseHex, decalHex, needsOutline } from '../../../shared/ship-colours.ts';
import { DEFAULT_VISUAL_STYLE, VISUAL_STYLE_IDS, type VisualStyleId } from '../../../shared/visual-styles.ts';
import {
  DEFAULT_WEAPON_COLOURS,
  DEFAULT_WEAPON_EFFECTS,
  PLAYER_WEAPONS,
  type PlayerWeapon,
  type WeaponColours,
} from '../../../shared/weapon-loadout.ts';
import hullUrl from '../../../assets/images/design/player-avatar.svg?url';
import decalUrl from '../../../assets/images/design/player-decal.svg?url';
import { detach } from '../core/detach.ts';
import { looksLikeEnemyFire } from '../render/enemy-fire-colours.ts';
import { ION_COLOUR, WEAPON_COLOUR } from '../render/ship-module-painter.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';

type ShipFields = Pick<ProfileUpdate, 'shipBase' | 'shipBaseCustom' | 'shipDecal' | 'shipDecalCustom' | 'futuristicDesign' | 'modernDesign' | 'weaponColours'>;

const OWN_FIRE: Readonly<Record<PlayerWeapon, string>> = { ...WEAPON_COLOUR, ion: ION_COLOUR };

const wheel = (id: string): HTMLInputElement => byId(id, HTMLInputElement);
const hide = (id: string, hidden: boolean): void => {
  byId(id, HTMLElement).hidden = hidden;
};
const shownStyle = (): VisualStyleId =>
  VISUAL_STYLE_IDS.find((id) => id === document.body.dataset['style']) ?? DEFAULT_VISUAL_STYLE;

export class ShipLoadoutForm {
  readonly #modernDesign = byId('ship-modern-design', HTMLSelectElement);
  readonly #hullWheel = wheel('ship-base');
  readonly #decalWheel = wheel('ship-decal');
  readonly #noDecal = wheel('ship-decal-none');
  readonly #preview = byId('ship-preview', HTMLElement);
  #style: VisualStyleId = DEFAULT_VISUAL_STYLE;
  /** Null is the default hull. */
  #hull: string | null = null;
  /** Null draws no decal. */
  #decal: string | null = null;
  #fire: WeaponColours = DEFAULT_WEAPON_COLOURS;
  /** Modern showed Santa when the form was filled. */
  #shownSanta = false;
  #modernArt: typeof import('../render/modern-ship-pictures.ts') | null = null;

  constructor() {
    this.#modernDesign.addEventListener('change', () => {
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
    this.#fillDesigns(profile.futuristicDesign === 'santa' ? 'santa' : profile.modernDesign ?? DEFAULT_MODERN_SHIP_DESIGN);
    this.#shownSanta = this.#modernDesign.value === 'santa';
    hide('ship-modern-design-field', this.#style !== 'modern');
    if (this.#style === 'modern') detach(this.#loadModernArt(), 'hangar.modernArtRejected');
    this.#draw();
  }

  /** The fields this style lets the player change. */
  update(): ShipFields {
    const hull = { shipBase: null, shipBaseCustom: this.#hull };
    if (this.#style === 'retro') return hull;
    if (this.#modernDesign.value === 'santa') return { futuristicDesign: 'santa' };
    return {
      ...hull,
      shipDecal: null,
      shipDecalCustom: this.#decal,
      weaponColours: this.#fire,
      modernDesign: this.#modernChoice(),
      // Both styles share the Santa choice; any other Futuristic design is kept.
      ...(this.#shownSanta ? { futuristicDesign: null } : {}),
    };
  }

  readonly #modernChoice = (): ModernShipDesign =>
    MODERN_SHIP_DESIGN_IDS.find((id) => id === this.#modernDesign.value) ?? DEFAULT_MODERN_SHIP_DESIGN;

  /** Offer Santa in season only, and show the saved ship when it is on offer. */
  #fillDesigns(wanted: string): void {
    const select = this.#modernDesign;
    const santa = isSantaShipAvailable();
    for (const option of select.options) {
      const offered = option.value !== 'santa' || santa;
      option.hidden = !offered;
      option.disabled = !offered;
    }
    select.value = [...select.options].some((option) => option.value === wanted && !option.disabled) ? wanted : DEFAULT_MODERN_SHIP_DESIGN;
  }

  async #loadModernArt(): Promise<void> {
    this.#modernArt ??= await import('../render/modern-ship-pictures.ts');
    if (this.#style === 'modern') this.#draw();
  }

  #draw(): void {
    const style = this.#style;
    const santa = style === 'modern' && this.#modernDesign.value === 'santa';
    hide('ship-colours', santa);
    hide('ship-decal-field', style !== 'modern');
    hide('ship-decal-none-field', style !== 'modern');
    hide('ship-weapon-colours', style !== 'modern' || santa);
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
    const outline = !santa && needsOutline(hull);
    // The Modern picture has the outline in its art.
    this.#preview.classList.toggle('ship-preview-outline', outline && this.#style === 'retro');
    setText(byId('ship-outline-note', HTMLElement), outline ? t('ship.outline') : '');
    const css = this.#preview.style;
    if (this.#style === 'modern') {
      this.#preview.dataset['art'] = 'modern';
      const pictures = this.#modernArt?.modernShipPreview({
        hull, decal: this.#decal, futuristicDesign: santa ? 'santa' : DEFAULT_FUTURISTIC_SHIP_DESIGN, modernDesign: this.#modernChoice(),
        weaponColours: this.#fire, weaponEffects: DEFAULT_WEAPON_EFFECTS,
      });
      css.setProperty('--ship-image', pictures?.map((svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`).join(', ') ?? 'none');
      return;
    }
    this.#preview.dataset['art'] = 'colours';
    css.setProperty('--ship-hull-mask', `url("${hullUrl}")`);
    css.setProperty('--ship-decal-mask', `url("${decalUrl}")`);
    css.setProperty('--ship-hull', hull);
    css.setProperty('--ship-decal', hull);
  }
}
