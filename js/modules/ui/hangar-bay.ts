/**
 * The hangar of Futuristic ("Pimp your Ride"). The arrows change the ship, a
 * part button turns the ship to that part and opens its information cards, and
 * three lists choose the look of the weapons. Only "Select this configuration"
 * saves; closing the window drops every other change.
 */
import type { Profile, ProfileUpdate } from '../../../shared/accounts-contract.ts';
import { CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS, canonicalFuturisticShipDesign, DEFAULT_FUTURISTIC_SHIP_DESIGN, type CanonicalFuturisticShipDesign } from '../../../shared/ship-designs.ts';
import { isSantaShipAvailable } from '../../../shared/seasonal-ships.ts';
import { DEFAULT_WEAPON_EFFECTS, PLAYER_WEAPONS, WEAPON_EFFECTS, weaponEffectsSchema, type PlayerWeapon, type WeaponEffects } from '../../../shared/weapon-loadout.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import type { GameConfig } from '../config/game-config.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { ComponentLevels } from '../endless/components.ts';
import { PLAYER_FIRE_SPRITES } from '../render/player-fire-sprites.ts';
import type { HangarSnapshot } from '../world/types.ts';
import { authErrorText } from './auth-dialogs.ts';
import { byId, make, setText } from './dom.ts';
import { placeBubble } from './hangar-bubble.ts';
import { HANGAR_PARTS, hangarCards, type HangarCard, type HangarPart } from './hangar-cards.ts';
import { hangarShip } from './hangar-ships.ts';
import { t } from './i18n.ts';
import { ShipFilm } from './ship-film.ts';

export interface HangarBayOptions {
  readonly config: GameConfig;
  /** Mastery and badges of the current Survival run. */
  readonly progress: () => HangarSnapshot;
  /** Component levels of the current Survival run. */
  readonly levels: () => ComponentLevels;
  readonly profile: () => Profile | null;
  readonly save: (update: ProfileUpdate) => Promise<void>;
  /** The metallic click of the ship arrows. */
  readonly click: () => void;
  readonly calm: () => boolean;
  /** The player's `landscapeLock` setting: without it the window never asks to turn the phone. */
  readonly wantsLandscape: () => boolean;
}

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

const button = (id: string): HTMLButtonElement => byId(id, HTMLButtonElement);
const sameLook = (a: Configuration, b: Configuration): boolean =>
  // The Santa ship ignores the chosen effects.
  a.design === b.design && (a.design === 'santa' || PLAYER_WEAPONS.every((weapon) => a.effects[weapon] === b.effects[weapon]));

export class HangarBay {
  readonly dialog = byId('dlg-bay', HTMLDialogElement);
  readonly #o: HangarBayOptions;
  readonly #film: ShipFilm;
  readonly #select = button('bay-select');
  readonly #hold = button('bay-hold');
  readonly #bubble = byId('bay-bubble', HTMLElement);
  readonly #mark = byId('bay-mark', HTMLElement);
  readonly #parts = new Map<HangarPart, HTMLButtonElement>();
  #shown: Configuration = { design: DEFAULT_FUTURISTIC_SHIP_DESIGN, effects: DEFAULT_WEAPON_EFFECTS };
  #part: HangarPart | null = null;
  #cards: readonly HangarCard[] = [];
  #card = 0;
  #saving = false;

