/**
 * Where everything on the start screen stands, from the size of the window.
 * The buttons lie on the painted panels of the cockpit and follow their tilt.
 * On a phone the picture is stretched until every panel holds buttons of
 * finger size. A window that is too small, held upright or shown with large
 * text gets no picture: the page becomes a plain list of named buttons.
 */
import type { VisualStyleId } from '../../../../shared/visual-styles.ts';
import { PICTURE, SIDE_GLASS, type Point, type SideScreen } from './cockpit-shapes.ts';

export const CONSOLE_GROUPS = ['modes', 'player', 'account', 'help', 'tools', 'sound'] as const;
export type ConsoleGroup = (typeof CONSOLE_GROUPS)[number];

/** A button: its middle and side in pixels, and its turn in degrees. */
export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly turn: number;
}

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface CockpitScene {
  readonly phone: boolean;
  /** Desktop: pixels to a unit of the picture; phones: 1. */
  readonly scale: number;
  readonly picture: Box;
  /** From units of the picture to pixels of the window. */
  readonly place: (point: Point) => Point;
  readonly spot: (group: ConsoleGroup, order: number) => Spot;
  /** The decorative switch over a game mode. */
  readonly toggle: (order: number) => Spot;
  /** The corners of the text on a side screen, or null where too little of it is seen. */
  readonly side: (screen: SideScreen) => readonly Point[] | null;
  readonly plate: Box;
  /** The square logo in the front window. */
  readonly logo: Box;
  readonly startWindow: Box & { readonly zoom: number };
}

export interface ViewSize {
  readonly width: number;
  readonly height: number;
  /** The size of text against the normal one; players and browsers can enlarge it. */
  readonly textScale: number;
}

/** The middle of the glass of the front window, at its upper and lower edge (cockpit-shapes.ts). */
const FRONT_GLASS = { top: [668, -5], bottom: [668, 324] } as const;
const LOGO_SHARE = 0.86;

const MIN = { width: 560, height: 300, textScale: 1.25 } as const;
const PHONE = { width: 900, height: 500 } as const;
/** The largest and smallest side of a button on a phone, and the row of the seven modes in the picture. */
const FINGER = 44;
const MODES = { count: 7, left: 463, width: 399 } as const;
/** How steep the side panels are in the picture. */
const TILT = 0.26;
/** Retro buttons are 20 pixels wide and enlarged by whole numbers. */
const RETRO_BUTTON = 20;
const RETRO_SWITCH = 16;

type Units = readonly [x: number, y: number, size: number, turn: number];

function deskUnits(group: ConsoleGroup, order: number, style: VisualStyleId): Units {
  const prepared = style === 'futuristic';
  switch (group) {
    case 'modes':
      return [492 + order * 56.7, 542, 52, 0];
    case 'player':
      return [508 + order * 98, 652, 84, 0];
    case 'account':
      return order === 0 ? [262, 556, 60, -15] : order === 1 ? [332, 537, 60, -15] : [297, 547, 64, -15];
    case 'help':
      return prepared ? [984 + order * 53, 533 + order * 14, 50, 15] : [984 + order * 52, 532 + order * 14, 46, 15];
    case 'tools':
      return prepared ? [968 + order * 64, 655 + order * 18, 56, 15] : [982 + order * 64, 660 + order * 17, 56, 15];
    case 'sound':
      return [276 + order * 64, 675 - order * 18, 56, -15];
  }
}

/** Where a side panel starts on a phone, in units; its buttons go outwards from there. */
const PHONE_PANELS = {
  account: { at: [333, 540], out: -1 },
  sound: { at: [333, 645], out: -1 },
  help: { at: [976, 536], out: 1 },
  tools: { at: [976, 645], out: 1 },
} as const;

/** The matrix that fits a box of `width` by `height` into four corners, as on a screen seen from the side. */
export function onSurface(width: number, height: number, corners: readonly Point[]): string {
  const [[x0, y0] = [0, 0], [x1, y1] = [0, 0], [x2, y2] = [0, 0], [x3, y3] = [0, 0]] = corners;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det;
  const h = (dx1 * sy - sx * dy1) / det;
  const m = [
    (x1 - x0 + g * x1) / width, (y1 - y0 + g * y1) / width, 0, g / width,
    (x3 - x0 + h * x3) / height, (y3 - y0 + h * y3) / height, 0, h / height,
    0, 0, 1, 0,
    x0, y0, 0, 1,
  ];
  return `matrix3d(${m.map((v) => String(Number(v.toFixed(8)))).join(', ')})`;
}

