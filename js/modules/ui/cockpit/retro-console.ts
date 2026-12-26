/**
 * The buttons and switches of the cockpit in the Retro style, painted pixel
 * by pixel. A button has two frames, normal above lit; CSS shows the right
 * one and hides the canvas in the other styles.
 */
import { RETRO_ICONS } from '../retro-icons.ts';

/** The side of a button in canvas pixels: the icon in a frame of two pixels. */
const BUTTON_PIXELS = 20;
const SWITCH_PIXELS = 16;

const OUTLINE = '#05060f';
const LIVE = { light: '#a8b4e8', dark: '#2a3264', face: '#10143c' } as const;
const DEAD = { light: '#3a3f5c', dark: '#14172a', face: '#1c2038', icon: '#565d80' } as const;
/** Game modes, signing out and the staff tools are gold; the rest is blue. */
const ICON_COLOURS = { gold: '#ffc83d', blue: '#35d6ff' } as const;
export type IconColour = keyof typeof ICON_COLOURS;

const SWITCH_COLOURS: Readonly<Record<string, string>> = { w: '#ffffff', s: '#a8b4e8', h: '#6070b8', k: OUTLINE, g: '#3dff5a', o: '#2a3264' };
const SWITCH_ON = [
  '....ww..........', '...wwww.........', '....ss..........', '....ss..........', '....ss..........', '.kkkssskkk......',
  '.khhsshhsk..kkk.', '.khkkkkssk..kgk.', '.khkkkkssk..kkk.', '.kssssssskk.....', '.kkkkkkkkk......',
];
const SWITCH_OFF = [
  '................', '................', '................', '.kkkkkkkkk......', '.khhhhhhsk......', '.khkkkkssk..kkk.', '.khksskssk..kok.',
  '.kssssssskk.kkk.', '.kkkssskkk......', '....ss..........', '....ss..........', '...ssss.........', '....ss..........',
];

type Fill = (colour: string, x: number, y: number, w: number, h: number) => void;

function frame(fill: Fill, top: number, look: { readonly light: string; readonly dark: string; readonly face: string }): void {
  const n = BUTTON_PIXELS;
  // The corner pixels stay empty, so the button looks round.
  fill(OUTLINE, 1, top, n - 2, n);
  fill(OUTLINE, 0, top + 1, n, n - 2);
  fill(look.dark, 1, top + 1, n - 2, n - 2);
  fill(look.light, 1, top + 1, n - 2, 1);
  fill(look.light, 1, top + 1, 1, n - 2);
  fill(look.face, 2, top + 2, n - 4, n - 4);
}

function canvasOf(className: string, width: number, height: number, paint: (fill: Fill) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.className = className;
  canvas.width = width;
  canvas.height = height;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (ctx !== null) {
    paint((colour, x, y, w, h) => {
      ctx.fillStyle = colour;
      ctx.fillRect(x, y, w, h);
    });
  }
  return canvas;
}

export function retroButton(icon: keyof typeof RETRO_ICONS, colour: IconColour, later: boolean): HTMLCanvasElement {
  const rows = RETRO_ICONS[icon];
  const lit = ICON_COLOURS[colour];
  const draw = (fill: Fill, top: number, ink: string): void => {
    for (const [y, row] of rows.entries()) {
      for (let x = 0; x < row.length; x++) if (row[x] === '#') fill(ink, x + 2, top + y + 2, 1, 1);
    }
  };
  return canvasOf('console-pixels', BUTTON_PIXELS, BUTTON_PIXELS * 2, (fill) => {
    frame(fill, 0, later ? DEAD : LIVE);
    draw(fill, 0, later ? DEAD.icon : lit);
    frame(fill, BUTTON_PIXELS, { light: lit, dark: lit, face: lit });
    draw(fill, BUTTON_PIXELS, OUTLINE);
  });
}

export function retroSwitch(on: boolean): HTMLCanvasElement {
  return canvasOf('console-pixels', SWITCH_PIXELS, SWITCH_PIXELS, (fill) => {
    for (const [y, row] of (on ? SWITCH_ON : SWITCH_OFF).entries()) {
      for (let x = 0; x < row.length; x++) {
        const colour = SWITCH_COLOURS[row[x] ?? '.'];
        if (colour !== undefined) fill(colour, x, y, 1, 1);
      }
    }
  });
}
