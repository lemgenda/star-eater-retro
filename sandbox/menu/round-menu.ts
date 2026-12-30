/**
 * The menu of the sandbox, in the look of the style on show: a hub in the corner
 * that opens a ring with the four pages; a page opens the fan with its parts. A
 * part on show shrinks the open menu into the corner, where one press brings it
 * back. A page without a style of its own takes the last one seen.
 */
import { errorContext, logger } from '../../js/modules/core/logger.ts';
import { VISUAL_STYLE_IDS, type VisualStyleId } from '../../shared/visual-styles.ts';
import { element } from '../elements.ts';
import { MenuBand, type BandItem } from './menu-band.ts';
import { BANDS, BOX, fanSegments, menuPlace, type MenuState } from './menu-geometry.ts';
import { MenuHub } from './menu-hub.ts';
import { MENU_PAGES, pageIndex, partsOf, type MenuPageId } from './menu-pages.ts';

const LOOK_KEY = 'star-eater-sandbox-look-v1';
const QUARTER = 90;
/** From eleven parts on, the segments of the fan are narrower. */
const WIDE_PARTS = 10;
const HUB_NAMES: Readonly<Record<MenuState, string>> = { closed: 'Open the menu', open: 'Close the menu', mini: 'Open the menu' };

export class RoundMenu {
  readonly #page: number;
  readonly #store: Storage;
  readonly #pick: (part: string) => void;
  readonly #host = element('nav', 'sb-menu');
  readonly #box = element('div', 'menu-box');
  readonly #hub = new MenuHub(() => {
    this.#pressHub();
  });
  readonly #layers = { ring: element('div', 'menu-layer'), fan: element('div', 'menu-layer') };
  readonly #ring: MenuBand;
  readonly #fan: MenuBand;
  #look: VisualStyleId;
  #state: MenuState = 'closed';
  /** The page whose parts stand in the fan. */
  #open: number | null = null;
  #part: string | null = null;

  /** `pick` hears of a part of this page the user picks; the parts of the others are links. */
  constructor(page: MenuPageId, store: Storage, pick: (part: string) => void) {
    this.#page = pageIndex(page);
    this.#store = store;
    this.#pick = pick;
    this.#look = VISUAL_STYLE_IDS.find((id) => id === store.getItem(LOOK_KEY)) ?? 'futuristic';
    this.#ring = new MenuBand({
      host: this.#layers.ring, band: BANDS.ring, iconSize: 16, large: true, plate: () => 'ring',
      pick: (at, _event, touch) => {
        this.#openPage(at, touch);
      },
    });
    this.#fan = new MenuBand({
      host: this.#layers.fan, band: BANDS.fan, iconSize: 14, large: false,
      plate: ({ width }) => (width < QUARTER / 2 && this.#parts().length > WIDE_PARTS ? 'narrow' : 'wide'),
      pick: (at, event) => {
        this.#pickPart(at, event);
      },
    });

    this.#host.setAttribute('aria-label', 'Sandbox');
    const shade = element('div', 'menu-shade');
    shade.addEventListener('click', () => {
      this.#back();
    });
    this.#box.append(this.#hub.button, this.#layers.ring, this.#layers.fan, this.#hub.face);
    this.#host.append(shade, this.#box);
    // The arrow keys fly the ship only outside the menu.
    this.#host.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') event.stopPropagation();
    });
    window.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || this.#state !== 'open') return;
      this.#back();
      this.#hub.button.focus();
    });
    window.addEventListener('resize', () => {
      this.#draw();
      this.#place();
    });
    document.body.prepend(this.#host);
    this.#set('closed');
  }

  get look(): VisualStyleId {
    return this.#look;
  }

  /** Another style came on show. */
  show(look: VisualStyleId): void {
    if (look !== this.#look) {
      this.#look = look;
      this.#draw();
    }
    try {
      this.#store.setItem(LOOK_KEY, look);
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      logger.warning('sandbox.lookNotSaved', errorContext(error));
    }
  }

  /** The part of this page that is on show now. */
  mark(part: string): void {
    this.#part = part;
    this.#set('mini');
  }

  #pressHub(): void {
    if (this.#state === 'open') this.#back();
    else this.#set('open');
  }

  #back(): void {
    this.#set(this.#part === null ? 'closed' : 'mini');
  }

  #parts(): ReturnType<typeof partsOf> {
    const page = this.#open === null ? undefined : MENU_PAGES[this.#open];
    return page === undefined ? [] : partsOf(page.id);
  }

  #openPage(at: number, touch: boolean): void {
    this.#open = at;
    this.#draw(touch ? at : -1);
    // The fan grows out of the ring anew.
    this.#layers.fan.classList.remove('is-open');
    this.#layers.fan.getBoundingClientRect();
    this.#layers.fan.classList.add('is-open');
    this.#layers.fan.inert = false;
  }

  #pickPart(at: number, event: Event): void {
    const part = this.#parts()[at];
    // A press with a key held down opens another window, as with any link.
    const elsewhere = event instanceof MouseEvent && (event.ctrlKey || event.metaKey || event.shiftKey);
    if (part === undefined || this.#open !== this.#page || elsewhere) return;
    event.preventDefault();
    this.#pick(part.id);
  }

  #set(state: MenuState): void {
    this.#state = state;
    if (state !== 'open') this.#open = this.#part === null ? null : this.#page;
    const open = state === 'open';
    this.#host.dataset['state'] = state;
    this.#hub.button.setAttribute('aria-label', HUB_NAMES[state]);
    this.#hub.button.setAttribute('aria-expanded', String(open));
    this.#layers.ring.classList.toggle('is-open', state !== 'closed');
    this.#layers.fan.classList.toggle('is-open', state !== 'closed' && this.#open !== null);
    this.#layers.ring.inert = !open;
    this.#layers.fan.inert = !open || this.#open === null;
    // While the menu is open it is all there is to use.
    for (const other of document.body.children) {
      if (other !== this.#host && other instanceof HTMLElement) other.inert = open;
    }
    this.#draw();
    this.#place();
  }

  #place(): void {
    const { x, y, scale } = menuPlace(this.#state, window.innerWidth, window.innerHeight);
    this.#box.style.transform = `translate(${(x - BOX / 2).toFixed(1)}px, ${(y - BOX / 2).toFixed(1)}px) scale(${scale.toFixed(4)})`;
  }

  /** `named` is the page a finger just opened: its name stays on show. */
  #draw(named = -1): void {
    this.#host.dataset['look'] = this.#look;
    const { scale } = menuPlace('open', window.innerWidth, window.innerHeight);
    this.#hub.draw(this.#look);
    this.#ring.draw(this.#look, MENU_PAGES.map(({ name, icon }, at) => ({ name, icon, mid: at * QUARTER, width: QUARTER, lit: at === this.#open })), scale, named);
    const open = this.#open;
    const page = open === null ? undefined : MENU_PAGES[open];
    if (open === null || page === undefined) return;
    const parts = this.#parts();
    const segments = fanSegments(parts.length, open * QUARTER);
    this.#fan.draw(this.#look, parts.flatMap(({ id, name, icon }, at): BandItem[] => {
      const segment = segments[at];
      return segment === undefined ? [] : [{ ...segment, name, icon, href: `${page.href}#${id}`, lit: open === this.#page && id === this.#part }];
    }), scale);
  }
}
