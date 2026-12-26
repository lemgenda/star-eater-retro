/**
 * Puts the windows into the holoscreen of the cockpit, where the start window
 * stands. A low window takes more height and covers the middle of the
 * console, so that its page fits. During a run there is no cockpit: the
 * window stands in the middle of the picture. Without room for a cockpit it is
 * a sheet over the whole page that scrolls. While the player types on a sideways
 * phone it fills the room above the keyboard (typing-view.ts).
 */
import { NORMAL_TEXT, STYLE_TEXT, styleNow } from '../cockpit/cockpit-style.ts';
import { cockpitScene, type Box, type ViewSize } from '../cockpit/cockpit-layout.ts';
import type { VisualStyleId } from '../../../../shared/visual-styles.ts';

/** The height a page needs, and the room round the window; in pixels before the zoom. */
const PAGE_HEIGHT = 400;
const EDGE = 12;

export type HoloBox = Box & { readonly zoom: number };

/** Null where the window is a plain sheet. */
export function holoBox(view: ViewSize, style: VisualStyleId, inRun: boolean): HoloBox | null {
  const scene = cockpitScene(view, style);
  if (scene === null) return null;
  const { left, top, width, height, zoom } = scene.startWindow;
  const room = (view.height - EDGE) / zoom;
  const high = Math.min(room, Math.max(height, PAGE_HEIGHT));
  return { left, top: inRun ? (view.height / zoom - high) / 2 : top, width, height: high, zoom };
}

const px = (value: number): string => `${value.toFixed(2)}px`;

export class HoloPlacer {
  readonly #windows: HTMLDialogElement[];
  readonly #cockpit: HTMLDialogElement;

  constructor(cockpit: HTMLDialogElement, root: ParentNode = document) {
    this.#cockpit = cockpit;
    this.#windows = [...root.querySelectorAll<HTMLDialogElement>('dialog.holo')];
    const again = (): void => {
      this.place();
    };
    window.addEventListener('resize', again);
    const watch = new MutationObserver(again);
    watch.observe(document.body, { attributes: true, attributeFilter: ['data-style'] });
    watch.observe(cockpit, { attributes: true, attributeFilter: ['open'] });
    this.place();
  }

  place(): void {
    const style = styleNow();
    const text = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || NORMAL_TEXT;
    const view = { width: document.documentElement.clientWidth, height: window.innerHeight, textScale: text / NORMAL_TEXT / STYLE_TEXT[style] };
    const inRun = !this.#cockpit.open;
    const box = holoBox(view, style, inRun);
    for (const dialog of this.#windows) {
      dialog.dataset['view'] = box === null ? 'sheet' : 'screen';
      dialog.toggleAttribute('data-run', inRun);
      const above = window.visualViewport;
      if (dialog.hasAttribute('data-typing') && above !== null) {
        dialog.removeAttribute('style');
        Object.assign(dialog.style, { left: px(above.offsetLeft), top: px(above.offsetTop), width: px(above.width), height: px(above.height) });
        continue;
      }
      if (box === null) {
        dialog.removeAttribute('style');
        continue;
      }
      // A question needs no whole page: its height follows its words (holo.css).
      const small = dialog.hasAttribute('data-small');
      Object.assign(dialog.style, {
        left: px(box.left),
        top: small && inRun ? '0' : px(box.top),
        width: px(box.width),
        height: small ? '' : px(box.height),
        maxHeight: small ? px(box.height) : '',
      });
      dialog.style.setProperty('zoom', String(box.zoom));
    }
  }
}
