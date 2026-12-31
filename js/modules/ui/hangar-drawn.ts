/**
 * Modern and Retro in the hangar: the drawn ship of the game on a turning pad,
 * and colours to choose. Modern colours the hull, the decal and the fire of
 * each weapon, and offers Santa in season with colours and weapons of his own.
 * Retro colours the hull. Both share the chosen ship.
 */
import type { ProfileUpdate } from '../../../shared/accounts-contract.ts';
import { DEFAULT_FUTURISTIC_SHIP_DESIGN, DEFAULT_MODERN_SHIP_DESIGN, MODERN_SHIP_DEFAULT_COLOURS, MODERN_SHIP_DESIGN_IDS, type ModernShipDesign } from '../../../shared/ship-designs.ts';
import { isSantaShipAvailable } from '../../../shared/seasonal-ships.ts';
import { baseHex, decalHex, needsOutline } from '../../../shared/ship-colours.ts';
import { DEFAULT_WEAPON_COLOURS, DEFAULT_WEAPON_EFFECTS, PLAYER_WEAPONS, type PlayerWeapon, type WeaponColours } from '../../../shared/weapon-loadout.ts';
import type { ShipLook } from '../accounts/ship-look.ts';
import { looksLikeEnemyFire } from '../render/enemy-fire-colours.ts';
import { finishedShipSvg, shipImage, type DrawnStyle } from '../render/modern-ship-pictures.ts';
import { pixelShip } from '../render/retro-ship-pixels.ts';
import { ION_COLOUR, WEAPON_COLOUR } from '../render/ship-module-painter.ts';
import { byId, setText } from './dom.ts';
import type { HangarPart } from './hangar-cards.ts';
import type { HangarOutfit, OutfitContext } from './hangar-outfit.ts';
import { PAD, type HangarScene } from './hangar-scene.ts';
import { ModernScene } from './hangar-scene-modern.ts';
import { RetroScene } from './hangar-scene-retro.ts';
import { t } from './i18n.ts';
import { paintPartIcons } from './retro-part-icons.ts';
import { ShipTurntable } from './ship-turntable.ts';

type DrawnDesign = ModernShipDesign | 'santa';

interface Configuration {
  readonly design: DrawnDesign;
  /** Null is the default hull. */
  readonly hull: string | null;
  /** Null draws no decal. */
  readonly decal: string | null;
  readonly fire: WeaponColours;
}

const OWN_FIRE: Readonly<Record<PlayerWeapon, string>> = { ...WEAPON_COLOUR, ion: ION_COLOUR };
/** The decal wheel starts here while the ship has no decal. */
const FIRST_DECAL = '#f3f5f7';

/** Where each part is in ship space (+x the nose, +y starboard), and how far the ship turns to show it. */
const PARTS: Readonly<Record<HangarPart, { readonly at: readonly [x: number, y: number]; readonly turn: number }>> = {
  hull: { at: [0.12, 0.04], turn: -28 },
  shield: { at: [-0.04, -0.15], turn: 28 },
  engines: { at: [-0.42, 0], turn: -150 },
  blasters: { at: [-0.02, 0.22], turn: -28 },
  lasers: { at: [-0.2, 0.36], turn: -28 },
  ion: { at: [0, 0], turn: 28 },
};

const wheel = (name: string): HTMLInputElement => byId(`bay-colour-${name}`, HTMLInputElement);

class DrawnOutfit implements HangarOutfit {
  readonly #context: OutfitContext;
  readonly #style: DrawnStyle;
  readonly #scene: HangarScene;
  readonly #table: ShipTurntable;
  #shown: Configuration = { design: DEFAULT_MODERN_SHIP_DESIGN, hull: null, decal: null, fire: DEFAULT_WEAPON_COLOURS };
  /** The newest picture; an older one that loads late is dropped. */
  #picture: HTMLImageElement | null = null;

