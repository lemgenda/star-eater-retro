/** Beams of Modern as SVG lines, one element per stroke, kept from frame to frame. */
import type { Stroke } from './ship-module-painter.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';

export class ModernBeamLines {
  readonly #svg: SVGSVGElement;
  readonly #group: SVGGElement;
  readonly #lines: SVGLineElement[] = [];

  constructor(host: HTMLElement, depth: 'under' | 'over') {
    const doc = host.ownerDocument;
    this.#svg = doc.createElementNS(SVG_NS, 'svg');
    this.#svg.setAttribute('class', `modern-beams modern-beams-${depth}`);
    this.#svg.setAttribute('focusable', 'false');
    this.#svg.style.display = 'none';
    this.#group = doc.createElementNS(SVG_NS, 'g');
    this.#svg.append(this.#group);
    host.append(this.#svg);
  }

  render(all: readonly Stroke[], place: { readonly scale: number; readonly x: number; readonly y: number }): void {
    // A beam starts without length: a canvas draws nothing then, SVG would draw its round ends.
    const strokes = all.filter((stroke) => Math.hypot(stroke.to.x - stroke.from.x, stroke.to.y - stroke.from.y) > 0.01);
    // Without beams the browser has nothing to paint here.
    this.#svg.style.display = strokes.length === 0 ? 'none' : '';
    for (const line of this.#lines.splice(strokes.length)) line.remove();
    if (strokes.length === 0) return;
    this.#group.setAttribute('transform', `translate(${place.x.toFixed(2)} ${place.y.toFixed(2)}) scale(${place.scale.toFixed(4)})`);
    for (const [index, stroke] of strokes.entries()) {
      const line = this.#lines[index] ?? this.#add();
      const values = {
        x1: stroke.from.x.toFixed(2), y1: stroke.from.y.toFixed(2), x2: stroke.to.x.toFixed(2), y2: stroke.to.y.toFixed(2),
        stroke: stroke.color, 'stroke-width': stroke.width.toFixed(2), opacity: stroke.opacity.toFixed(3), 'stroke-dasharray': stroke.dash?.join(' ') ?? 'none',
      };
      for (const [name, value] of Object.entries(values)) if (line.getAttribute(name) !== value) line.setAttribute(name, value);
    }
  }

  #add(): SVGLineElement {
    const line = this.#svg.ownerDocument.createElementNS(SVG_NS, 'line');
    line.setAttribute('stroke-linecap', 'round');
    this.#lines.push(line);
    this.#group.append(line);
    return line;
  }
}
