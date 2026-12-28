/** The chart of the difficulty panel: threat by level for three kinds of player, beside the game as it is. */
import type { ThreatPoint } from './difficulty-forecast.ts';

const SVG = 'http://www.w3.org/2000/svg';
const LEFT = 44;
const RIGHT = 604;
const TOP = 20;
const BOTTOM = 226;
const GRID = 20;
/** The least distance of two names at the ends of their lines. */
const NAME_GAP = 17;
const LEVEL_MARKS = [76, 100, 125, 150, 175, 200];

export const LINES = [
  { id: 'strong', name: 'Strong' },
  { id: 'average', name: 'Average' },
  { id: 'weak', name: 'Weak' },
  { id: 'today', name: 'Today' },
] as const;

function shape(tag: string, attributes: Readonly<Record<string, string | number>>, text = ''): SVGElement {
  const made = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, String(value));
  if (text !== '') made.textContent = text;
  return made;
}

export class DifficultyChart {
  readonly #svg = document.createElementNS(SVG, 'svg');
  readonly #cross = shape('line', { y1: TOP, y2: BOTTOM, class: 'chart-cross', visibility: 'hidden' });
  #points: readonly ThreatPoint[] = [];

  /** Draws into `host`; `read` tells the numbers of the level under the pointer. */
  constructor(host: HTMLElement, read: HTMLElement) {
    const svg = this.#svg;
    svg.setAttribute('viewBox', '0 0 700 272');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Threat by level; the table under it has the numbers');
    host.append(svg);
    const idle = read.textContent;
    svg.addEventListener('pointermove', (e) => {
      const point = this.#nearest(e.clientX);
      if (point === null) return;
      const x = String(this.#x(point.level));
      this.#cross.setAttribute('x1', x);
      this.#cross.setAttribute('x2', x);
      this.#cross.setAttribute('visibility', 'visible');
      read.textContent = `Level ${String(point.level)}: ${LINES.map(({ id, name }) => `${name.toLowerCase()} ${String(Math.round(point[id]))}`).join(', ')}`;
    });
    svg.addEventListener('pointerleave', () => {
      this.#cross.setAttribute('visibility', 'hidden');
      read.textContent = idle;
    });
  }

  show(points: readonly ThreatPoint[]): void {
    this.#points = points;
    const last = points.at(-1);
    if (last === undefined) return;
    const highest = Math.max(60, ...points.flatMap((p) => LINES.map(({ id }) => p[id])));
    const top = Math.ceil(highest / GRID) * GRID;
    const y = (value: number): number => BOTTOM - (value / top) * (BOTTOM - TOP);
    const parts: SVGElement[] = [];
    for (let v = 0; v <= top; v += GRID) {
      parts.push(shape('line', { x1: LEFT, x2: RIGHT, y1: y(v), y2: y(v), class: 'chart-grid' }), shape('text', { x: LEFT - 8, y: y(v) + 4, 'text-anchor': 'end' }, String(v)));
    }
    for (const level of LEVEL_MARKS) parts.push(shape('text', { x: this.#x(level), y: BOTTOM + 20, 'text-anchor': 'middle' }, String(level)));
    parts.push(shape('text', { x: (LEFT + RIGHT) / 2, y: BOTTOM + 40, 'text-anchor': 'middle' }, 'Level'));
    let free = 0;
    for (const { id, name } of [...LINES].sort((a, b) => last[b.id] - last[a.id])) {
      const at = Math.max(free, y(last[id]));
      free = at + NAME_GAP;
      parts.push(
        shape('polyline', { points: points.map((p) => `${String(this.#x(p.level))},${String(y(p[id]))}`).join(' '), class: `chart-line is-${id}` }),
        shape('text', { x: RIGHT + 8, y: at + 4, class: 'chart-name' }, name),
      );
    }
    this.#svg.replaceChildren(...parts, this.#cross);
  }

  #x(level: number): number {
    const first = this.#points[0]?.level ?? 0;
    const last = this.#points.at(-1)?.level ?? 1;
    return LEFT + ((level - first) / (last - first)) * (RIGHT - LEFT);
  }

  #nearest(clientX: number): ThreatPoint | null {
    const box = this.#svg.getBoundingClientRect();
    const x = ((clientX - box.left) / box.width) * this.#svg.viewBox.baseVal.width;
    return [...this.#points].sort((a, b) => Math.abs(this.#x(a.level) - x) - Math.abs(this.#x(b.level) - x))[0] ?? null;
  }
}
