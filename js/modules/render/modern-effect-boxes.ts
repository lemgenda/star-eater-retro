/**
 * The boxes the effects of Modern are made of: page elements in one solid
 * colour each, cut to a shape by CSS and moved by their transform (style
 * contract, section 1: HTML and CSS, no gradients). Boxes are kept and used
 * again, so a busy fight does not add and remove elements in every frame.
 * The sandbox shows its shield and jets with the same class.
 */
import type { Vec2 } from '../core/vec2.ts';

const point = (radius: number, angle: number): string =>
  `${(50 + 50 * radius * Math.cos(angle)).toFixed(1)}% ${(50 + 50 * radius * Math.sin(angle)).toFixed(1)}%`;

const polygon = (points: readonly string[]): string => `polygon(${points.join(', ')})`;

/** Uneven, but the same every time. */
const uneven = (i: number): number => ((i * 7) % 5) / 4;

/** The corners of a jagged star with `spikes` points. */
const spiked = (spikes: number, inner: number, size = 1): string[] =>
  Array.from({ length: spikes * 2 }, (_, i) => point(size * (i % 2 === 0 ? 0.8 + 0.2 * uneven(i) : inner), (i * Math.PI) / spikes));

/** A star with a smaller one cut out of it. */
const shell = (spikes: number, inner: number, hole: number): string => {
  const [outside, inside] = [spiked(spikes, inner), spiked(spikes, inner, hole)];
  return `polygon(evenodd, ${[...outside, ...outside.slice(0, 1), ...inside, ...inside.slice(0, 1)].join(', ')})`;
};

/** Loose splinters that point outward. The outline returns to the centre between two, which leaves nothing visible there. */
const splinters = (count: number, inner: number, half: number): string =>
  polygon(Array.from({ length: count }, (_, i) => {
    const angle = ((i + uneven(i) * 0.4) * Math.PI * 2) / count;
    const tip = 0.72 + 0.28 * uneven(i + 1);
    return ['50% 50%', point(tip * inner, angle), point(tip * 0.85, angle - half), point(tip, angle), point(tip * 0.85, angle + half), point(tip * inner, angle), '50% 50%'];
  }).flat());

/** Beams of light from the centre, all of one length. */
const rays = (count: number, half: number): string =>
  polygon(Array.from({ length: count }, (_, i) => {
    const angle = (i * Math.PI * 2) / count;
    return [point(0.24, angle - half), point(1, angle), point(0.24, angle + half), '50% 50%'];
  }).flat());

/** Outline of each shape; `null` is round. */
const OUTLINES = {
  disc: null,
  ring: null,
  star: polygon(spiked(11, 0.58)),
  shell: shell(11, 0.58, 0.66),
  splintersFew: splinters(5, 0.55, 0.1),
  splintersMany: splinters(11, 0.6, 0.07),
  rays: rays(8, 0.3),
  /** A flame: flat end on the left, tip on the right. */
  jet: polygon(['0% 0%', '35% 8%', '100% 50%', '35% 92%', '0% 100%']),
} as const;

export type EffectShape = keyof typeof OUTLINES;

/** One shape of an effect, in arena units. */
export interface EffectView {
  readonly shape: EffectShape;
  readonly color: string;
  /** The centre. */
  readonly at: Vec2;
  readonly width: number;
  /** As wide as it is high when left out. */
  readonly height?: number;
  readonly angle?: number;
  /** Prefer this to a changing width: it moves without painting again. */
  readonly scale?: number;
  readonly opacity?: number;
  /** Line width of a ring; the line is centred on the circle of `width`. */
  readonly line?: number;
}

/** How the arena lies in the page: CSS pixels per arena unit, and its corner with the screen shake. */
export interface ArenaPlace {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

export class ModernEffectBoxes {
  readonly #host: HTMLElement;
  readonly #depth: 'under' | 'over';
  readonly #boxes = new Map<EffectShape, HTMLElement[]>();

  /** `under`: below every object in `host`. */
  constructor(host: HTMLElement, depth: 'under' | 'over') {
    this.#host = host;
    this.#depth = depth;
  }

  render(views: readonly EffectView[], place: ArenaPlace): void {
    const used = new Map<EffectShape, number>();
    for (const view of views) {
      const index = used.get(view.shape) ?? 0;
      used.set(view.shape, index + 1);
      draw(this.#boxes.get(view.shape)?.[index] ?? this.#create(view.shape), view, place);
    }
    for (const [shape, boxes] of this.#boxes) for (const box of boxes.slice(used.get(shape) ?? 0)) box.hidden = true;
  }

  #create(shape: EffectShape): HTMLElement {
    const box = this.#host.ownerDocument.createElement('i');
    box.className = 'modern-effect';
    box.dataset['shape'] = shape;
    box.dataset['depth'] = this.#depth;
    const outline = OUTLINES[shape];
    if (outline !== null) {
      // The shape is cut inside the moving box: a cut on the box itself is made again in every frame.
      const cut = this.#host.ownerDocument.createElement('i');
      cut.className = 'modern-effect-cut';
      cut.style.clipPath = outline;
      box.append(cut);
    }
    this.#host.append(box);
    const boxes = this.#boxes.get(shape);
    if (boxes === undefined) this.#boxes.set(shape, [box]);
    else boxes.push(box);
    return box;
  }
}

function draw(box: HTMLElement, view: EffectView, place: ArenaPlace): void {
  const line = view.line ?? 0;
  const width = (view.width + line) * place.scale;
  const height = ((view.height ?? view.width) + line) * place.scale;
  const x = place.x + view.at.x * place.scale - width / 2;
  const y = place.y + view.at.y * place.scale - height / 2;
  const { style } = box;
  box.hidden = false;
  style.width = `${width.toFixed(1)}px`;
  style.height = `${height.toFixed(1)}px`;
  style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${(view.angle ?? 0).toFixed(3)}rad) scale(${(view.scale ?? 1).toFixed(3)})`;
  style.opacity = (view.opacity ?? 1).toFixed(3);
  style.color = view.color;
  if (view.shape === 'ring') style.borderWidth = `${(line * place.scale).toFixed(2)}px`;
}
