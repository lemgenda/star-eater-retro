/** The sliders of the pause window. While one moves, the window steps aside, so its effect on the run is seen. */
import { BACKGROUND_DIM, TOUCH_OPACITY, type Settings } from '../persistence/settings.ts';
import { byId, percentRange } from './dom.ts';

export type ViewSettings = Pick<Settings, 'backgroundDim' | 'touchOpacity'>;

export interface ViewSlidersOptions {
  readonly get: () => ViewSettings;
  readonly change: (next: Partial<ViewSettings>) => void;
}

/** How long the run stays in view after the last step of a key. */
const KEY_LOOK_MS = 900;

export class ViewSliders {
  readonly #o: ViewSlidersOptions;
  readonly #dialog: HTMLDialogElement;
  readonly #dim = byId('pause-dim', HTMLInputElement);
  readonly #touch = byId('pause-touch-opacity', HTMLInputElement);
  #held = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(dialog: HTMLDialogElement, options: ViewSlidersOptions) {
    this.#dialog = dialog;
    this.#o = options;
    percentRange(this.#dim, BACKGROUND_DIM);
    percentRange(this.#touch, TOUCH_OPACITY);
    this.#wire(this.#dim, (backgroundDim) => ({ backgroundDim }));
    this.#wire(this.#touch, (touchOpacity) => ({ touchOpacity }));
    dialog.addEventListener('close', this.#back);
  }

  render(): void {
    const { backgroundDim, touchOpacity } = this.#o.get();
    this.#dim.value = String(Math.round(backgroundDim * 100));
    this.#touch.value = String(Math.round(touchOpacity * 100));
  }

  #wire(input: HTMLInputElement, next: (share: number) => Partial<ViewSettings>): void {
    input.addEventListener('pointerdown', () => {
      this.#held = true;
    });
    input.addEventListener('input', () => {
      this.#o.change(next(Number(input.value) / 100));
      clearTimeout(this.#timer);
      for (const slider of [this.#dim, this.#touch]) slider.closest('.holo-row')?.toggleAttribute('data-moving', slider === input);
      this.#dialog.toggleAttribute('data-moving', true);
      if (!this.#held) this.#timer = setTimeout(this.#back, KEY_LOOK_MS);
    });
    for (const end of ['pointerup', 'pointercancel', 'blur']) input.addEventListener(end, this.#back);
  }

  readonly #back = (): void => {
    this.#held = false;
    clearTimeout(this.#timer);
    this.#dialog.removeAttribute('data-moving');
  };
}
