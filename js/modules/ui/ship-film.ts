/**
 * The turning ship of the Futuristic hangar: a film that loops while the
 * player looks around, runs fast to the frame that shows a chosen part, and
 * stops there. It always runs forward, because browsers cannot play a film
 * backwards smoothly. The player can hold it, and with Reduce motion it never
 * moves by itself.
 */
import { errorContext, logger } from '../core/logger.ts';
import { FILM } from './hangar-ships.ts';

/** The wait for a part, in seconds, that the fast run aims for. */
const RUN_SECONDS = 0.7;
const MIN_RATE = 2;
const MAX_RATE = 8;
/** After this long the film jumps to the frame, for a device that cannot keep up. */
const RUN_LIMIT_MS = 1500;
/** The film stops this much of its playback rate before the frame, a little over one screen refresh. */
const STOP_EARLY = 1 / 50;
const SLIDE_MS = 380;

/** The middle of a frame, so that rounding never lands on its neighbour. */
const timeOf = (frame: number): number => (frame + 0.5) / FILM.framesPerSecond;

export interface FilmSource {
  readonly still: string;
  readonly film: string;
  readonly name: string;
}

export class ShipFilm {
  readonly #host: HTMLElement;
  readonly #calm: () => boolean;
  #video: HTMLVideoElement | null = null;
  #held = false;
  /** The run in progress; an older one stops when this changes. */
  #run = 0;

  /** `calm` says whether motion is reduced. */
  constructor(host: HTMLElement, calm: () => boolean) {
    this.#host = host;
    this.#calm = calm;
  }

  /** Whether the ship stands still until the player moves it. */
  get held(): boolean {
    return this.#held;
  }

  set held(held: boolean) {
    this.#held = held;
    this.turn();
  }

  /** Show a ship: it slides in from the side of `direction` (1 right, -1 left, 0 at once). */
  show(source: FilmSource, direction: -1 | 0 | 1): void {
    const before = [...this.#host.children];
    const video = document.createElement('video');
    video.className = 'bay-ship';
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.poster = source.still;
    video.src = source.film;
    // To a screen reader the film is one picture with the name of the ship.
    this.#host.setAttribute('role', 'img');
    this.#host.setAttribute('aria-label', source.name);
    video.addEventListener('error', () => {
      logger.warning('hangar.filmFailed', { film: source.film, code: video.error?.code ?? 0 });
    });
    const slides = direction !== 0 && !this.#calm();
    if (slides) video.dataset['from'] = direction > 0 ? 'right' : 'left';
    this.#host.append(video);
    this.#video = video;
    const clear = (): void => {
      for (const old of before) old.remove();
    };
    if (slides) setTimeout(clear, SLIDE_MS);
    else clear();
  }

  /** The window opened: with Reduce motion the ship starts held. */
  open(): void {
    this.#held = this.#calm();
  }

  /** The window closed: stop and let the film go. */
  close(): void {
    this.#run += 1;
    this.#video?.pause();
    this.#video = null;
    this.#host.replaceChildren();
  }

  /** Let the ship turn, unless the player holds it. */
  turn(): void {
    this.#run += 1;
    const video = this.#video;
    if (video === null) return;
    video.playbackRate = 1;
    if (this.#held) video.pause();
    else this.#play(video);
  }

  /** Go to `frame` and stop there; `arrived` is called once it is on screen. */
  goTo(frame: number, arrived: () => void): void {
    this.#run += 1;
    const run = this.#run;
    const video = this.#video;
    if (video === null) return;
    const target = timeOf(frame);
    const left = (): number => (target - video.currentTime + FILM.seconds) % FILM.seconds;
    if (Math.abs(video.currentTime - target) < 1 / FILM.framesPerSecond / 2) {
      video.pause();
      arrived();
      return;
    }
    if (this.#held || this.#calm() || video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) {
      this.#land(video, target, run, arrived);
      return;
    }
    let last = left();
    video.playbackRate = Math.max(MIN_RATE, Math.min(MAX_RATE, last / RUN_SECONDS));
    this.#play(video);
    const began = performance.now();
    const watch = (): void => {
      if (run !== this.#run) return;
      const now = left();
      const passed = now > last + STOP_EARLY;
      last = now;
      if (passed || now < video.playbackRate * STOP_EARLY || performance.now() - began > RUN_LIMIT_MS) this.#land(video, target, run, arrived);
      else requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  }

  /** Stop exactly on the frame. A film that cannot seek still shows the part's information. */
  #land(video: HTMLVideoElement, target: number, run: number, arrived: () => void): void {
    video.pause();
    video.playbackRate = 1;
    let done = false;
    const shown = (): void => {
      if (done || run !== this.#run) return;
      done = true;
      arrived();
    };
    video.addEventListener('seeked', shown, { once: true });
    setTimeout(shown, RUN_LIMIT_MS);
    const seek = (): void => {
      if (run === this.#run) video.currentTime = target;
    };
    if (video.readyState === HTMLMediaElement.HAVE_NOTHING) video.addEventListener('loadedmetadata', seek, { once: true });
    else seek();
  }

  #play(video: HTMLVideoElement): void {
    video.play().catch((error: unknown) => {
      // A pause or a new ship before the film began, or a browser that saves power: the still stays.
      if (!(error instanceof DOMException)) throw error;
      logger.info('hangar.filmNotPlaying', errorContext(error));
    });
  }
}
