/**
 * The hangar of Retro, painted pixel by pixel on a small canvas that the page
 * shows four times as large. The ship turns in steps, as in an arcade game.
 */
import type { ShipArt } from '../render/modern-ship-pictures.ts';
import { RETRO_SHIP_PIXELS } from '../render/retro-ship-pixels.ts';
import { MODERN_SHIP_SPAN } from '../../../shared/modern-ship-span.ts';
import { PAD, type HangarScene } from './hangar-scene.ts';
import { STAGE } from './hangar-outfit.ts';

/** Stage units per canvas pixel. */
const PIXEL = 4;
const WIDTH = STAGE.width / PIXEL;
const HEIGHT = STAGE.height / PIXEL;
const MIDDLE = { x: PAD.x / PIXEL, y: PAD.y / PIXEL } as const;
/** One pixel of the ship covers this many canvas pixels. */
const SHIP_SCALE = 2;
const STEP = 22.5;

const INK = '#05060f';
const BLACK = '#000000';
const YELLOW = '#ffd700';
const MINT = '#7fffd4';
const RED = '#ff6b6b';
const STEEL = '#3a4070';
const STARS = [[70, 4], [83, 9], [96, 3], [110, 8], [128, 5], [141, 10], [155, 3], [167, 8]] as const;

type Fill = (colour: string, x: number, y: number, width: number, height: number) => void;

function paintWall(fill: Fill): void {
  fill(INK, 0, 0, 20, HEIGHT);
  fill(STEEL, 20, 0, 2, HEIGHT);
  for (let lamp = 0; lamp < 6; lamp++) fill(lamp % 2 === 0 ? YELLOW : RED, 15, 8 + lamp * 24, 3, 8);
  const crate = (x: number, y: number, light: string, dark: string): void => {
    fill(BLACK, x, y, 20, 20);
    fill(light, x + 1, y + 1, 18, 18);
    fill(dark, x + 3, y + 3, 14, 2);
    fill(dark, x + 3, y + 15, 14, 2);
    fill(dark, x + 9, y + 3, 2, 14);
  };
  crate(26, 100, '#8a5a2b', '#5b3714');
  crate(30, 78, STEEL, '#8f98c8');
  // A console with two lines of text and two lamps.
  fill(BLACK, 26, 26, 18, 20);
  fill('#0f3b46', 28, 28, 14, 10);
  fill(MINT, 30, 30, 6, 1);
  fill(MINT, 30, 33, 9, 1);
  fill(YELLOW, 28, 41, 3, 3);
  fill(RED, 33, 41, 3, 3);
}

function paintPad(fill: Fill): void {
  const octagon = (radius: number, colour: string): void => {
    for (let row = -radius; row < radius; row++) {
      const half = Math.min(radius, Math.round(radius * 1.42 - Math.abs(row + 0.5)));
      fill(colour, MIDDLE.x - half, MIDDLE.y + row, half * 2, 1);
    }
  };
  for (const [radius, colour] of [[58, BLACK], [56, YELLOW], [54, INK], [52, '#232b5c'], [38, STEEL], [37, '#1a1f40']] as const) octagon(radius, colour);
  for (const [x, y] of [[0, -53], [0, 53], [-53, 0], [53, 0]] as const) fill(RED, MIDDLE.x + x - 1, MIDDLE.y + y - 1, 3, 3);
  for (const [x, y] of [[-38, -38], [38, -38], [-38, 38], [38, 38]] as const) fill(MINT, MIDDLE.x + x - 1, MIDDLE.y + y - 1, 3, 3);
}

function paintHangar(fill: Fill): void {
  fill('#0b0e22', 0, 0, WIDTH, HEIGHT);
  for (let x = 0; x < WIDTH; x += 16) {
    for (let y = 0; y < HEIGHT; y += 16) {
      fill(((x + y) / 16) % 2 === 0 ? '#181e42' : '#141936', x, y, 15, 15);
      fill('#232b5c', x + 1, y + 1, 1, 1);
    }
  }
  // The open door with the stars outside.
  fill(BLACK, 64, 0, 112, 14);
  for (const [x, y] of STARS) fill('#ffffff', x, y, 1, 1);
  for (const x of [62, 176]) fill(MINT, x, 0, 2, 16);
  for (let x = 64; x < 176; x += 8) {
    fill(YELLOW, x, 14, 4, 2);
    fill(BLACK, x + 4, 14, 4, 2);
  }
  paintWall(fill);
  paintWall((colour, x, y, width, height) => {
    fill(colour, WIDTH - x - width, y, width, height);
  });
  paintPad(fill);
}

export class RetroScene implements HangarScene {
  readonly element = document.createElement('canvas');
  readonly shipSize = (RETRO_SHIP_PIXELS * SHIP_SCALE * PIXEL) / MODERN_SHIP_SPAN;
  readonly step = STEP;
  readonly #ctx: CanvasRenderingContext2D | null;
  readonly #floor = document.createElement('canvas');
  #ship: ShipArt | null = null;
  #angle = 0;

  constructor() {
    for (const canvas of [this.element, this.#floor]) {
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
    }
    this.#ctx = this.element.getContext('2d');
    const floor = this.#floor.getContext('2d');
    if (floor === null) return;
    paintHangar((colour, x, y, width, height) => {
      floor.fillStyle = colour;
      floor.fillRect(x, y, width, height);
    });
  }

  show(ship: ShipArt): void {
    this.#ship = ship;
    this.#paint();
  }

  turn(angle: number): void {
    const stepped = Math.round(angle / STEP) * STEP;
    if (stepped === this.#angle) return;
    this.#angle = stepped;
    this.#paint();
  }

  #paint(): void {
    const ctx = this.#ctx;
    if (ctx === null) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.#floor, 0, 0);
    if (this.#ship === null) return;
    const size = RETRO_SHIP_PIXELS * SHIP_SCALE;
    ctx.save();
    ctx.translate(MIDDLE.x, MIDDLE.y);
    ctx.rotate((this.#angle * Math.PI) / 180);
    ctx.drawImage(this.#ship, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
}
