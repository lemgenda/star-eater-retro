/**
 * Plays one scene over the whole page: the film in Futuristic, the drawing in
 * Modern and Retro. Any key, click or tap skips it. A scene that cannot start
 * in time is given up, so it never holds the game.
 */
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import { errorContext, logger } from '../core/logger.ts';
import { setText } from '../ui/dom.ts';
import type { FilmShelf } from './film-shelf.ts';
import { SCENE_SECONDS, type SceneId } from './scene-ids.ts';

/** A film that has not begun after this long is given up. */
const START_LIMIT_MS = 2500;
/** A film that stalls ends this much after its length. */
const STALL_MS = 1500;
/** Keys and taps of the fight just before the scene do not skip it. */
const SKIP_AFTER_MS = 700;
const MODIFIERS: ReadonlySet<string> = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock']);

export interface SceneCaption {
  readonly kicker: string;
  readonly title: string;
  readonly sub: string;
}

export interface ScenePlayerOptions {
  readonly root: HTMLElement;
  readonly screen: HTMLElement;
  readonly kicker: HTMLElement;
  readonly title: HTMLElement;
  readonly sub: HTMLElement;
  readonly skip: HTMLButtonElement;
  readonly films: FilmShelf;
  style(): VisualStyleId;
}

/** Whether the scene was on screen, to its end or until it was skipped. */
type Shown = boolean;

export class ScenePlayer {
  readonly #o: ScenePlayerOptions;
  #stop: ((shown: Shown) => void) | null = null;
  /** When the picture of this scene came up; Infinity until then. */
  #began = Infinity;
  /** Had the focus before the first of the scenes that follow each other. */
  #focused: Element | null = null;

  constructor(options: ScenePlayerOptions) {
    this.#o = options;
    options.root.addEventListener('click', () => {
      this.press();
    });
    // Before the game and any button see the key.
    window.addEventListener('keydown', (event) => {
      if (this.#stop === null || MODIFIERS.has(event.key) || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) this.press();
    }, { capture: true });
  }

  /** A press of the player: skips, unless the scene has only just begun. */
  press(): void {
    if (performance.now() - this.#began >= SKIP_AFTER_MS) this.skip();
  }

  skip(): void {
    this.#stop?.(true);
  }

  /**
   * `follows` is asked at the end: with another scene waiting, the last picture
   * stays until that one has its own, so the game never shows between them.
   */
  async play(id: SceneId, caption: SceneCaption | null, follows: () => boolean = () => false): Promise<Shown> {
    const { root, screen, kicker, title, sub } = this.#o;
    if (root.hidden) this.#focused = document.activeElement;
    setText(kicker, caption?.kicker ?? '');
    setText(title, caption?.title ?? '');
    setText(sub, caption?.sub ?? '');
    this.#began = Infinity;
    try {
      return await (this.#o.style() === 'futuristic' ? this.#film(id) : this.#drawing(id));
    } catch (error) {
      // A scene is decoration: the game goes on without it.
      logger.warning('scene.failed', { scene: id, ...errorContext(error) });
      return false;
    } finally {
      this.#stop = null;
      if (!follows()) {
        root.hidden = true;
        screen.replaceChildren();
        if (this.#focused instanceof HTMLElement) this.#focused.focus({ preventScroll: true });
        this.#focused = null;
      }
    }
  }

  /** The picture is there: only now the scene covers the page, or the scene before it goes. */
  #reveal(picture: HTMLElement): void {
    for (const other of [...this.#o.screen.children]) if (other !== picture) other.remove();
    this.#o.root.hidden = false;
    this.#o.skip.focus({ preventScroll: true });
    this.#began = performance.now();
  }

  #film(id: SceneId): Promise<Shown> {
    const video = this.#o.films.take(id);
    // Over the last picture, and unseen until it has one of its own.
    this.#o.screen.append(video);
    return new Promise((resolve, reject) => {
      let limit = setTimeout(() => {
        this.#stop?.(false);
      }, START_LIMIT_MS);
      this.#stop = (shown) => {
        clearTimeout(limit);
        video.pause();
        resolve(shown);
      };
      video.addEventListener('playing', () => {
        clearTimeout(limit);
        this.#reveal(video);
        limit = setTimeout(() => {
          this.skip();
        }, SCENE_SECONDS * 1000 + STALL_MS);
      }, { once: true });
      video.addEventListener('ended', () => {
        this.skip();
      });
      video.addEventListener('error', () => {
        this.#stop?.(false);
      });
      video.play().catch((error: unknown) => {
        // Pausing a film that has not begun ends its promise with this error.
        if (error instanceof DOMException && error.name === 'AbortError') return;
        clearTimeout(limit);
        reject(error instanceof Error ? error : new Error(String(error)));
      });
    });
  }

  #drawing(id: SceneId): Promise<Shown> {
    return new Promise((resolve, reject) => {
      const fail = (error: unknown): void => {
        reject(error instanceof Error ? error : new Error(String(error)));
      };
      let over = false;
      const limit = setTimeout(() => {
        this.#stop?.(false);
      }, START_LIMIT_MS);
      this.#stop = (shown) => {
        over = true;
        clearTimeout(limit);
        resolve(shown);
      };
      Promise.all([import('./drawn/drawn-scenes.ts'), import('./drawn/drawn-screen.ts')]).then(([{ DRAWN_SCENES }, { DrawnScreen }]) => {
        if (over) return;
        clearTimeout(limit);
        const picture = new DrawnScreen(this.#o.style() === 'retro');
        this.#o.screen.append(picture.canvas);
        const began = performance.now();
        const frame = (now: number): void => {
          if (over) return;
          const seconds = Math.max(0, now - began) / 1000;
          if (seconds >= SCENE_SECONDS) {
            this.skip();
            return;
          }
          try {
            picture.paint(DRAWN_SCENES[id], seconds);
          } catch (error) {
            fail(error);
            return;
          }
          requestAnimationFrame(frame);
        };
        frame(began);
        this.#reveal(picture.canvas);
      }).catch(fail);
    });
  }
}
