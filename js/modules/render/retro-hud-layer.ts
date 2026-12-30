/**
 * The Retro HUD, painted in pixels over the live DOM HUD. The DOM keeps every
 * value, the words for screen readers and the places (css/components/hud-layout.css);
 * this layer reads them and paints.
 */
import { ROLES } from '../../../shared/roles.ts';
import type { RetroHudIcon } from './retro-hud-icons.ts';
import { blocks, gauge, hudFont, HUD_PIXEL, HUD_SLOT, icon, label, plate, rankSign, slots, stripes, type Box } from './retro-hud-parts.ts';
import { roleSign } from './retro-role-signs.ts';

const HUD_SELECTOR = '.hud-item, .power, .boss-bar';
const TEXT = '#f5f5f5';
const CYAN = '#35d6ff';
const GOLD = '#ffd700';
const RED = '#ff5b6e';
const GREEN = '#3dff8f';
const PINK = '#ff4fd8';
const LIFE_SLOTS = 9;
const STAR_SLOTS = 10;

interface Look {
  readonly icon: RetroHudIcon;
  readonly tone: string;
}

/** Counters with an icon and a value, and the bars with a number on them. */
const COUNTERS: Readonly<Record<string, Look>> = {
  score: { icon: 'star', tone: CYAN },
  level: { icon: 'level', tone: CYAN },
  ammo: { icon: 'ammo', tone: GOLD },
};
const POOLS: Readonly<Record<string, Look & { readonly bar: string }>> = {
  shield: { icon: 'shield', tone: CYAN, bar: '#1a66ab' },
  hull: { icon: 'hull', tone: GREEN, bar: '#18763f' },
  energy: { icon: 'energy', tone: PINK, bar: '#a02585' },
};
/** Gauges by `data-dial`; the Shield has none. */
const DIALS: Readonly<Record<string, Look>> = {
  ion: { icon: 'ion', tone: '#b98aff' },
  beam: { icon: 'beam', tone: PINK },
  green: { icon: 'star', tone: GREEN },
  blue: { icon: 'star', tone: '#5c9dff' },
};
const SHIELD_DIAL: Look = { icon: 'shield', tone: CYAN };
const MISSIONS: Readonly<Record<string, RetroHudIcon>> = { killAll: 'killAll', hunt: 'hunt', survive: 'survive', waves: 'waves', bosses: 'bosses' };

/** The text of `selector`, or null when it is kept for screen readers only (clipped to one pixel). */
function shownText(item: HTMLElement, selector: string): string | null {
  const node = item.querySelector<HTMLElement>(selector);
  return node === null || node.getBoundingClientRect().width === 1 ? null : node.textContent.trim();
}

const variable = (item: HTMLElement, name: string): number => Number(item.style.getPropertyValue(name)) || 0;
const inset = (box: Box, left: number, right: number, top = 0): Box => ({ x: box.x + left, y: box.y + top, w: box.w - left - right, h: box.h - 2 * top });

export interface RetroHudFrame {
  /** Seconds the game has been drawn. */
  readonly time: number;
  readonly reducedMotion: boolean;
}

export class RetroHudLayer {
  readonly #host: HTMLElement;
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  #disposed = false;

