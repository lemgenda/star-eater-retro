/**
 * Touch play: on phones and tablets a run takes the whole screen in
 * landscape, and the page drops everything that is not needed to play
 * (`html[data-play="touch"]` in the stylesheets). Browsers allow the
 * orientation lock only in fullscreen and only after a tap, so `enter` is
 * called from the tap that starts a run and `play` turns the screen once the
 * run is on. A perk offer, Game Over and Victory turn it upright (`rest`); a
 * pause stays in landscape. Where the lock is not available (iOS Safari), a run
 * does not play while the device is upright: it pauses, and the pause dialog
 * asks the player to turn the device.
 *
 * WCAG 1.3.4: the lock is a setting (on by default) that a player who
 * needs portrait can turn off; menus and documents never lock.
 */
import { errorContext, logger } from '../core/logger.ts';

type PlayOrientation = 'landscape' | 'portrait';

/** The browser screen APIs this module uses, injected for tests. */
export interface ScreenPort {
  isFullscreen(): boolean;
  enterFullscreen(): Promise<void>;
  exitFullscreen(): Promise<void>;
  lock(orientation: PlayOrientation): Promise<void>;
  unlockOrientation(): void;
}

interface OrientationLock {
  lock?: (orientation: PlayOrientation) => Promise<void>;
  unlock?: () => void;
}

const orientation = (): OrientationLock => screen.orientation;

export const browserScreen: ScreenPort = {
  isFullscreen: () => document.fullscreenElement !== null,
  enterFullscreen: () => document.documentElement.requestFullscreen({ navigationUI: 'hide' }),
  exitFullscreen: () => document.exitFullscreen(),
  lock: (to) => {
    const lock = orientation().lock;
    return lock === undefined ? Promise.reject(new TypeError('Screen orientation lock is not supported')) : lock.call(screen.orientation, to);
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

/** Runs a request to the browser; a refusal is logged and the caller goes on without it. */
export async function requestScreen(request: () => Promise<void>): Promise<void> {
  try {
    await request();
  } catch (error) {
    if (!isRefusal(error)) throw error;
    logger.info('play.screenRefused', errorContext(error));
  }
}

/**
 * A run chosen in a dialog over the start screen closes the start screen
 * without a submit. The tap still counts, so play begins with it as well.
 */
export function onChosenRun(intro: HTMLDialogElement, play: Pick<LandscapePlay, 'active'>, begin: () => void): void {
  intro.addEventListener('close', () => {
    if (intro.returnValue !== '' && !play.active) begin();
  });
}

export class LandscapePlay {
  readonly #o: LandscapePlayOptions;
  /** The last request for fullscreen; the lock works only after it. */
  #entering: Promise<void> = Promise.resolve();
  /** The browser is still answering: a tap allows one request, and a second one would be refused. */
  #asking = false;
  /** The way the screen should be now; a turn that is out of date is dropped. */
  #wanted: PlayOrientation | null = null;

  constructor(options: LandscapePlayOptions) {
    this.#o = options;
    options.portrait.addEventListener('change', () => {
      if (this.active && options.portrait.matches) options.pause();
    });
  }

  get active(): boolean {
    return this.#o.root.dataset['play'] === 'touch';
  }

  /** From the tap that starts or resumes a run, the moment the browser allows fullscreen. */
  enter(): Promise<void> {
    if (!this.#o.touch.matches) return Promise.resolve();
    this.#o.root.dataset['play'] = 'touch';
    if (!this.#o.lockEnabled() || this.#asking || this.#o.screen.isFullscreen()) return this.#entering;
    this.#asking = true;
    this.#entering = requestScreen(() => this.#o.screen.enterFullscreen()).finally(() => {
      this.#asking = false;
    });
    return this.#entering;
  }

  /** When play begins or goes on: turns the screen, and pauses at once if the device stays upright. */
  async play(): Promise<void> {
    if (!this.active) return;
    await this.#turn('landscape');
    if (this.#wanted === 'landscape' && this.#o.portrait.matches) this.#o.pause();
  }

  /** A dialog that ends or interrupts the run is open: the screen turns upright. */
  async rest(): Promise<void> {
    if (this.active) await this.#turn('portrait');
  }

  async #turn(to: PlayOrientation): Promise<void> {
    if (!this.#o.lockEnabled()) return;
    this.#wanted = to;
    await (to === 'landscape' ? this.enter() : this.#entering);
    // Without fullscreen there is no lock to change, and the device turns freely.
    if (this.#wanted === to && this.#o.screen.isFullscreen()) await requestScreen(() => this.#o.screen.lock(to));
  }

  /** Back at the title: the page and the screen are the player's again. */
  async leave(): Promise<void> {
    if (!this.active) return;
    this.#wanted = null;
    delete this.#o.root.dataset['play'];
    this.#o.screen.unlockOrientation();
    if (!this.#o.screen.isFullscreen()) return;
    await requestScreen(() => this.#o.screen.exitFullscreen());
  }
}
