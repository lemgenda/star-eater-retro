/**
 * The start window in the green holoscreen: who flies and the campaign map.
 * It is open when the page loads and can be closed; after a run it stays
 * closed. The side screens of the cockpit open it again, each on its own page.
 */
import type { PilotRank } from '../../../../shared/pilot-rank.ts';
import { byId, setText } from '../dom.ts';
import { t } from '../i18n.ts';
import type { SideScreen } from './cockpit-shapes.ts';

const PAGES = ['pilot', 'map'] as const satisfies readonly SideScreen[];

export interface StartPilot {
  /** Empty while a guest has typed no name. */
  readonly name: string;
  readonly rank: PilotRank;
  /** The best level on this device; 0 before the first run. */
  readonly bestLevel: number;
}

const tabOf = (page: SideScreen): HTMLButtonElement => byId(`start-tab-${page}`, HTMLButtonElement);
const panelOf = (page: SideScreen): HTMLElement => byId(`start-${page}`, HTMLElement);
const screenOf = (page: SideScreen): HTMLButtonElement => byId(`cockpit-${page}`, HTMLButtonElement);

export class StartWindow {
  readonly #window = byId('start-window', HTMLElement);
  readonly #light: (side: SideScreen | null) => void;
  #page: SideScreen = 'pilot';

  /** `light` shows on the cockpit which page is open. */
  constructor(screen: HTMLElement, light: (side: SideScreen | null) => void) {
    this.#light = light;
    for (const page of PAGES) {
      tabOf(page).addEventListener('click', () => {
        this.open(page);
      });
      screenOf(page).addEventListener('click', () => {
        this.open(page);
        tabOf(page).focus();
      });
    }
    byId('start-tabs', HTMLElement).addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const next = this.#page === 'pilot' ? 'map' : 'pilot';
      this.open(next);
      tabOf(next).focus();
    });
    byId('start-close', HTMLButtonElement).addEventListener('click', () => {
      this.close();
    });
    screen.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !this.isOpen || screen.dataset['view'] === 'list') return;
      event.preventDefault();
      this.close();
    });
    this.open('pilot');
  }

  get isOpen(): boolean {
    return this.#window.hasAttribute('data-open');
  }

  open(page: SideScreen): void {
    this.#page = page;
    this.#window.setAttribute('data-open', '');
    for (const other of PAGES) {
      const shown = other === page;
      tabOf(other).setAttribute('aria-selected', String(shown));
      tabOf(other).tabIndex = shown ? 0 : -1;
      panelOf(other).hidden = !shown;
      screenOf(other).setAttribute('aria-expanded', String(shown));
    }
    this.#light(page);
  }

  /** The focus goes to the side screen that opens the same page again. */
  close(): void {
    this.rest();
    screenOf(this.#page).focus();
  }

  /** Closed without moving the focus: the start screen after a run. */
  rest(): void {
    this.#window.removeAttribute('data-open');
    for (const page of PAGES) screenOf(page).setAttribute('aria-expanded', 'false');
    this.#light(null);
  }

  /** The greeting and the words on the side screens; also after a language change. */
  greet(pilot: StartPilot): void {
    const who = pilot.name === '' ? null : { rank: t(`rank.${pilot.rank}`), name: pilot.name };
    setText(byId('intro-title', HTMLElement), who === null ? t('intro.heading') : t('intro.headingNamed', who));
    setText(byId('cockpit-pilot-name', HTMLElement), who === null ? t('console.guest') : t('console.pilotName', who));
    setText(byId('cockpit-map-best', HTMLElement), pilot.bestLevel === 0 ? '' : t('console.bestLevel', { level: pilot.bestLevel }));
  }

  /** Says what went wrong with the last choice; an empty text takes it back. */
  problem(text: string): void {
    setText(byId('intro-saves-error', HTMLElement), text);
    if (text !== '') this.open('pilot');
  }
}
