/**
 * The hangar ("Pimp your Ride"). The arrows change the ship, a part button
 * turns the ship to that part and opens its information cards, and the choices
 * of the style (`hangar-outfit.ts`) change the look. Only "Select this
 * configuration" saves; closing the window drops every other change.
 */
import type { Profile, ProfileUpdate } from '../../../shared/accounts-contract.ts';
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import type { GameConfig } from '../config/game-config.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { TestShip } from '../app/test-ship.ts';
import { lentLevels } from '../endless/lent-ship.ts';
import type { ComponentLevels } from '../endless/components.ts';
import type { HangarSnapshot } from '../world/types.ts';
import { authErrorText } from './auth-dialogs.ts';
import { byId, make, setText } from './dom.ts';
import { placeBubble } from './hangar-bubble.ts';
import { growthNote, HANGAR_PARTS, hangarCards, type HangarCard, type HangarPart } from './hangar-cards.ts';
import type { HangarOutfit, OutfitMaker } from './hangar-outfit.ts';
import { t } from './i18n.ts';
import { TestShipBar } from './test-ship-bar.ts';

export interface HangarBayOptions {
  readonly config: GameConfig;
  /** Mastery and badges of the player. */
  readonly progress: () => HangarSnapshot;
  /** Levels of the ship components the player has. */
  readonly levels: () => ComponentLevels;
  readonly testShip: TestShip;
  /** A test option of the staff makes every run a practice run. */
  readonly testing: () => boolean;
  readonly profile: () => Profile | null;
  readonly save: (update: ProfileUpdate) => Promise<void>;
  /** The metallic click of the ship arrows. */
  readonly click: () => void;
  readonly calm: () => boolean;
}

const button = (id: string): HTMLButtonElement => byId(id, HTMLButtonElement);

export class HangarBay {
  readonly dialog = byId('dlg-bay', HTMLDialogElement);
  readonly #o: HangarBayOptions;
  readonly #outfits = new Map<VisualStyleId, HangarOutfit>();
  /** The outfit of the style on screen. */
  #outfit: HangarOutfit | null = null;
  readonly #select = button('bay-select');
  readonly #hold = button('bay-hold');
  readonly #bubble = byId('bay-bubble', HTMLElement);
  readonly #mark = byId('bay-mark', HTMLElement);
  readonly #parts = new Map<HangarPart, HTMLButtonElement>();
  #part: HangarPart | null = null;
  #cards: readonly HangarCard[] = [];
  #card = 0;
  #saving = false;
  readonly #testBar: TestShipBar;

  constructor(options: HangarBayOptions) {
    this.#o = options;
    this.#testBar = new TestShipBar(options.testShip, () => { this.#fillCards(); });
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
      if (this.#outfit !== null) this.#outfit.held = !this.#outfit.held;
      this.#drawHold();
    });
    this.#on('bay-close', () => { this.dialog.close(); });
    this.#select.addEventListener('click', () => {
      detach(this.#save(), 'hangar.saveRejected');
    });
    // Escape closes the information first, then the window.
    this.dialog.addEventListener('cancel', (event) => {
      if (this.#part === null) return;
      event.preventDefault();
      this.#choosePart(null);
    });
    this.dialog.addEventListener('close', () => {
      this.#part = null;
      this.#outfit?.close();
    });
    window.addEventListener('resize', () => {
      if (this.dialog.open) this.#place();
    });
  }

  /** Fill the window from the saved profile, with what the style brings; call it once the dialog is open. */
  show(style: VisualStyleId, Outfit: OutfitMaker): void {
    const outfit = this.#outfits.get(style) ?? new Outfit({
      profile: this.#o.profile,
      calm: this.#o.calm,
      changed: () => {
        this.#say('', false);
        this.#drawChoice();
      },
    });
    this.#outfits.set(style, outfit);
    this.#outfit = outfit;
    byId('bay-effects', HTMLElement).hidden = style !== 'futuristic';
    byId('bay-colours', HTMLElement).hidden = style === 'futuristic';
    this.#part = null;
    this.#say('', false);
    this.#testBar.sync();
    outfit.open();
    this.#drawShip();
    outfit.turn();
  }

  #on(id: string, action: () => void): void {
    button(id).addEventListener('click', action);
  }

  #changeShip(direction: -1 | 1): void {
    this.#o.click();
    this.#outfit?.change(direction);
    this.#say('', false);
    this.#drawShip();
    this.#choosePart(this.#part, this.#card);
  }

  #drawShip(): void {
    setText(byId('bay-ship-name', HTMLElement), this.#outfit?.shipName ?? '');
    this.#drawChoice();
    this.#drawPart();
  }

  /** Turn the ship to a part and open its cards, or with null close them and let the ship turn on. */
  #choosePart(part: HangarPart | null, card = 0): void {
    this.#part = part;
    this.#card = card;
    this.#readCards();
    this.#drawPart();
    if (part === null) {
      this.#outfit?.turn();
      return;
    }
    this.#outfit?.turnTo(part, () => {
      this.#bubble.hidden = false;
      this.#mark.hidden = false;
      this.#drawCard();
    });
  }

  #readCards(): void {
    const { config, testShip } = this.#o;
    const { level } = testShip;
    this.#cards = this.#part === null ? [] : hangarCards(config, this.#o.progress(), level === null ? this.#o.levels() : lentLevels(config, level), this.#part, level);
  }

  /** The test ship has another level: the open card shows its values. */
  #fillCards(): void {
    this.#readCards();
    this.#drawCard();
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
    const held = this.#outfit?.held ?? false;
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
    setText(byId('bay-card-counts', HTMLElement), growthNote(this.#o.config, this.#o.progress(), this.#part, this.#o.testing()));
    byId('bay-card-meter', HTMLElement).style.setProperty('--bay-share', `${card.percent.toString()}%`);
    this.#place();
  }

  #place(): void {
    const mark = this.#part === null ? null : this.#outfit?.mark(this.#part) ?? null;
    placeBubble({ frame: byId('bay-window', HTMLElement), bubble: this.#bubble, mark: this.#mark, arrow: button('bay-previous'), bar: byId('test-ship', HTMLElement) }, mark);
  }

  /** The choices of the style and the button that saves. */
  #drawChoice(): void {
    this.#outfit?.draw();
    const inUse = this.#outfit?.saved ?? true;
    this.#select.disabled = inUse || this.#saving;
    setText(this.#select, t(inUse ? 'bay.selected' : 'bay.select'));
    setText(byId('bay-in-use', HTMLElement), inUse ? t('bay.inUse') : '');
  }

  async #save(): Promise<void> {
    if (this.#outfit === null) return;
    this.#saving = true;
    this.#say('', false);
    this.#drawChoice();
    try {
      await this.#o.save(this.#outfit.update());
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
