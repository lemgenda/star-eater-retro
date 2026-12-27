/**
 * The film before the start screen: one battle that turns from Futuristic into
 * Modern and Retro, with the logo of the game. It belongs to the boot script and
 * plays once until the game is closed, whatever the style: a page that loads
 * again in between shows none. On an upright phone the page asks for the turn at
 * once, and the film waits, unseen, until the device is sideways (`begin`). Any key, click or tap ends it, and a film that
 * cannot start in time never holds the page.
 */
import { errorContext, logger } from '../core/logger.ts';
import { byId } from '../ui/dom.ts';

const FILM = new URL('../../../assets/video/opening.mp4', import.meta.url).href;
/** A film that has not begun after this long is given up. */
const START_LIMIT_MS = 2500;
/** The film lasts 8 s; one that stalls ends at this time. */
const LONGEST_MS = 10_000;
const MODIFIERS: ReadonlySet<string> = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock']);

export class Opening {
  readonly #dialog = byId('dlg-opening', HTMLDialogElement);
  /** Settles when the start screen is free, at once when no film is wanted. */
  readonly over: Promise<void>;

  #start: (() => void) | null = null;
  #running = false;

  /** `held`: the screen stays black until `begin`. */
  constructor(wanted: boolean, held = false) {
    this.over = wanted ? this.#open() : Promise.resolve();
    if (!held) this.begin();
  }

  /** The film itself runs; not while it waits. */
  get playing(): boolean {
    return this.#running;
  }

  /** The device is as the player wants it: the film may start. */
  begin(): void {
    this.#start?.();
    this.#start = null;
  }

  skip(): void {
    if (this.#dialog.open) this.#dialog.close();
  }

  #open(): Promise<void> {
    const dialog = this.#dialog;
    const video = document.createElement('video');
    video.className = 'opening-film';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.disablePictureInPicture = true;
    video.src = FILM;
    const skip = (): void => {
      this.skip();
    };
    let limit: ReturnType<typeof setTimeout> | undefined;
    video.addEventListener('playing', () => {
      clearTimeout(limit);
      limit = setTimeout(skip, LONGEST_MS);
    }, { once: true });
    video.addEventListener('ended', skip);
    video.addEventListener('error', () => {
      logger.warning('opening.filmFailed', { code: video.error?.code ?? 0 });
      skip();
    });
    const onKey = (event: KeyboardEvent): void => {
      if (MODIFIERS.has(event.key) || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      skip();
    };
    dialog.addEventListener('click', skip);
    const over = new Promise<void>((resolve) => {
      dialog.addEventListener('close', () => {
        this.#start = null;
        this.#running = false;
        clearTimeout(limit);
        window.removeEventListener('keydown', onKey, { capture: true });
        video.pause();
        video.remove();
        resolve();
      }, { once: true });
    });
    // Its first picture would show while it waits.
    video.hidden = true;
    dialog.prepend(video);
    dialog.showModal();
    this.#start = (): void => {
      video.hidden = false;
      this.#running = true;
      limit = setTimeout(skip, START_LIMIT_MS);
      window.addEventListener('keydown', onKey, { capture: true });
      video.play().catch((error: unknown) => {
        // The player ended it before it began, or the browser saves power and plays nothing by itself.
        if (!(error instanceof DOMException)) throw error;
        if (error.name !== 'AbortError') logger.warning('opening.refused', errorContext(error));
        skip();
      });
    };
    return over;
  }
}
