/**
 * Icon buttons of the Retro style, painted on a canvas pixel by pixel. Every
 * button with a `data-icon` gets one small canvas with two frames, normal
 * above hover; CSS shows the right one and hides the canvas in other styles.
 */
import { RETRO_ICON_SIZE, RETRO_ICONS } from './retro-icons.ts';

/** Edge of one frame in canvas pixels: the icon and a plate of four pixels round it. */
export const FRAME = RETRO_ICON_SIZE + 8;

interface Palette {
  readonly edge: string;
  readonly light: string;
  readonly dark: string;
  readonly face: string;
  readonly icon: string;
}

const NORMAL: Palette = { edge: '#05060f', light: '#8f98c8', dark: '#3a4070', face: '#171a36', icon: '#f4f4ff' };
const HOVER: Palette = { edge: '#05060f', light: '#fff3b0', dark: '#b07a00', face: '#4a3200', icon: '#ffd23f' };
const CLOSE_ICON = { normal: '#ff6b6b', hover: '#ffb3b3' } as const;

const isRetroIcon = (name: string): name is keyof typeof RETRO_ICONS => Object.hasOwn(RETRO_ICONS, name);

function paintFrame(ctx: CanvasRenderingContext2D, top: number, rows: readonly string[], colours: Palette): void {
  const fill = (colour: string, x: number, y: number, w: number, h: number): void => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, top + y, w, h);
  };
  // A dark outline with its corner pixels left out, a lit bevel, then the face.
  fill(colours.edge, 1, 0, FRAME - 2, FRAME);
  fill(colours.edge, 0, 1, FRAME, FRAME - 2);
  fill(colours.dark, 1, 1, FRAME - 2, FRAME - 2);
  fill(colours.light, 1, 1, FRAME - 3, 1);
  fill(colours.light, 1, 1, 1, FRAME - 3);
  fill(colours.face, 2, 2, FRAME - 4, FRAME - 4);
  for (const [y, row] of rows.entries()) {
    for (let x = 0; x < row.length; x++) if (row[x] === '#') fill(colours.icon, x + 4, y + 4, 1, 1);
  }
}

/** Adds the painted canvas to every icon button under `root` that has none yet. */
export function paintRetroIcons(root: ParentNode = document): void {
  for (const button of root.querySelectorAll<HTMLElement>('[data-icon]:not(.console-button)')) {
    const name = button.dataset['icon'] ?? '';
    if (!isRetroIcon(name)) throw new Error(`No Retro icon for the button "${name}"`);
    if (button.querySelector('canvas') !== null) continue;
    const canvas = document.createElement('canvas');
    canvas.className = 'retro-icon';
    canvas.width = FRAME;
    canvas.height = FRAME * 2;
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    if (ctx !== null) {
      const rows = RETRO_ICONS[name];
      const close = name === 'close';
      paintFrame(ctx, 0, rows, close ? { ...NORMAL, icon: CLOSE_ICON.normal } : NORMAL);
      paintFrame(ctx, FRAME, rows, close ? { ...HOVER, icon: CLOSE_ICON.hover } : HOVER);
    }
    button.prepend(canvas);
  }
}
