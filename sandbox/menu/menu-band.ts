/**
 * One ring of the round menu, drawn in the look of a style: the segments, their
 * icons, and the name that takes the place of an icon under the pointer.
 */
import { detach } from '../../js/modules/core/detach.ts';
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { element } from '../elements.ts';
import { iconUrl, type MenuIcon } from './menu-icons.ts';
import { BOX, middleOf, nameCurves, nameLines, pointAt, segmentPath, type Band, type Segment } from './menu-geometry.ts';
import { paintPixels, PIXELS } from './menu-pixels.ts';
import { plateUrl, type PlateKind } from './menu-plates.ts';

export interface BandItem extends Segment {
  readonly name: string;
  readonly icon: MenuIcon;
  readonly lit: boolean;
  /** Where it leads; without it the segment is a button. */
  readonly href?: string;
}

export interface BandOptions {
  readonly host: HTMLElement;
  readonly band: Band;
  readonly plate: (item: BandItem) => PlateKind;
  /** Pixels across an icon of Retro. */
  readonly iconSize: number;
  /** Names are larger in the ring than in the fan. */
  readonly large: boolean;
  /** A segment was picked; `touch` tells that a finger did it. */
  readonly pick: (at: number, event: Event, touch: boolean) => void;
}

/** Text and capitals of a look: how high a letter is, how wide, and how far its middle stands over the line. */
const LETTERS = {
  solid: { large: 17, small: 14, wide: 0.56, capital: 0.34, least: 12 },
  pixel: { large: 9, small: 8, wide: 1, capital: 0.45, least: 8 },
} as const;
const STEPS: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
const LIGHTS = [0, 1, 2] as const;
const SVG = 'http://www.w3.org/2000/svg';

function shape<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Readonly<Record<string, string>>): SVGElementTagNameMap[K] {
  const made = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, value);
  return made;
}

export class MenuBand {
  readonly #options: BandOptions;
  #segments: SVGElement[] = [];
  /** Shows the segment at a place as under the pointer; -1 shows none. */
  #point: (at: number) => void = () => undefined;
  #touch = false;
  /** Counts the drawings, so that an older one does not paint over a newer one. */
  #drawing = 0;

  constructor(options: BandOptions) {
    this.#options = options;
    options.host.addEventListener('pointerdown', ({ pointerType }) => {
      this.#touch = pointerType === 'touch';
    }, { capture: true });
    options.host.addEventListener('keydown', (event) => {
      this.#key(event);
    });
  }

