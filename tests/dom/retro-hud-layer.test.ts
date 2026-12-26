/**
 * The canvas-painted Retro HUD.
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RETRO_HUD_ICONS, RETRO_ICON_SIZE } from '../../js/modules/render/retro-hud-icons.ts';
import { RetroHudLayer, type RetroHudFrame } from '../../js/modules/render/retro-hud-layer.ts';
import { blocks, gauge, HUD_SLOT, label, slots, stripes } from '../../js/modules/render/retro-hud-parts.ts';

const FRAME: RetroHudFrame = { time: 0, reducedMotion: false };

afterEach(() => {
  vi.restoreAllMocks();
});

/** Width of one letter on the recorded canvas. */
const LETTER_WIDTH = 2;

interface Recording {
  readonly ctx: CanvasRenderingContext2D;
  readonly words: string[];
  /** Painted area per colour, in square pixels. */
  readonly area: Map<string, number>;
  readonly pictures: unknown[];
}

function recorder(): Recording {
  const words: string[] = [];
  const area = new Map<string, number>();
  const pictures: unknown[] = [];
  let colour = '';
  const ctx = new Proxy({}, {
    get: (_target, key) => (...args: unknown[]) => {
      if (key === 'measureText') return { width: String(args[0]).length * LETTER_WIDTH };
      if (key === 'fillText') words.push(String(args[0]));
      if (key === 'fillRect') area.set(colour, (area.get(colour) ?? 0) + Number(args[2]) * Number(args[3]));
      if (key === 'drawImage') pictures.push(args[0]);
      return undefined;
    },
    set: (_target, key, value) => {
      if (key === 'fillStyle') colour = String(value);
      return true;
    },
  }) as CanvasRenderingContext2D;
  return { ctx, words, area, pictures };
}

/** Paints `html`; labels are `labelWidth` pixels wide, everything else 80 by 60. */
function paint(html: string, frame = FRAME, labelWidth = 1): Recording {
  document.body.innerHTML = `<main>${html}</main>`;
  const recording = recorder();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recording.ctx);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function size(this: Element) {
    return new DOMRect(0, 0, this.className === 'hud-label' ? labelWidth : 80, 60);
  });
  const host = document.querySelector('main');
  if (host === null) throw new Error('no host');
  new RetroHudLayer(host).render(frame);
  return recording;
}

const dial = (attributes: string, seconds = ''): string =>
  `<ul><li class="power" data-hud="dial" ${attributes}><span class="power-seconds">${seconds}</span></li></ul>`;