  constructor(context: OutfitContext, style: DrawnStyle, scene: HangarScene) {
    this.#context = context;
    this.#style = style;
    this.#scene = scene;
    this.#table = new ShipTurntable((angle) => { scene.turn(angle); }, context.calm);
    this.#onColour('hull', (hull) => ({ hull }));
    this.#onColour('decal', (decal) => ({ decal }));
    for (const weapon of PLAYER_WEAPONS) this.#onColour(weapon, (colour) => ({ fire: { ...this.#shown.fire, [weapon]: colour } }));
    byId('bay-no-decal', HTMLButtonElement).addEventListener('click', () => {
      if (this.#open) this.#choose({ decal: this.#shown.decal === null ? wheel('decal').value : null });
    });
  }

  get held(): boolean {
    return this.#table.held;
  }

  set held(held: boolean) {
    this.#table.held = held;
  }

  get shipName(): string {
    return t(this.#shown.design === 'santa' ? 'bay.santa.name' : `ship.design.${this.#shown.design}`);
  }

  get saved(): boolean {
    return JSON.stringify(this.#fields(this.#shown)) === JSON.stringify(this.#fields(this.#saved()));
  }

  open(): void {
    const film = byId('bay-film', HTMLElement);
    this.#scene.element.className = 'bay-ship bay-scene';
    film.replaceChildren(this.#scene.element);
    film.setAttribute('role', 'img');
    if (this.#style === 'retro') paintPartIcons();
    this.#shown = this.#saved();
    wheel('decal').value = this.#shown.decal ?? FIRST_DECAL;
    this.#table.open();
    this.#showShip();
  }

  close(): void {
    this.#table.close();
    this.#picture = null;
    this.#scene.element.remove();
  }

  change(direction: -1 | 1): void {
    const ships = this.#ships();
    const next = ships[(ships.indexOf(this.#shown.design) + direction + ships.length) % ships.length];
    if (next === undefined) return;
    this.#shown = { ...this.#shown, design: next };
    this.#showShip();
  }

  turn(): void {
    this.#table.turn();
  }

  turnTo(part: HangarPart, arrived: () => void): void {
    this.#table.goTo(this.#angle(part), arrived);
  }

  mark(part: HangarPart): readonly [number, number] {
    const [forward, starboard] = PARTS[part].at;
    const facing = ((this.#angle(part) - 90) * Math.PI) / 180;
    const { shipSize } = this.#scene;
    return [
      PAD.x + (Math.cos(facing) * forward - Math.sin(facing) * starboard) * shipSize,
      PAD.y + (Math.sin(facing) * forward + Math.cos(facing) * starboard) * shipSize,
    ];
  }

  draw(): void {
    const { design, hull, decal, fire } = this.#shown;
    const santa = design === 'santa';
    setText(byId('bay-colour-hull-name', HTMLElement), t(this.#style === 'retro' ? 'ship.base' : 'bay.part.hull'));
    wheel('hull').value = baseHex(hull);
    if (decal !== null) wheel('decal').value = decal;
    for (const weapon of PLAYER_WEAPONS) wheel(weapon).value = fire[weapon] ?? decal ?? OWN_FIRE[weapon];
    for (const input of byId('bay-colours', HTMLElement).querySelectorAll('input')) input.disabled = santa;
    const none = byId('bay-no-decal', HTMLButtonElement);
    none.disabled = santa;
    none.setAttribute('aria-pressed', String(decal === null));
    setText(byId('bay-note', HTMLElement), this.#note());
  }

  update(): ProfileUpdate {
    return this.#fields(this.#shown);
  }

  /** The window is open in this style; the colours belong to Modern and Retro alike. */
  get #open(): boolean {
    return this.#scene.element.isConnected;
  }

  #onColour(name: string, change: (colour: string) => Partial<Configuration>): void {
    const input = wheel(name);
    input.addEventListener('input', () => {
      if (this.#open) this.#choose(change(input.value.toLowerCase()));
    });
  }

  #choose(change: Partial<Configuration>): void {
    this.#shown = { ...this.#shown, ...change };
    this.#paintShip();
    this.#context.changed();
  }

  /** What a choice means for the game: Santa, a hull that needs an outline, fire like the enemy's. */
  #note(): string {
    const { design, hull, fire } = this.#shown;
    if (design === 'santa') return t('ship.santaNote');
    const near = this.#style === 'retro' ? [] : PLAYER_WEAPONS.filter((weapon) => {
      const colour = fire[weapon];
      return colour !== null && looksLikeEnemyFire(colour);
    });
    const notes = near.length === 0 ? [] : [t('ship.nearEnemy', { weapons: near.map((weapon) => t(`ship.weapon.${weapon}`)).join(', ') })];
    if (needsOutline(baseHex(hull))) notes.push(t('ship.outline'));
    return notes.join(' ');
  }

  #angle(part: HangarPart): number {
    const { step } = this.#scene;
    // Pixels are sharpest on a ship that points straight up.
    return step === 0 ? PARTS[part].turn : 0;
  }

  /** The ships on offer: Santa in Modern only, and only in season. */
  #ships(): readonly DrawnDesign[] {
    return this.#style === 'modern' && isSantaShipAvailable() ? [...MODERN_SHIP_DESIGN_IDS, 'santa'] : MODERN_SHIP_DESIGN_IDS;
  }

  #saved(): Configuration {
    const profile = this.#context.profile();
    const santa = profile?.futuristicDesign === 'santa' && this.#ships().includes('santa');
    return {
      design: santa ? 'santa' : profile?.modernDesign ?? DEFAULT_MODERN_SHIP_DESIGN,
      hull: profile?.shipBaseCustom ?? (profile?.shipBase ? baseHex(profile.shipBase) : null),
      decal: profile?.shipDecalCustom ?? decalHex(profile?.shipDecal ?? null),
      fire: profile?.weaponColours ?? DEFAULT_WEAPON_COLOURS,
    };
  }

  /** The fields this style lets the player change. */
  #fields({ design, hull, decal, fire }: Configuration): ProfileUpdate {
    if (design === 'santa') return { futuristicDesign: 'santa' };
    const ship = { modernDesign: design, shipBase: null, shipBaseCustom: hull };
    if (this.#style === 'retro') return ship;
    return {
      ...ship,
      shipDecal: null,
      shipDecalCustom: decal,
      weaponColours: fire,
      // Both styles share the Santa choice; any other Futuristic design is kept.
      ...(this.#saved().design === 'santa' ? { futuristicDesign: null } : {}),
    };
  }

  #showShip(): void {
    byId('bay-film', HTMLElement).setAttribute('aria-label', this.shipName);
    this.#paintShip();
  }

  #paintShip(): void {
    const { design, hull, decal, fire } = this.#shown;
    const modernDesign = design === 'santa' ? DEFAULT_MODERN_SHIP_DESIGN : design;
    const defaults = MODERN_SHIP_DEFAULT_COLOURS[modernDesign];
    const look: ShipLook = {
      hull: hull === null ? defaults.hull : baseHex(hull),
      decal: decal ?? defaults.decal,
      futuristicDesign: design === 'santa' ? 'santa' : DEFAULT_FUTURISTIC_SHIP_DESIGN,
      modernDesign,
      weaponColours: fire,
      weaponEffects: DEFAULT_WEAPON_EFFECTS,
    };
    const picture = shipImage(finishedShipSvg(look, this.#style));
    this.#picture = picture;
    picture.addEventListener('load', () => {
      if (picture === this.#picture) this.#scene.show(this.#style === 'retro' ? pixelShip(picture) : picture);
    });
  }
}

export class ModernOutfit extends DrawnOutfit {
  constructor(context: OutfitContext) {
    super(context, 'modern', new ModernScene());
  }
}

export class RetroOutfit extends DrawnOutfit {
  constructor(context: OutfitContext) {
    super(context, 'retro', new RetroScene());
  }
}