  /** `scale` is how large the open menu is; `named` shows the name of one segment at once. */
  draw(look: VisualStyleId, items: readonly BandItem[], scale: number, named = -1): void {
    const { host, band, large } = this.#options;
    const focus = this.#segments.findIndex((segment) => segment === document.activeElement);
    const drawing = (this.#drawing += 1);
    const letters = look === 'retro' ? LETTERS.pixel : LETTERS.solid;
    const size = Math.max(large ? letters.large : letters.small, letters.least / scale);
    const drawingArea = shape('svg', { viewBox: `0 0 ${String(BOX)} ${String(BOX)}` });
    const plates = look === 'futuristic' ? items.map((item) => this.#plate(item)) : [];
    const pixels = look === 'retro' ? [this.#canvas()] : [];
    const icons = look === 'retro' ? [] : items.map((item) => this.#icon(item));
    this.#segments = items.map((item, at) => this.#segment(look, item, at, size, letters));
    drawingArea.append(...this.#segments);
    host.replaceChildren(...pixels, ...plates.map(({ plate }) => plate), drawingArea, ...icons);

    this.#point = (hot) => {
      this.#segments.forEach((segment, at) => { segment.classList.toggle('is-named', at === hot); });
      icons.forEach((icon, at) => { icon.classList.toggle('is-off', at === hot); });
      plates.forEach(({ show }, at) => { show(at === hot); });
      for (const canvas of pixels) {
        const segments = items.map((item) => ({ ...item, iconSize: this.#options.iconSize }));
        detach(paintPixels(canvas, band, segments, hot, () => drawing === this.#drawing && this.#hot === hot), 'sandbox.menuNotPainted');
      }
      this.#hot = hot;
    };
    this.#point(named);
    if (focus >= 0) this.#segments[focus]?.focus({ preventScroll: true });
  }

  #hot = -1;

  /** No segment is named any more. */
  rest(): void {
    this.#point(-1);
  }

  #segment(look: VisualStyleId, item: BandItem, at: number, size: number, letters: (typeof LETTERS)['solid' | 'pixel']): SVGElement {
    const { band, large, pick } = this.#options;
    const made = item.href === undefined
      ? shape('g', { role: 'button', tabindex: '0', 'aria-expanded': String(item.lit) })
      : shape('a', { href: item.href, ...(item.lit ? { 'aria-current': 'true' } : {}) });
    made.setAttribute('aria-label', item.name);
    made.classList.add('menu-segment');
    made.classList.toggle('is-lit', item.lit);
    if (item.lit && look === 'modern') {
      made.append(...LIGHTS.map((step) => shape('path', { class: `menu-light is-${String(step)}`, d: segmentPath(band, item, step / LIGHTS.length, (step + 1) / LIGHTS.length) })));
    }
    made.append(shape('path', { class: 'menu-shape', d: segmentPath(band, item) }));

    const room = (middleOf(band) * item.width * Math.PI) / 180 - 8;
    const lines = nameLines(item.name, room / (size * letters.wide));
    nameCurves(band, item.mid, lines.length, size, letters.capital).forEach((d, i) => {
      const id = `menu-${large ? 'ring' : 'fan'}-${String(at)}-${String(i)}`;
      const line = shape('text', {});
      line.style.fontSize = `${size.toFixed(1)}px`;
      const along = shape('textPath', { href: `#${id}`, startOffset: '50%' });
      along.textContent = lines[i] ?? '';
      line.append(along);
      // Outside the drawing, or the curve would count as part of the segment.
      const curve = shape('defs', {});
      curve.append(shape('path', { id, d }));
      made.append(curve, line);
    });

    made.addEventListener('pointerenter', ({ pointerType }) => {
      if (pointerType !== 'touch') this.#point(at);
    });
    made.addEventListener('pointerleave', ({ pointerType }) => {
      if (pointerType !== 'touch') this.#point(-1);
    });
    made.addEventListener('focus', () => {
      if (made.matches(':focus-visible')) this.#point(at);
    });
    made.addEventListener('blur', () => {
      if (this.#hot === at) this.#point(-1);
    });
    made.addEventListener('click', (event) => {
      if (this.#touch && !large && this.#hot !== at) {
        // A finger cannot hover: its first tap tells the name.
        event.preventDefault();
        this.#point(at);
        return;
      }
      pick(at, event, this.#touch);
    });
    return made;
  }

  #plate(item: BandItem): { plate: HTMLElement; show: (hot: boolean) => void } {
    const kind = this.#options.plate(item);
    const plate = element('span', 'menu-plate');
    plate.style.transform = `rotate(${String(item.mid)}deg)`;
    return {
      plate,
      show(hot) {
        plate.style.backgroundImage = `url("${plateUrl(kind, item.lit ? 'lit' : hot ? 'hover' : 'plain')}")`;
      },
    };
  }

  #icon(item: BandItem): HTMLElement {
    const icon = menuIcon(item.icon, ...pointAt(middleOf(this.#options.band), item.mid));
    icon.classList.toggle('is-lit', item.lit);
    return icon;
  }

  #canvas(): HTMLCanvasElement {
    const canvas = element('canvas');
    canvas.width = PIXELS;
    canvas.height = PIXELS;
    return canvas;
  }

  /** The arrow keys go round the ring; Enter and the space bar pick. */
  #key(event: KeyboardEvent): void {
    this.#touch = false;
    const at = this.#segments.findIndex((segment) => segment === event.target);
    if (at < 0) return;
    const by = STEPS[event.key];
    const link = this.#segments[at]?.tagName === 'a';
    if (by !== undefined) this.#segments[(at + by + this.#segments.length) % this.#segments.length]?.focus();
    else if (event.key === ' ' || (event.key === 'Enter' && !link)) this.#segments[at]?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    else return;
    event.preventDefault();
  }
}

/** An icon of the menu around a point of its box. */
export function menuIcon(icon: MenuIcon, x: number, y: number): HTMLElement {
  const made = element('span', 'menu-icon');
  made.style.left = `${x.toFixed(1)}px`;
  made.style.top = `${y.toFixed(1)}px`;
  made.style.maskImage = `url("${iconUrl(icon)}")`;
  return made;
}