  constructor(options: HangarBayOptions) {
    this.#o = options;
    this.#film = new ShipFilm(byId('bay-film', HTMLElement), options.calm);
    for (const part of HANGAR_PARTS) {
      const control = button(`bay-part-${part}`);
      this.#parts.set(part, control);
      control.addEventListener('click', () => {
        this.#choosePart(this.#part === part ? null : part);
      });
    }
    this.#on('bay-previous', () => { this.#changeShip(-1); });
    this.#on('bay-next', () => { this.#changeShip(1); });
    this.#on('bay-card-previous', () => { this.#turnCard(-1); });
    this.#on('bay-card-next', () => { this.#turnCard(1); });
    this.#on('bay-hold', () => {
      this.#film.held = !this.#film.held;
      this.#drawHold();
    });
    this.#on('bay-stay', () => {
      this.#keepUpright(true);
      this.#place();
    });
    for (const id of ['bay-close', 'bay-turn-close']) this.#on(id, () => { this.dialog.close(); });
    this.#select.addEventListener('click', () => {
      detach(this.#save(), 'hangar.saveRejected');
    });
    for (const weapon of PLAYER_WEAPONS) {
      const list = this.#list(weapon);
      list.addEventListener('change', () => {
        this.#shown = { ...this.#shown, effects: weaponEffectsSchema.parse({ ...this.#shown.effects, [weapon]: list.value }) };
        this.#say('', false);
        this.#drawChoice();
      });
    }
    // Escape closes the information first, then the window.
    this.dialog.addEventListener('cancel', (event) => {
      if (this.#part === null) return;
      event.preventDefault();
      this.#choosePart(null);
    });
    this.dialog.addEventListener('close', () => {
      this.#part = null;
      this.#film.close();
    });
    window.addEventListener('resize', () => {
      if (this.dialog.open) this.#place();
    });
  }

  /** Fill the window from the saved profile; call it once the dialog is open. */
  show(): void {
    this.#shown = this.#saved();
    this.#part = null;
    this.#keepUpright(!this.#o.wantsLandscape());
    this.#say('', false);
    this.#film.open();
    this.#showShip(0);
    this.#film.turn();
  }

  #on(id: string, action: () => void): void {
    button(id).addEventListener('click', action);
  }

  readonly #list = (weapon: PlayerWeapon): HTMLSelectElement => byId(`bay-effect-${weapon}`, HTMLSelectElement);

  #keepUpright(upright: boolean): void {
    this.dialog.toggleAttribute('data-upright', upright);
  }

  /** The ships on offer: Santa only in season. */
  #ships(): CanonicalFuturisticShipDesign[] {
    const santa = isSantaShipAvailable();
    return CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS.filter((id) => id !== 'santa' || santa);
  }

  #saved(): Configuration {
    const profile = this.#o.profile();
    const design = canonicalFuturisticShipDesign(profile?.futuristicDesign ?? null) ?? DEFAULT_FUTURISTIC_SHIP_DESIGN;
    return {
      design: this.#ships().includes(design) ? design : DEFAULT_FUTURISTIC_SHIP_DESIGN,
      effects: profile?.weaponEffects ?? DEFAULT_WEAPON_EFFECTS,
    };
  }

  readonly #shipName = (): string => t(this.#shown.design === 'santa' ? 'bay.santa.name' : `ship.design.${this.#shown.design}`);

  #changeShip(direction: -1 | 1): void {
    this.#o.click();
    const ships = this.#ships();
    const next = ships[(ships.indexOf(this.#shown.design) + direction + ships.length) % ships.length];
    if (next === undefined) return;
    this.#shown = { ...this.#shown, design: next };
    this.#say('', false);
    this.#showShip(direction);
    this.#choosePart(this.#part, this.#card);
  }

  #showShip(direction: -1 | 0 | 1): void {
    const ship = hangarShip(this.#shown.design);
    this.#film.show({ still: ship.still, film: ship.film, name: this.#shipName() }, direction);
    this.dialog.style.setProperty('--bay-emblem', `url("${ship.emblem}")`);
    this.dialog.style.setProperty('--bay-parts', `url("${ship.parts}")`);
    setText(byId('bay-ship-name', HTMLElement), this.#shipName());
    this.#drawChoice();
    this.#drawPart();
  }

  /** Turn the ship to a part and open its cards, or with null close them and let the ship turn on. */
  #choosePart(part: HangarPart | null, card = 0): void {
    this.#part = part;
    this.#card = card;
    this.#cards = part === null ? [] : hangarCards(this.#o.config, this.#o.progress(), this.#o.levels(), part);
    this.#drawPart();
    if (part === null) {
      this.#film.turn();
      return;
    }
    this.#film.goTo(hangarShip(this.#shown.design).marks[part][2], () => {
      this.#bubble.hidden = false;
      this.#mark.hidden = false;
      this.#drawCard();
    });
  }

  #turnCard(step: -1 | 1): void {
    this.#card = (this.#card + step + this.#cards.length) % this.#cards.length;
    this.#drawCard();
  }

  /** The buttons for the open part; the bubble waits until the ship has turned. */
  #drawPart(): void {
    for (const [part, control] of this.#parts) control.setAttribute('aria-pressed', String(part === this.#part));
    this.#bubble.hidden = true;
    this.#mark.hidden = true;
    this.#hold.hidden = this.#part !== null;
    this.#drawHold();
    this.#place();
  }

  #drawHold(): void {
    const { held } = this.#film;
    this.#hold.dataset['held'] = String(held);
    this.#hold.setAttribute('aria-label', t(held ? 'bay.move' : 'bay.pause'));
    this.#hold.title = t(held ? 'bay.move' : 'bay.pause');
  }

  #drawCard(): void {
    const card = this.#cards[this.#card];
    if (card === undefined || this.#part === null) return;
    const count = this.#cards.length;
    setText(byId('bay-card-part', HTMLElement), t(`bay.part.${this.#part}`));
    setText(byId('bay-card-count', HTMLElement), `${(this.#card + 1).toString()} / ${count.toString()}`);
    setText(byId('bay-card-title', HTMLElement), card.title);
    byId('bay-card-rows', HTMLElement).replaceChildren(
      ...card.rows.map((row) => {
        const line = make('div');
        line.append(make('dt', row.label), make('dd', row.value, row.earned === true ? 'badge-earned' : undefined));
        return line;
      }),
    );
    byId('bay-card-meter', HTMLElement).style.setProperty('--bay-share', `${card.percent.toString()}%`);
    this.#place();
  }

  #place(): void {
    const mark = this.#part === null ? null : hangarShip(this.#shown.design).marks[this.#part];
    placeBubble({ frame: byId('bay-window', HTMLElement), bubble: this.#bubble, mark: this.#mark, arrow: button('bay-previous') }, mark);
  }

  /** The weapon lists and the button that saves. */
  #drawChoice(): void {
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
    const inUse = sameLook(this.#shown, this.#saved());
    this.#select.disabled = inUse || this.#saving;
    setText(this.#select, t(inUse ? 'bay.selected' : 'bay.select'));
    setText(byId('bay-in-use', HTMLElement), inUse ? t('bay.inUse') : '');
  }

  async #save(): Promise<void> {
    const { design, effects } = this.#shown;
    this.#saving = true;
    this.#say('', false);
    this.#drawChoice();
    try {
      await this.#o.save(design === 'santa' ? { futuristicDesign: design } : { futuristicDesign: design, weaponEffects: effects });
      this.#o.click();
      this.#say(t('ship.saved'), true);
    } catch (error) {
      if (!(error instanceof AccountsError)) logger.error('hangar.saveFailed', errorContext(error));
      this.#say(authErrorText(error), false);
    } finally {
      this.#saving = false;
      this.#drawChoice();
    }
  }

  #say(text: string, ok: boolean): void {
    const message = byId('bay-message', HTMLElement);
    message.classList.toggle('visually-hidden', ok);
    setText(message, text);
  }
}
