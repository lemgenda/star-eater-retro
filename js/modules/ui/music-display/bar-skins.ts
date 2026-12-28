/**
 * The bars of the music display in each style: lamps in blocks (Retro), flat
 * bars (Modern), glowing bars (Futuristic). Sizes are in CSS pixels; the frame
 * and the text around the bars are CSS (css/components/music-display.css).
 */
import type { VisualStyleId } from '../../../../shared/visual-styles.ts';
import type { BarLevels } from './bar-levels.ts';
import type { DisplayTone } from './display-state.ts';

interface BarPicture {
  readonly width: number;
  readonly height: number;
  readonly levels: BarLevels;
  readonly tone: DisplayTone;
}

type Skin = (g: CanvasRenderingContext2D, picture: BarPicture) => void;

const LAMP = 4;
const LAMP_GAP = 2;
const UNLIT = '#111a30';
/** Colour of a lamp from this share of the height on, highest first. */
const LAMPS: Readonly<Record<DisplayTone, readonly (readonly [number, string])[]>> = {
  calm: [[0.8, '#ff4fd8'], [0.6, '#ffc233'], [0.3, '#2ff3e0'], [0, '#3dff7a']],
  alarm: [[0.7, '#ffd54a'], [0.4, '#ff5a7a'], [0, '#ff2a5a']],
  quiet: [[0, '#4a5a78']],
};

/** Left edge and width of bar `i`, on whole pixels. */
function slot(i: number, count: number, width: number, gap: number): readonly [number, number] {
  const left = Math.round((i * (width + gap)) / count);
  return [left, Math.max(1, Math.round(((i + 1) * (width + gap)) / count) - gap - left)];
}

const gapOf = (width: number): number => (width < 160 ? 1 : 3);

const retro: Skin = (g, { width, height, levels, tone }) => {
  const rows = Math.max(1, Math.floor((height + LAMP_GAP) / (LAMP + LAMP_GAP)));
  const count = levels.bars.length;
  for (let row = 0; row < rows; row += 1) {
    const lit = LAMPS[tone].find(([from]) => row / rows >= from)?.[1] ?? UNLIT;
    const y = height - (row + 1) * (LAMP + LAMP_GAP) + LAMP_GAP;
    for (let i = 0; i < count; i += 1) {
      const [x, wide] = slot(i, count, width, gapOf(width));
      const on = row < Math.round((levels.bars[i] ?? 0) * rows) || row === Math.min(rows - 1, Math.round((levels.caps[i] ?? 0) * rows));
      g.fillStyle = on ? lit : UNLIT;
      g.fillRect(x, y, wide, LAMP);
    }
  }
};

const FLAT: Readonly<Record<DisplayTone, readonly [string, string]>> = {
  calm: ['#00e5ff', '#ff2a85'],
  alarm: ['#ff2a5a', '#ff8a3d'],
  quiet: ['#5f7196', '#5f7196'],
};
/** The treble has a colour of its own from this share of the bars on. */
const TREBLE_FROM = 0.65;
const CAP = 2;

const modern: Skin = (g, { width, height, levels, tone }) => {
  const count = levels.bars.length;
  const room = height - CAP - 1;
  for (let i = 0; i < count; i += 1) {
    const [x, wide] = slot(i, count, width, gapOf(width));
    const bar = Math.max(CAP, (levels.bars[i] ?? 0) * room);
    g.fillStyle = '#16224a';
    g.fillRect(x, 0, wide, height);
    g.fillStyle = FLAT[tone][i < count * TREBLE_FROM ? 0 : 1];
    g.fillRect(x, height - bar, wide, bar);
    g.fillStyle = '#ffffff';
    g.fillRect(x, height - Math.max(bar, (levels.caps[i] ?? 0) * room) - CAP - 1, wide, CAP);
  }
};

/** From the foot of a bar to its top. */
const GLOW: Readonly<Record<DisplayTone, readonly string[]>> = {
  calm: ['#19d3ff', '#7a8cff', '#ff4fd8'],
  alarm: ['#ff2a5a', '#ffb35c'],
  quiet: ['#2a5266', '#5b8297'],
};

const futuristic: Skin = (g, { width, height, levels, tone }) => {
  const count = levels.bars.length;
  const room = height - CAP - 1;
  const light = g.createLinearGradient(0, height, 0, 0);
  const colours = GLOW[tone];
  for (const [i, colour] of colours.entries()) light.addColorStop(i / (colours.length - 1), colour);
  for (let i = 0; i < count; i += 1) {
    const [x, wide] = slot(i, count, width, gapOf(width));
    const bar = Math.max(CAP, (levels.bars[i] ?? 0) * room);
    g.fillStyle = light;
    // A wider, faint bar is the glow: a blurred shadow costs far more.
    if (tone !== 'quiet') {
      g.globalAlpha = 0.28;
      g.fillRect(x - 1, height - bar - 1, wide + 2, bar + 1);
    }
    g.globalAlpha = 1;
    g.fillRect(x, height - bar, wide, bar);
    g.globalAlpha = tone === 'quiet' ? 0.35 : 0.9;
    g.fillStyle = '#e9fbff';
    g.fillRect(x, height - Math.max(bar, (levels.caps[i] ?? 0) * room) - CAP, wide, 1);
  }
  g.globalAlpha = 1;
};

export const BAR_SKINS: Readonly<Record<VisualStyleId, Skin>> = { retro, modern, futuristic };
