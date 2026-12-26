/** The cockpit in the Modern style: flat vector shapes in solid colours. */
import { COCKPIT_SHAPES, PICTURE, type Point, type Shape, type Tone } from './cockpit-shapes.ts';

const COLOURS: Readonly<Record<Tone, string>> = {
  hull: '#0a0e20', roof: '#141a36', post: '#1b2347', sill: '#1b2347', frame: '#26305c', innerFrame: '#4a5da6', glass: '#04060f',
  star: '#cfdcff', planet: '#2f6bd6', bezel: '#161d3b', innerBezel: '#2c3868', mapScreen: '#061a2e', pilotScreen: '#1a1608',
  orbit: '#2a8fc4', sun: '#ffd23f', nodeWhite: '#e8f6ff', nodeRed: '#ff5f73', nodeBlue: '#3fe0ff', grid: '#4d4116', mark: '#ffd23f',
  hinge: '#4a5da6', ledge: '#2d3969', plate: '#0a0e20', side: '#161d3b', panel: '#212b55', front: '#1a2246', lowerFront: '#161d3b',
  foot: '#0e1329', edge: '#4256a0', stickEdge: '#5b72c4', rim: '#8aa0ee', mapRim: '#2ba8e0', pilotRim: '#c79a1c', stick: '#0c1126',
  grip: '#1d2650', hat: '#4a5da6', red: '#ff4d62', green: '#6dff7a', blue: '#4fb4ff', off: '#2c3868', bolt: '#6f86d6',
};
const PLANET_NIGHT = '#1c4391';
const PLANET_RING = '#ffd23f';

const SVG = 'http://www.w3.org/2000/svg';

export function svg(tag: string, attributes: Readonly<Record<string, string | number>>): SVGElement {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  return node;
}

export const pathOf = (points: readonly Point[]): string => `M${points.map((p) => p.join(' ')).join('L')}`;

function planet([x, y]: Point, r: number, colour: string): SVGElement[] {
  // The lit side is a crescent: along the edge, then back on a wider arc.
  const crescent = `M${String(x - r)} ${String(y)}a${String(r)} ${String(r)} 0 0 1 ${String(r * 1.5)} ${String(-r * 0.86)}` +
    `a${String(r * 1.15)} ${String(r * 1.15)} 0 0 0 ${String(-r * 0.9)} ${String(r * 1.75)}a${String(r)} ${String(r)} 0 0 1 ${String(-r * 0.6)} ${String(-r * 0.89)}z`;
  return [
    svg('circle', { cx: x, cy: y, r, fill: PLANET_NIGHT }),
    svg('path', { d: crescent, fill: colour }),
    svg('path', { d: pathOf([[x - 96, y + 30], [x + 100, y - 34]]), stroke: PLANET_RING, 'stroke-width': 4 }),
  ];
}

function draw(shape: Shape): SVGElement[] {
  const colour = COLOURS[shape.tone];
  switch (shape.type) {
    case 'area':
      return [svg('path', { d: `${pathOf(shape.points)}Z`, fill: colour, ...(shape.edge === undefined ? {} : { stroke: COLOURS[shape.edge], 'stroke-width': 2 }) })];
    case 'line':
      return [svg('path', { d: pathOf(shape.points), fill: 'none', stroke: colour, 'stroke-width': 2 })];
    case 'oval': {
      const paint = shape.filled ? { fill: colour } : { fill: 'none', stroke: colour, 'stroke-width': 1.5 };
      return [svg('ellipse', { cx: shape.at[0], cy: shape.at[1], rx: shape.rx, ry: shape.ry, ...paint })];
    }
    case 'star': {
      const side = shape.bright ? 3.2 : 1.6;
      return [svg('rect', { x: shape.at[0], y: shape.at[1], width: side, height: side, fill: colour })];
    }
    case 'planet':
      return planet(shape.at, shape.radius, colour);
  }
}

export function modernCockpit(): SVGElement {
  const root = svg('svg', { viewBox: `0 0 ${String(PICTURE.width)} ${String(PICTURE.height)}`, preserveAspectRatio: 'none', class: 'cockpit-vector' });
  root.append(...COCKPIT_SHAPES.flatMap(draw));
  return root;
}