/** Null where the plain list takes the place of the cockpit. */
export function cockpitScene(view: ViewSize, style: VisualStyleId): CockpitScene | null {
  const { width: w, height: h } = view;
  if (w < MIN.width || h < MIN.height || w < h || view.textScale >= MIN.textScale) return null;
  const phone = h < PHONE.height || w < PHONE.width;
  const cover = Math.max(w / PICTURE.width, h / PICTURE.height);
  const zx = phone ? w / Math.min(1017, Math.max(905, w / 0.83)) : cover;
  const zy = phone ? Math.max(0.64, h / 716) : cover;
  const top = phone ? Math.max(0, 716 * zy - h) : Math.min(PICTURE.height * cover - h, 80 * cover);
  const left = (w - PICTURE.width * zx) / 2;
  const place = ([x, y]: Point): Point => [x * zx + left, y * zy - top];
  const retro = style === 'retro';
  /** The left end of the window in units of the picture. */
  const start = -left / zx;

  const phoneSize = Math.min(FINGER, (MODES.width * zx) / MODES.count - 2);
  const phoneSpot = (group: ConsoleGroup, order: number): Spot => {
    if (group === 'modes') {
      const [x, y] = place([MODES.left + (MODES.width / MODES.count) * (order + 0.5), 537]);
      return { x, y, size: phoneSize, turn: 0 };
    }
    if (group === 'player') {
      const [x, y] = place([MODES.left + MODES.width / MODES.count / 2, 629]);
      return { x: x + order * (phoneSize + 32), y, size: phoneSize, turn: 0 };
    }
    const { at, out } = PHONE_PANELS[group];
    // Sign up and mute music are the outer ones; signing out stands where signing in did.
    const steps = out === 1 ? order : group === 'account' && order === 2 ? 0 : 1 - order;
    const step = phoneSize + (phoneSize < FINGER - 1 ? 2 : 4);
    const slope = (TILT * zy) / zx;
    const [x, y] = place(at);
    return { x: x + out * steps * step, y: y + steps * step * slope, size: phoneSize, turn: retro ? 0 : (out * Math.atan(slope) * 180) / Math.PI };
  };
  const deskSpot = (group: ConsoleGroup, order: number): Spot => {
    const [ux, uy, side, turn] = deskUnits(group, order, style);
    const [x, y] = place([ux, uy]);
    if (!retro) return { x, y, size: side * cover, turn };
    // Whole pixels only, and nothing is turned.
    return { x: Math.round(x), y: Math.round(y), size: Math.max(2, Math.floor((side * cover) / RETRO_BUTTON + 0.35)) * RETRO_BUTTON, turn: 0 };
  };
  const spot = phone ? phoneSpot : deskSpot;

  return {
    phone,
    scale: phone ? 1 : cover,
    picture: { left, top: -top, width: PICTURE.width * zx, height: PICTURE.height * zy },
    place,
    spot,
    toggle: (order) => {
      const { x } = spot('modes', order);
      const [, y] = place([0, phone ? 486 : 493]);
      if (!retro) return { x, y, size: phone ? 19 : 38 * cover, turn: 0 };
      const size = phone ? 24 : Math.max(2, Math.round((38 * cover) / RETRO_SWITCH)) * RETRO_SWITCH;
      return { x: x + size / RETRO_SWITCH, y: y + (phone ? 3 : 0), size, turn: 0 };
    },
    side: (screen) => {
      if (234 - start < 170) return null;
      const end = PICTURE.width - start;
      if (retro) {
        const [x, y] = screen === 'map' ? [16, place([0, 112])[1]] : place([1092, phone ? 112 : 172]);
        const [bw, bh] = [250 * (phone ? 1 : cover), 190 * (phone ? 1 : cover)];
        return [[x, y], [x + bw, y], [x + bw, y + bh], [x, y + bh]];
      }
      const corners: readonly Point[] = screen === 'map'
        ? [[start + 10, 150], [232, 146], [330, 322], [start + 10, 392]]
        : [[1100, 112], [end, 112], [end, 408], [1000, 326]];
      return corners.map(place);
    },
    plate: boxOf(place([539, 395]), place([789, 423])),
    logo: logoBox(place(FRONT_GLASS.top), place(FRONT_GLASS.bottom)),
    startWindow: startWindow(w, h, phone, cover, place),
  };
}

const boxOf = ([left, top]: Point, [right, bottom]: Point): Box => ({ left, top, width: right - left, height: bottom - top });

/** As large as fits into the glass that is seen, with room on every side. */
function logoBox([x, glassTop]: Point, [, bottom]: Point): Box {
  const top = Math.max(0, glassTop);
  const size = (bottom - top) * LOGO_SHARE;
  return { left: x - size / 2, top: (top + bottom - size) / 2, width: size, height: size };
}

/** In the front window, above the name of the ship; on a phone down to the switches. */
function startWindow(w: number, h: number, phone: boolean, cover: number, place: (p: Point) => Point): Box & { readonly zoom: number } {
  const zoom = phone ? 1 : Math.max(1, cover * 0.95);
  const top = 6;
  const width = Math.min(w - 16, Math.max(540 * cover, phone ? 590 : 520));
  const [, consoleTop] = place([0, phone ? 466 : 384]);
  const height = Math.min(h - 12, consoleTop - 8);
  return { left: (w - width) / 2 / zoom, top: top / zoom, width: width / zoom, height: height / zoom, zoom };
}

/** The corners of a side screen, for the light on it. */
export const glassOf = (scene: Pick<CockpitScene, 'place'>, side: SideScreen): readonly Point[] => SIDE_GLASS[side].map(scene.place);
