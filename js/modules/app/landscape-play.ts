/**
 * Touch play: on phones and tablets a run takes the whole screen in
 * landscape, and the page drops everything that is not needed to play
 * (`html[data-play="touch"]` in the stylesheets). Browsers allow the
 * orientation lock only in fullscreen and only after a tap, so `enter` is
 * called from the tap that starts or resumes a run. Where the lock is not
 * available (iOS Safari), turning the device upright pauses the run and the
 * pause dialog asks the player to turn it back.
 *
 * WCAG 1.3.4: the lock is a setting (on by default) that a player who
 * needs portrait can turn off; menus and documents never lock.
 */
import { errorContext, logger } from '../core/logger.ts';

/** The browser screen APIs this module uses, injected for tests. */
export interface ScreenPort {
  isFullscreen(): boolean;
  enterFullscreen(): Promise<void>;
  exitFullscreen(): Promise<void>;
  lockLandscape(): Promise<void>;
  unlockOrientation(): void;
}

interface OrientationLock {
  lock?: (orientation: 'landscape') => Promise<void>;
  unlock?: () => void;
}

const orientation = (): OrientationLock => screen.orientation;

export const browserScreen: ScreenPort = {
  isFullscreen: () => document.fullscreenElement !== null,
  enterFullscreen: () => document.documentElement.requestFullscreen({ navigationUI: 'hide' }),
  exitFullscreen: () => document.exitFullscreen(),
  lockLandscape: () => {
    const lock = orientation().lock;
    return lock === undefined ? Promise.reject(new TypeError('Screen orientation lock is not supported')) : lock.call(screen.orientation, 'landscape');
  },
  unlockOrientation: () => {
    orientation().unlock?.call(screen.orientation);
  },
};

/** The slice of `MediaQueryList` used to watch a query. */
export interface QueryWatch {
  readonly matches: boolean;
  addEventListener(type: 'change', listener: () => void): void;
}

export interface LandscapePlayOptions {
  readonly root: HTMLElement;
  readonly screen: ScreenPort;
  /** A touch screen is the main pointer (`pointer: coarse`). */
  readonly touch: QueryWatch;
  readonly portrait: QueryWatch;
  /** The player's `landscapeLock` setting. */
  readonly lockEnabled: () => boolean;
  /** Pause a running game: called when the device turns upright mid-run. */
  readonly pause: () => void;
}

/** Browsers refuse fullscreen or a lock with these; the run goes on without them. */
const isRefusal = (error: unknown): boolean => error instanceof DOMException || error instanceof TypeError;

export class LandscapePlay {
  readonly #o: LandscapePlayOptions;

  constructor(options: LandscapePlayOptions) {
    this.#o = options;
    options.portrait.addEventListener('change', () => {
      if (this.active && options.portrait.matches) options.pause();
    });
  }

  get active(): boolean {
    return this.#o.root.dataset['play'] === 'touch';
  }

  /** From the tap that starts or resumes a run. */
  async enter(): Promise<void> {
    if (!this.#o.touch.matches) return;
    this.#o.root.dataset['play'] = 'touch';
    if (!this.#o.lockEnabled()) return;
    try {
      if (!this.#o.screen.isFullscreen()) await this.#o.screen.enterFullscreen();
      await this.#o.screen.lockLandscape();
    } catch (error) {
      if (!isRefusal(error)) throw error;
      logger.info('play.landscapeUnavailable', errorContext(error));
    }
  }

  /** Back at the title: the page and the screen are the player's again. */
  async leave(): Promise<void> {
    if (!this.active) return;
    delete this.#o.root.dataset['play'];
    this.#o.screen.unlockOrientation();
    if (!this.#o.screen.isFullscreen()) return;
    try {
      await this.#o.screen.exitFullscreen();
    } catch (error) {
      if (!isRefusal(error)) throw error;
      logger.info('play.fullscreenExitRefused', errorContext(error));
    }
  }
}
