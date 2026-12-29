/** The bar over the ship in the hangar where a beta tester sets the level of the ship. */
import { TEST_SHIP_MAX } from '../../../shared/test-ships.ts';
import type { TestShip } from '../app/test-ship.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';

const button = (id: string): HTMLButtonElement => byId(id, HTMLButtonElement);

export class TestShipBar {
  readonly #ship: TestShip;
  readonly #bar = byId('test-ship', HTMLElement);
  readonly #own = button('test-ship-own');
  readonly #less = button('test-ship-less');
  readonly #more = button('test-ship-more');

  /** `changed`: the cards of the hangar show other values now. */
  constructor(ship: TestShip, changed: () => void) {
    this.#ship = ship;
    const on = (control: HTMLButtonElement, action: () => void): void => {
      control.addEventListener('click', () => {
        // Marked, not disabled: a disabled button would lose the focus of the keyboard.
        if (control.getAttribute('aria-disabled') === 'true') return;
        action();
        this.sync();
        changed();
      });
    };
    on(this.#own, () => { ship.own(); });
    on(this.#less, () => { ship.step(-1); });
    on(this.#more, () => { ship.step(1); });
  }

  /** The hangar opens or the level changed. */
  sync(): void {
    const { level } = this.#ship;
    this.#bar.hidden = !this.#ship.allowed;
    this.#bar.title = t('testShip.hint');
    this.#own.setAttribute('aria-pressed', String(level === null));
    this.#less.setAttribute('aria-disabled', String(level === null || level === 1));
    this.#more.setAttribute('aria-disabled', String(level === TEST_SHIP_MAX));
    setText(byId('test-ship-level', HTMLElement), level === null ? t('testShip.off') : t('testShip.level', { level }));
  }
}