describe('Retro HUD layer', () => {
  it('paints the words of a counter that has no picture', () => {
    const html = '<p class="hud-item"><span class="hud-label">Combo</span><span class="hud-value">12</span></p>';
    expect(paint(html, FRAME, 40).words).toEqual(['Combo 12']);
  });

  it('breaks words that are wider than their box into lines', () => {
    const html = '<p class="hud-item"><span class="hud-label">Mini-boss of the sector</span><span class="hud-value">level 90 (14 to go), so be ready</span></p>';
    expect(paint(html, FRAME, 40).words).toEqual(['Mini-boss of the sector level 90 (14', 'to go), so be ready']);
  });

  it('leaves out a label that is kept for screen readers only', () => {
    const html = '<p class="hud-item"><span class="hud-label">Combo</span><span class="hud-value">12</span></p>';
    expect(paint(html).words).toEqual(['12']);
  });

  it('paints a counter with its value and a bar with the number on it', () => {
    expect(paint('<p class="hud-item" data-hud="score"><span class="hud-value">120</span></p>').words).toEqual(['120']);
    const pool = paint('<p class="hud-item" data-hud="pool"><meter data-pool="hull" min="0" max="100" value="50"></meter><output class="hud-value">50 / 100</output></p>');
    expect(pool.words.at(-1)).toBe('50 / 100');
    expect(pool.area.get('#18763f')).toBeGreaterThan(0);
  });

  it('drops the spaces of a count that is wider than its box, and keeps those of one that fits', () => {
    const text = '100 / 100';
    const shown = (room: number): string[] => {
      const { ctx, words } = recorder();
      label(ctx, text, { x: 0, y: 0, w: text.length * LETTER_WIDTH + room, h: 20 }, 11, '#fff');
      return words;
    };
    expect(shown(0)).toEqual(['100 / 100']);
    expect(shown(-1)).toEqual(['100/100']);
  });

  it('gives each rank its colour', () => {
    // The styles set the colour and the stripes (css/components/rank-tag.css).
    const tag = (tone: string): string => `<p class="hud-item" data-hud="pilot" style="--tone: ${tone}; --stripes: 4"><span class="hud-value">Nova</span></p>`;
    expect(paint(tag('#5c9dff')).area.has('#5c9dff')).toBe(true);
    const elite = paint(tag('#ffd700'));
    expect(elite.area.has('#ffd700')).toBe(true);
    expect(elite.words).toEqual(['Nova']);
  });

  it('shows the seconds of a star in its gauge, and an icon in the others', () => {
    expect(paint(dial('data-dial="green" data-status="active"', '3')).words).toEqual(['3']);
    expect(paint(dial('data-dial="ion" data-status="ready"')).words).toEqual([]);
  });

  it('blinks a ready gauge once per second, and keeps it still with Reduce motion', () => {
    const ready = dial('data-dial="ion" data-status="ready"');
    const tone = (frame: RetroHudFrame): number => paint(ready, frame).area.get('#b98aff') ?? 0;
    const lit = tone(FRAME);
    expect(tone({ time: 0.7, reducedMotion: false })).toBeLessThan(lit);
    expect(tone({ time: 0.7, reducedMotion: true })).toBe(lit);
  });

  it('paints the mission, its target picture and the pause between waves', () => {
    const row = (mission: string, recharge: string, empty: string): string => `<ul class="mission" data-mission="${mission}" data-recharge="${recharge}">
      <li class="hud-item" data-hud="mission"></li>
      <li class="hud-item" data-hud="target" data-empty="${empty}"><canvas></canvas></li>
      <li class="hud-item" data-hud="goal"><output class="hud-value">0:12</output></li></ul>`;
    const hunt = paint(row('hunt', 'false', 'false'));
    expect(hunt.pictures).toHaveLength(1);
    expect(hunt.area.has('#3dff8f')).toBe(false);
    const waves = paint(row('waves', 'true', 'true'));
    expect(waves.pictures).toHaveLength(0);
    expect(waves.words).toEqual(['0:12']);
    expect(waves.area.has('#3dff8f')).toBe(true);
  });

  it('paints the name and the strength of a boss', () => {
    const boss = paint('<div class="boss-bar" data-vulnerable="true"><label>Skull Reaper</label><progress max="100" value="40"></progress></div>');
    expect(boss.words).toEqual(['Skull Reaper']);
    expect(boss.area.has('#ffd700')).toBe(true);
  });

  it('paints nothing for a hidden counter', () => {
    expect(paint('<div hidden><p class="hud-item" data-hud="score"><span class="hud-value">1</span></p></div>').words).toEqual([]);
  });
});

describe('Retro HUD parts', () => {
  const box = { x: 0, y: 0, w: 60, h: 60 };
  const area = (draw: (ctx: CanvasRenderingContext2D) => void, colour: string): number => {
    const recording = recorder();
    draw(recording.ctx);
    return recording.area.get(colour) ?? 0;
  };

  it('draws every icon on the same grid', () => {
    for (const rows of Object.values(RETRO_HUD_ICONS)) {
      expect(rows).toHaveLength(RETRO_ICON_SIZE);
      for (const row of rows) expect(row).toMatch(new RegExp(`^[#.]{${RETRO_ICON_SIZE}}$`));
    }
  });

  it('lights the share of the ring that is charged', () => {
    const lit = (charge: number): number => area((ctx) => { gauge(ctx, box, charge, 'tone', false); }, 'tone');
    expect(lit(0)).toBe(0);
    expect(lit(0.5) / lit(1)).toBeCloseTo(0.5, 1);
  });

  it('lights one slot per life and never more than there are', () => {
    const lit = (count: number): number => area((ctx) => { slots(ctx, { ...box, w: 200 }, 'life', 9, count, 'tone'); }, 'tone');
    expect(lit(6)).toBe(2 * lit(3));
    expect(lit(12)).toBe(lit(9));
  });

  it('keeps one block lit while anything is left', () => {
    const lit = (share: number): number => area((ctx) => { blocks(ctx, box, share, 'tone'); }, 'tone');
    expect(lit(0)).toBe(0);
    expect(lit(0.001)).toBeGreaterThan(0);
    expect(area((ctx) => { blocks(ctx, box, 1, 'tone'); }, HUD_SLOT)).toBe(0);
  });

  it('adds a stripe for each rank', () => {
    const lit = (count: number): number => area((ctx) => { stripes(ctx, 10, 10, count, 'tone'); }, 'tone');
    expect(lit(5)).toBe(5 * lit(1));
  });
});
