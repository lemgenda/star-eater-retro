/** The middle of the round menu: the button that opens it, and what it looks like. */
import { detach } from '../../js/modules/core/detach.ts';
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { element } from '../elements.ts';
import { BANDS, BOX } from './menu-geometry.ts';
import { menuIcon } from './menu-band.ts';
import { paintPixels, PIXELS } from './menu-pixels.ts';
import { plateUrl } from './menu-plates.ts';

export class MenuHub {
  readonly button = element('button', 'menu-hub');
  readonly face = element('div', 'menu-layer menu-face');
  #show: (hot: boolean) => void = () => undefined;
  #hot = false;

  constructor(press: () => void) {
    this.button.type = 'button';
    this.face.setAttribute('aria-hidden', 'true');
    this.button.addEventListener('click', press);
    this.button.addEventListener('pointerenter', ({ pointerType }) => {
      this.#show(pointerType !== 'touch');
    });
    this.button.addEventListener('pointerleave', () => {
      this.#show(false);
    });
    this.button.addEventListener('focus', () => {
      this.#show(this.button.matches(':focus-visible'));
    });
    this.button.addEventListener('blur', () => {
      this.#show(false);
    });
  }

  draw(look: VisualStyleId): void {
    const icon = menuIcon('flask', BOX / 2, BOX / 2);
    const canvas = element('canvas');
    canvas.width = PIXELS;
    canvas.height = PIXELS;
    const plate = element('span', 'menu-plate');
    const ground = look === 'futuristic' ? plate : look === 'retro' ? canvas : element('span', 'menu-disc');
    this.face.replaceChildren(ground, ...(look === 'retro' ? [] : [icon]), element('span', 'menu-name', 'Sandbox'));
    this.#show = (hot) => {
      this.#hot = hot;
      this.face.classList.toggle('is-named', hot);
      if (look === 'futuristic') plate.style.backgroundImage = `url("${plateUrl('hub', hot ? 'hover' : 'plain')}")`;
      if (look === 'retro') {
        const hub = [{ icon: 'flask', iconSize: 26, mid: 0, width: 360, lit: false }] as const;
        detach(paintPixels(canvas, BANDS.hub, hub, hot ? 0 : -1, () => canvas.isConnected && this.#hot === hot), 'sandbox.menuNotPainted');
      }
    };
    this.#show(false);
  }
}
