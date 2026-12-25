/**
 * The hangar of Modern, seen from above: an SVG floor in solid colours, and a
 * round pad that turns with the ship. No gradients, as the style asks.
 */
import { MODERN_SHIP_SPAN } from '../../../shared/modern-ship-span.ts';
import type { ShipArt } from '../render/modern-ship-pictures.ts';
import { PAD, type HangarScene } from './hangar-scene.ts';
import { STAGE } from './hangar-outfit.ts';

const SIZE = 262;
const PAD_RADIUS = 236;
const YELLOW = '#ffd43b';
const CYAN = '#7fe3ff';

const range = (count: number): number[] => Array.from({ length: count }, (_, index) => index);
const rect = (x: number, y: number, width: number, height: number, fill: string, round = 0): string =>
  `<rect x="${x.toString()}" y="${y.toString()}" width="${width.toString()}" height="${height.toString()}" rx="${round.toString()}" fill="${fill}"/>`;
const ring = (radius: number, fill: string, line = 'none', width = 0): string =>
  `<circle r="${radius.toString()}" fill="${fill}" stroke="${line}" stroke-width="${width.toString()}"/>`;
const svg = (box: string, content: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${content}</svg>`;

/** A wall with lamps, a console and crates; the right wall is its mirror image. */
const wall = (mirror: string): string => `<g${mirror}>${[
  rect(0, 0, 92, 540, '#10162e'),
  rect(88, 0, 5, 540, '#4d5fa8'),
  ...range(6).map((lamp) => rect(70, 30 + lamp * 90, 12, 42, lamp % 2 === 0 ? YELLOW : CYAN, 3)),
  rect(112, 110, 58, 70, '#2d3a70'), rect(122, 122, 38, 28, CYAN), rect(122, 158, 38, 6, YELLOW),
  rect(112, 396, 74, 74, '#2d3a70', 6), rect(120, 404, 58, 26, '#3f4f92', 3), rect(120, 436, 58, 26, '#3f4f92', 3),
  rect(118, 476, 50, 46, '#59412a', 6), rect(118, 494, 50, 8, YELLOW),
].join('')}</g>`;

const STARS = [[320, 18, 2], [372, 40, 1.5], [431, 14, 1.5], [498, 34, 2.5], [560, 12, 1.5], [611, 42, 2], [655, 16, 1.5]] as const;

function floor(): string {
  const tiles = range(45).map((tile) => {
    const [column, row] = [tile % 9, Math.floor(tile / 9)];
    return rect(column * 120 - 57, row * 110 - 49, 114, 104, (column + row) % 2 === 0 ? '#1f294f' : '#1c2549', 4);
  });
  const door = `<path d="M250 0H710L672 58H288Z" fill="#070a18"/><path d="M250 0L288 58H672L710 0" fill="none" stroke="${CYAN}" stroke-width="4"/>`;
  const stars = STARS.map(([x, y, radius]) => `<circle cx="${x.toString()}" cy="${y.toString()}" r="${radius.toString()}" fill="#fff"/>`);
  return svg(`0 0 ${STAGE.width.toString()} ${STAGE.height.toString()}`, [
    rect(0, 0, STAGE.width, STAGE.height, '#18203f'), ...tiles, door, ...stars, wall(''), wall(` transform="translate(${STAGE.width.toString()} 0) scale(-1 1)"`),
  ].join(''));
}

function pad(): string {
  const ticks = range(36).map((tick) => {
    const long = tick % 9 === 0;
    return `<rect x="-3" y="-224" width="6" height="${long ? '18' : '10'}" fill="${long ? YELLOW : '#7f90d8'}" transform="rotate(${(tick * 10).toString()})"/>`;
  });
  const arrows = range(4).map((arrow) => `<path d="M-14-184h28l-14-16z" fill="${YELLOW}" transform="rotate(${(arrow * 90 + 45).toString()})"/>`);
  const box = `${(-PAD_RADIUS).toString()} ${(-PAD_RADIUS).toString()} ${(PAD_RADIUS * 2).toString()} ${(PAD_RADIUS * 2).toString()}`;
  return svg(box, [ring(PAD_RADIUS, '#10162e'), ring(228, '#263261'), ring(200, '#1a2347', CYAN, 4), ring(128, 'none', '#3f4f92', 3), ...ticks, ...arrows].join(''));
}

/** An image over the stage; `width` is in stage units. */
function layer(source: string, width: number, x: number, y: number): HTMLImageElement {
  const image = document.createElement('img');
  image.alt = '';
  image.draggable = false;
  if (source !== '') image.src = `data:image/svg+xml,${encodeURIComponent(source)}`;
  image.style.width = `${((width / STAGE.width) * 100).toString()}%`;
  image.style.left = `${((x / STAGE.width) * 100).toString()}%`;
  image.style.top = `${((y / STAGE.height) * 100).toString()}%`;
  return image;
}

export class ModernScene implements HangarScene {
  readonly element = document.createElement('div');
  readonly shipSize = SIZE;
  readonly step = 0;
  readonly #ship = layer('', SIZE * MODERN_SHIP_SPAN, PAD.x, PAD.y);
  readonly #pad = layer(pad(), PAD_RADIUS * 2, PAD.x, PAD.y);

  constructor() {
    this.element.append(layer(floor(), STAGE.width, STAGE.width / 2, STAGE.height / 2), this.#pad, this.#ship);
  }

  show(ship: ShipArt): void {
    if (ship instanceof HTMLImageElement) this.#ship.src = ship.src;
  }

  turn(angle: number): void {
    for (const image of [this.#pad, this.#ship]) image.style.rotate = `${angle.toFixed(2)}deg`;
  }
}
