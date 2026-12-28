/**
 * Phones and tablets show the whole game sideways and on the full screen, its
 * windows too. Browsers allow that only after a tap, so every tap that finds the
 * page out of fullscreen asks for it (`hold`). Where the screen cannot be
 * held (Safari on iPhone and iPad), ui/turn-prompt.ts asks the player to turn
 * the device, and a run pauses while it is upright.
 *
 * Safari on iPad has a full screen, but lays the page over every open window
 * there, so nothing in them can be tapped: the game never asks for it.
 *
 * During a run the page also drops everything that is not needed to play
 * (`html[data-play="touch"]` in the stylesheets).
 *
 * WCAG 1.3.4: the lock is a setting (on by default) that a player who needs an
 * upright screen can turn off. A game on the home screen opens sideways by its
 * manifest, and turns freely again with the setting off.
 */
import { errorContext, logger } from '../core/logger.ts';
import { onSafariEngine } from '../core/safari-engine.ts';

/** The browser screen APIs this module uses, injected for tests. */
export interface ScreenPort {
  /** The browser can show the page on the full screen with its windows in front (Safari cannot). */
  canFill(): boolean;
  isFullscreen(): boolean;
  enterFullscreen(): Promise<void>;
  exitFullscreen(): Promise<void>;
  /** The browser can hold the screen in one direction. */
  canLock(): boolean;
  lockLandscape(): Promise<void>;
  unlockOrientation(): void;
  /** Opened from the home screen, where the manifest holds it sideways. */
  isInstalled(): boolean;
  /** Let an installed game turn with the device. */
  allowAnyDirection(): Promise<void>;
}

interface OrientationLock {
  lock?: (orientation: 'landscape' | 'any') => Promise<void>;
  unlock?: () => void;
}

const orientation = (): OrientationLock => screen.orientation;

function lockTo(direction: 'landscape' | 'any'): Promise<void> {
  const lock = orientation().lock;
  return lock === undefined ? Promise.reject(new TypeError('Screen orientation lock is not supported')) : lock.call(screen.orientation, direction);
}

const fills = (): boolean => document.fullscreenEnabled && !onSafariEngine(navigator);

export const browserScreen: ScreenPort = {
  canFill: fills,
  isFullscreen: () => document.fullscreenElement !== null,
  enterFullscreen: () => document.documentElement.requestFullscreen({ navigationUI: 'hide' }),
  exitFullscreen: () => document.exitFullscreen(),
  canLock: () => fills() && orientation().lock !== undefined,
  lockLandscape: () => lockTo('landscape'),
  unlockOrientation: () => {
    orientation().unlock?.call(screen.orientation);
  },
  isInstalled: () => window.matchMedia('(display-mode: fullscreen)').matches,
  allowAnyDirection: () => lockTo('any'),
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
async function requestScreen(request: () => Promise<void>): Promise<void> {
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
  /** The last request for the screen. A tap allows one, and a second one would be refused. */
  #entering: Promise<void> | null = null;

  constructor(options: LandscapePlayOptions) {
    this.#o = options;
    options.portrait.addEventListener('change', () => {
      if (this.active && options.portrait.matches && options.lockEnabled()) options.pause();
    });
  }

  get active(): boolean {
    return this.#o.root.dataset['play'] === 'touch';
  }

  /** From any tap: the full screen, held sideways. */
  hold(): Promise<void> {
    const { touch, lockEnabled, screen } = this.#o;
    if (!touch.matches || !lockEnabled() || !screen.canFill()) return Promise.resolve();
    if (this.#entering === null && !screen.isFullscreen()) {
      this.#entering = this.#take().finally(() => {
        this.#entering = null;
      });
    }
    return this.#entering ?? Promise.resolve();
  }

  async #take(): Promise<void> {
    const { screen, lockEnabled } = this.#o;
    await requestScreen(() => screen.enterFullscreen());
    // Without fullscreen there is no lock, and the device turns freely.
    if (!screen.isFullscreen()) return;
    if (lockEnabled()) await requestScreen(() => screen.lockLandscape());
    else await this.release();
  }

  /** From the tap that starts a run. */
  enter(): Promise<void> {
    if (this.#o.touch.matches) this.#o.root.dataset['play'] = 'touch';
    return this.hold();
  }

  /** When play begins or goes on: pauses at once if the device stays upright. */
  async play(): Promise<void> {
    await this.hold();
    if (this.active && this.#o.lockEnabled() && this.#o.portrait.matches) this.#o.pause();
  }

  /** Back at the title: the page is whole again, and the screen stays sideways. */
  leave(): void {
    delete this.#o.root.dataset['play'];
  }

  /** The player wants to stay upright: the screen is theirs again. */
  async release(): Promise<void> {
    const { screen, touch } = this.#o;
    if (!touch.matches) return;
    if (screen.isFullscreen()) {
      screen.unlockOrientation();
      await requestScreen(() => screen.exitFullscreen());
    }
    if (screen.isInstalled()) await requestScreen(() => screen.allowAnyDirection());
  }
}
