/**
 * The film before the start screen: one battle that turns from Futuristic into
 * Modern and Retro, with the logo of the game. It belongs to the boot script and
 * plays whenever the game is opened, whatever the style; on a computer also after
 * a refresh of the page, on a phone once until the game is closed. On an upright phone the page asks for the turn at
 * once, and the film waits, unseen, until the device is sideways (`begin`). Any key, click or tap ends it, and a film that
 * cannot start in time never holds the page.
 */
import { detach } from '../core/detach.ts';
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
  readonly #sound = byId('opening-sound', HTMLButtonElement);
  /** Settles when the start screen is free, at once when no film is wanted. */
  readonly over: Promise<void>;

  #start: (() => void) | null = null;
  #running = false;
  #held: boolean;
  #answered: boolean;

  /**
   * `held`: the screen stays black until `begin`. `ask` may open a question over
   * it; neither the film nor the start screen goes on before the answer.
   */
  constructor(wanted: boolean, held = false, ask: () => Promise<void> | null = () => null) {
    this.#held = held;
    const film = wanted ? this.#open() : Promise.resolve();
    const answer = ask();
    this.#answered = answer === null;
    this.over = answer === null ? film : Promise.all([film, answer]).then(() => undefined);
    if (answer !== null) {
      detach(answer.then(() => {
        this.#answered = true;
        this.#play();
      }), 'opening.answerRejected');
    }
    this.#play();
  }

  /** The film itself runs; not while it waits. */
  get playing(): boolean {
    return this.#running;
  }

  /** The device is as the player wants it: the film may start. */
  begin(): void {
    this.#held = false;
    this.#play();
  }

  #play(): void {
    if (this.#held || !this.#answered) return;
    this.#start?.();
    this.#start = null;
  }

  /** The browser is silent until the first press: offer one that does not end the film. */
  offerSound(): void {
    if (!this.#dialog.open) return;
    this.#sound.hidden = false;
    // Any other press, such as the one that turns a phone, brings the sound as well.
    document.addEventListener('click', () => {
      this.#sound.hidden = true;
    }, { once: true });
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
      // The keyboard has to reach the sound button and press it.
      if (!this.#sound.hidden && (event.key === 'Tab' || (event.target === this.#sound && (event.key === 'Enter' || event.key === ' ')))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      skip();
    };
    dialog.addEventListener('click', (event) => {
      if (event.target !== this.#sound) skip();
    });
    const over = new Promise<void>((resolve) => {
      dialog.addEventListener('close', () => {
        this.#start = null;
        this.#running = false;
        this.#sound.hidden = true;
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
