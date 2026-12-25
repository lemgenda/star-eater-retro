/**
 * Futuristic in the hangar: films of the six painted ships, and three lists
 * for the look of the weapons.
 */
import type { ProfileUpdate } from '../../../shared/accounts-contract.ts';
import { CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS, canonicalFuturisticShipDesign, DEFAULT_FUTURISTIC_SHIP_DESIGN, type CanonicalFuturisticShipDesign } from '../../../shared/ship-designs.ts';
import { isSantaShipAvailable } from '../../../shared/seasonal-ships.ts';
import { DEFAULT_WEAPON_EFFECTS, PLAYER_WEAPONS, WEAPON_EFFECTS, weaponEffectsSchema, type PlayerWeapon, type WeaponEffects } from '../../../shared/weapon-loadout.ts';
import { PLAYER_FIRE_SPRITES } from '../render/player-fire-sprites.ts';
import { byId, setText } from './dom.ts';
import type { HangarPart } from './hangar-cards.ts';
import type { HangarOutfit, OutfitContext } from './hangar-outfit.ts';
import { hangarShip } from './hangar-ships.ts';
import { t } from './i18n.ts';
import { ShipFilm } from './ship-film.ts';

interface Configuration {
  readonly design: CanonicalFuturisticShipDesign;
  readonly effects: WeaponEffects;
}

/** The effect word of each weapon in the sprite ids, and the fixed weapons of the Santa ship. */
const FIRE: Readonly<Record<PlayerWeapon, { readonly word: string; readonly santa: string }>> = {
  blaster: { word: 'shot', santa: 'player-shot-present' },
  beam: { word: 'beam', santa: 'player-beam-xmas-red' },
  ion: { word: 'burst', santa: 'player-burst-wreath' },
};

const sameLook = (a: Configuration, b: Configuration): boolean =>
  // The Santa ship ignores the chosen effects.
  a.design === b.design && (a.design === 'santa' || PLAYER_WEAPONS.every((weapon) => a.effects[weapon] === b.effects[weapon]));

export class FuturisticOutfit implements HangarOutfit {
  readonly #context: OutfitContext;
  readonly #film: ShipFilm;
  #shown: Configuration = { design: DEFAULT_FUTURISTIC_SHIP_DESIGN, effects: DEFAULT_WEAPON_EFFECTS };

  constructor(context: OutfitContext) {
    this.#context = context;
    this.#film = new ShipFilm(byId('bay-film', HTMLElement), context.calm);
    for (const weapon of PLAYER_WEAPONS) {
      const list = this.#list(weapon);
      list.addEventListener('change', () => {
        this.#shown = { ...this.#shown, effects: weaponEffectsSchema.parse({ ...this.#shown.effects, [weapon]: list.value }) };
        context.changed();
      });
    }
  }

  get held(): boolean {
    return this.#film.held;
  }

  set held(held: boolean) {
    this.#film.held = held;
  }

  get shipName(): string {
    return t(this.#shown.design === 'santa' ? 'bay.santa.name' : `ship.design.${this.#shown.design}`);
  }

  get saved(): boolean {
    return sameLook(this.#shown, this.#saved());
  }

  open(): void {
    this.#shown = this.#saved();
    this.#film.open();
    this.#showShip(0);
  }

  close(): void {
    this.#film.close();
  }

  change(direction: -1 | 1): void {
    const ships = this.#ships();
    const next = ships[(ships.indexOf(this.#shown.design) + direction + ships.length) % ships.length];
    if (next === undefined) return;
    this.#shown = { ...this.#shown, design: next };
    this.#showShip(direction);
  }

  turn(): void {
    this.#film.turn();
  }

  turnTo(part: HangarPart, arrived: () => void): void {
    this.#film.goTo(hangarShip(this.#shown.design).marks[part][2], arrived);
  }

  mark(part: HangarPart): readonly [number, number] {
    const [x, y] = hangarShip(this.#shown.design).marks[part];
    return [x, y];
  }

  /** The weapon lists: Santa has weapons of his own. */
  draw(): void {
    const santa = this.#shown.design === 'santa';
    for (const weapon of PLAYER_WEAPONS) {
      const { word, santa: fixed } = FIRE[weapon];
      const list = this.#list(weapon);
      const effect = this.#shown.effects[weapon];
      list.disabled = santa;
      if (santa) list.replaceChildren(new Option(t(`bay.santa.${weapon}`)));
      else list.replaceChildren(...WEAPON_EFFECTS[weapon].map((id) => new Option(t(`ship.effect.${id}`), id, id === effect, id === effect)));
      const url = PLAYER_FIRE_SPRITES.get(santa ? fixed : `player-${word}-${effect}`);
      byId(`bay-picture-${weapon}`, HTMLElement).style.backgroundImage = url === undefined ? 'none' : `url("${url}")`;
    }
    setText(byId('bay-note', HTMLElement), '');
  }

  update(): ProfileUpdate {
    const { design, effects } = this.#shown;
    return design === 'santa' ? { futuristicDesign: design } : { futuristicDesign: design, weaponEffects: effects };
  }

  readonly #list = (weapon: PlayerWeapon): HTMLSelectElement => byId(`bay-effect-${weapon}`, HTMLSelectElement);

  /** The ships on offer: Santa only in season. */
  #ships(): CanonicalFuturisticShipDesign[] {
    const santa = isSantaShipAvailable();
    return CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS.filter((id) => id !== 'santa' || santa);
  }

  #saved(): Configuration {
    const profile = this.#context.profile();
    const design = canonicalFuturisticShipDesign(profile?.futuristicDesign ?? null) ?? DEFAULT_FUTURISTIC_SHIP_DESIGN;
    return {
      design: this.#ships().includes(design) ? design : DEFAULT_FUTURISTIC_SHIP_DESIGN,
      effects: profile?.weaponEffects ?? DEFAULT_WEAPON_EFFECTS,
    };
  }

  #showShip(direction: -1 | 0 | 1): void {
    const ship = hangarShip(this.#shown.design);
    this.#film.show({ still: ship.still, film: ship.film, name: this.shipName }, direction);
    const { style } = byId('dlg-bay', HTMLDialogElement);
    style.setProperty('--bay-emblem', `url("${ship.emblem}")`);
    style.setProperty('--bay-parts', `url("${ship.parts}")`);
  }
}
