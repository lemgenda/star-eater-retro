/**
 * Holds a phone or tablet in landscape while one dialog is open (the
 * Futuristic hangar), as a run does. It gives back only what it took: a page
 * that was in fullscreen before stays there. iOS Safari has no lock; there the
 * dialog itself asks the player to turn the phone.
 */
import { requestScreen, type QueryWatch, type ScreenPort } from './landscape-play.ts';

export interface LandscapeDialogOptions {
  readonly screen: ScreenPort;
  readonly touch: Pick<QueryWatch, 'matches'>;
  readonly lockEnabled: () => boolean;
}

export class LandscapeDialog {
  readonly #o: LandscapeDialogOptions;
  #open = false;
  #entered = false;

  constructor(options: LandscapeDialogOptions) {
    this.#o = options;
  }

  /** From the tap that opens the dialog, the moment the browser allows fullscreen. */
  async open(): Promise<void> {
    const { screen, touch, lockEnabled } = this.#o;
    if (!touch.matches || !lockEnabled()) return;
    this.#open = true;
    if (!screen.isFullscreen()) {
      this.#entered = true;
      await requestScreen(() => screen.enterFullscreen());
    }
    if (screen.isFullscreen()) await requestScreen(() => screen.lock('landscape'));
    // Closed while the browser was still turning.
    if (!this.#isOpen()) await this.#release();
  }

  async close(): Promise<void> {
    if (!this.#open) return;
    this.#open = false;
    await this.#release();
  }

  readonly #isOpen = (): boolean => this.#open;

  async #release(): Promise<void> {
    const { screen } = this.#o;
    screen.unlockOrientation();
    if (!this.#entered || !screen.isFullscreen()) return;
    this.#entered = false;
    await requestScreen(() => screen.exitFullscreen());
  }
}