  constructor(host: HTMLElement) {
    this.#host = host;
    this.#canvas = host.ownerDocument.createElement('canvas');
    this.#canvas.className = 'retro-hud-layer';
    this.#canvas.setAttribute('aria-hidden', 'true');
    this.#canvas.setAttribute('focusable', 'false');
    const ctx = this.#canvas.getContext('2d');
    if (ctx === null) throw new Error('Canvas 2D is not available for Retro HUD');
    this.#ctx = ctx;
    this.#canvas.hidden = true;
    host.append(this.#canvas);
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#canvas.remove();
  }

  /** Paints the HUD for one frame; null hides the layer. */
  render(frame: RetroHudFrame | null): void {
    if (this.#disposed) return;
    this.#canvas.hidden = frame === null;
    if (frame === null) return;
    const bounds = this.#host.getBoundingClientRect();
    const dpr = globalThis.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(bounds.width * dpr));
    const height = Math.max(1, Math.round(bounds.height * dpr));
    if (this.#canvas.width !== width) this.#canvas.width = width;
    if (this.#canvas.height !== height) this.#canvas.height = height;
    this.#canvas.style.width = `${bounds.width}px`;
    this.#canvas.style.height = `${bounds.height}px`;
    this.#ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.#ctx.clearRect(0, 0, bounds.width, bounds.height);
    this.#ctx.imageSmoothingEnabled = false;
    // Half of each second a ready gauge has its outer line; with Reduce motion it stays.
    const lit = frame.reducedMotion || frame.time % 1 < 0.5;
    for (const item of this.#host.querySelectorAll<HTMLElement>(HUD_SELECTOR)) {
      if (item.hidden || item.closest('[hidden]') !== null) continue;
      const rect = item.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const box = { x: Math.round(rect.left - bounds.left), y: Math.round(rect.top - bounds.top), w: Math.round(rect.width), h: Math.round(rect.height) };
      this.#item(item, box, Number.parseFloat(getComputedStyle(item).fontSize) || 10, lit);
    }
  }

  #item(item: HTMLElement, box: Box, size: number, lit: boolean): void {
    const ctx = this.#ctx;
    const kind = item.dataset['hud'] ?? '';
    const middle = box.y + box.h / 2;
    const unit = Math.max(1, Math.round(box.h / 18));
    if (kind === 'level' && item.closest<HTMLElement>('.hud')?.dataset['lemnet'] === 'true') {
      plate(ctx, box, RED);
      label(ctx, `${shownText(item, '.hud-label') ?? ''} ${shownText(item, '.hud-value') ?? ''}`.trim(), inset(box, 4, 4), size, RED);
      return;
    }
    const counter = COUNTERS[kind];
    if (counter !== undefined) {
      plate(ctx, box, counter.tone);
      icon(ctx, counter.icon, box.x + box.h * 0.5, middle, unit, counter.tone);
      label(ctx, shownText(item, '.hud-value') ?? '', inset(box, box.h * 0.95, 4), size, TEXT);
      return;
    }
    switch (kind) {
      case 'mode': {
        const row = item.closest<HTMLElement>('.hud')?.dataset;
        const lemnet = row?.['lemnet'] === 'true';
        const tone = lemnet ? GOLD : CYAN;
        plate(ctx, box, tone);
        icon(ctx, lemnet ? 'lemnet' : row?.['mode'] === 'endless' ? 'endless' : 'campaign', box.x + box.w / 2, middle, unit, tone);
        break;
      }
      case 'pilot': {
        const { count, tone } = rankSign(item);
        plate(ctx, box, tone);
        stripes(ctx, box.x + box.h * 0.5, middle, count, tone);
        const role = ROLES.find((name) => name === item.querySelector<HTMLElement>('.role-icon')?.dataset['role']);
        if (role !== undefined) roleSign(ctx, role, box.x + box.h * 1.25, middle, unit);
        label(ctx, shownText(item, '.hud-value') ?? '', inset(box, box.h * (role === undefined ? 0.9 : 1.7), 4), size, TEXT);
        break;
      }
      case 'lives': {
        const tone = item.dataset['warn'] === 'true' ? RED : CYAN;
        plate(ctx, box, tone);
        slots(ctx, inset(box, 6, 6), 'life', LIFE_SLOTS, variable(item, '--pips'), tone);
        break;
      }
      case 'stars':
        plate(ctx, box, GOLD);
        slots(ctx, inset(box, 6, 6), 'star', STAR_SLOTS, variable(item, '--pips'), GOLD);
        break;
      case 'pool':
        this.#pool(item, box, size, unit);
        break;
      case 'dial':
        this.#dial(item, box, size, lit);
        break;
      case 'radar': {
        const on = item.dataset['status'] !== 'locked';
        const tone = on ? GREEN : '#5a678f';
        plate(ctx, box, tone);
        icon(ctx, 'radar', box.x + box.h * 0.6, middle, unit, tone);
        ctx.fillStyle = on ? GREEN : HUD_SLOT;
        ctx.fillRect(box.x + box.w - 7 * HUD_PIXEL, Math.round(middle - box.h * 0.22), 3 * HUD_PIXEL, Math.round(box.h * 0.44));
        break;
      }
      case 'mission': {
        const name = MISSIONS[item.closest<HTMLElement>('.mission')?.dataset['mission'] ?? ''];
        plate(ctx, box, GOLD);
        if (name !== undefined) icon(ctx, name, box.x + box.w / 2, middle, unit, GOLD);
        break;
      }
      case 'target': {
        const empty = item.dataset['empty'] === 'true';
        plate(ctx, box, empty ? HUD_SLOT : RED);
        const picture = item.querySelector('canvas');
        const edge = Math.round(box.w * 0.12);
        if (!empty && picture !== null) ctx.drawImage(picture, box.x + edge, box.y + edge, box.w - 2 * edge, box.h - 2 * edge);
        break;
      }
      case 'goal': {
        const tone = item.closest<HTMLElement>('.mission')?.dataset['recharge'] === 'true' ? GREEN : CYAN;
        plate(ctx, box, tone);
        label(ctx, shownText(item, '.hud-value') ?? '', box, size, tone === GREEN ? GREEN : TEXT);
        break;
      }
      default:
        if (item.classList.contains('boss-bar')) this.#boss(item, box, size);
        else this.#words(item, box, size);
    }
  }

  #pool(item: HTMLElement, box: Box, size: number, unit: number): void {
    const meter = item.querySelector('meter');
    const look = POOLS[meter?.dataset['pool'] ?? ''];
    if (meter === null || look === undefined) return;
    plate(this.#ctx, box, look.tone);
    icon(this.#ctx, look.icon, box.x + box.h * 0.5, box.y + box.h / 2, unit, look.tone);
    const bar = inset(box, Math.round(box.h * 0.95), 6, 3 * HUD_PIXEL);
    blocks(this.#ctx, bar, meter.max > 0 ? Math.min(1, meter.value / meter.max) : 0, look.bar);
    label(this.#ctx, shownText(item, '.hud-value') ?? '', bar, size, TEXT, true);
  }

  #dial(item: HTMLElement, box: Box, size: number, lit: boolean): void {
    const status = item.dataset['status'];
    const look = DIALS[item.dataset['dial'] ?? ''] ?? SHIELD_DIAL;
    const tone = status === 'overheated' ? RED : look.tone;
    gauge(this.#ctx, box, variable(item, '--charge'), tone, status === 'active' || (status === 'ready' && lit));
    const seconds = shownText(item, '.power-seconds') ?? '';
    if (seconds === '') icon(this.#ctx, look.icon, box.x + box.w / 2, box.y + box.h / 2, box.w >= 48 ? 3 : 2, status === 'locked' ? '#5a678f' : tone);
    else label(this.#ctx, seconds, box, Math.round(size * 1.6), TEXT);
  }

  #boss(item: HTMLElement, box: Box, size: number): void {
    const bar = item.querySelector('progress');
    const name = item.querySelector<HTMLElement>('label');
    if (bar === null || name === null) return;
    plate(this.#ctx, box, item.dataset['vulnerable'] === 'true' ? GOLD : RED);
    const text = Math.round(name.getBoundingClientRect().width) + 12;
    label(this.#ctx, name.textContent.trim(), { ...box, w: text }, size, TEXT);
    blocks(this.#ctx, inset(box, text, 8, 3 * HUD_PIXEL), bar.max > 0 ? bar.value / bar.max : 0, RED);
  }

  /** Any other counter: its name and its value. */
  #words(item: HTMLElement, box: Box, size: number): void {
    plate(this.#ctx, box, '#6e7895');
    const words = [shownText(item, '.hud-label'), shownText(item, '.hud-value'), item.querySelector<HTMLElement>('.hud-goal:not([hidden])')?.textContent];
    this.#ctx.font = hudFont(size);
    const lines: string[] = [];
    // A narrow box beside the field takes the words on several lines.
    for (const word of words.filter((part) => part !== null && part !== undefined).join(' ').split(' ')) {
      const last = lines.at(-1);
      if (last !== undefined && this.#ctx.measureText(`${last} ${word}`).width <= box.w - 6) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    const step = Math.round(size * 1.5);
    const top = box.y + (box.h - lines.length * step) / 2;
    for (const [row, line] of lines.entries()) label(this.#ctx, line, { x: box.x, y: top + row * step, w: box.w, h: step }, size, TEXT);
  }
}
