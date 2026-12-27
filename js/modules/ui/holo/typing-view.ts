/**
 * On a sideways phone the keyboard takes most of the screen. While the player
 * types into a form of a window in the holoscreen, the window shows only that
 * field and the button of the form, in the room above the keyboard
 * (`data-typing` in holo.css).
 */

/** A keyboard is up when less than this share of the short side of the screen is left, and less than this many pixels. */
const SHARE_LEFT = 0.6;
const PIXELS_LEFT = 300;
/** A press on the button of the form takes the focus before it counts: nothing may move until then. */
const PRESS_MS = 100;

const visibleHeight = (): number => window.visualViewport?.height ?? window.innerHeight;

const keyboardIsUp = (): boolean =>
  visibleHeight() < Math.min(PIXELS_LEFT, SHARE_LEFT * Math.min(screen.width, screen.height));

/** The row of the field that has the focus, in a form of the holoscreen. */
function typedRow(): Element | null {
  const field = document.activeElement;
  if (!(field instanceof HTMLInputElement) || ['checkbox', 'radio', 'range'].includes(field.type) || field.readOnly) return null;
  return field.closest('dialog.holo .holo-form .holo-row');
}

export class TypingView {
  readonly #place: () => void;
  #row: Element | null = null;

  /** `place` puts the windows in their places again (holo-place.ts). */
  constructor(place: () => void) {
    this.#place = place;
    const sync = (): void => {
      this.#sync();
    };
    document.addEventListener('focusin', () => {
      if (typedRow() === null) setTimeout(sync, PRESS_MS);
      else sync();
    });
    document.addEventListener('focusout', () => setTimeout(sync, PRESS_MS));
    window.visualViewport?.addEventListener('resize', sync);
  }

  #sync(): void {
    // The room is asked last: the answer costs a layout of the page.
    const typed = typedRow();
    const row = typed !== null && keyboardIsUp() ? typed : null;
    if (row === null && this.#row === null) return;
    if (row !== this.#row) {
      this.#row?.classList.remove('is-typing');
      this.#row?.closest('dialog')?.removeAttribute('data-typing');
      row?.classList.add('is-typing');
      row?.closest('dialog')?.setAttribute('data-typing', '');
      this.#row = row;
    }
    this.#place();
  }
}
