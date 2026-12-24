/**
 * Modern style effects rendered in a logical-coordinate SVG overlay. It is
 * the only painter of these effects in Modern, in solid colours without
 * gradients; Retro and Futuristic paint them on the canvas.
 */
import { bossDef } from '../config/game-config.ts';
import { drawnWeapons, type ShipLook } from '../accounts/ship-look.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { Body, World } from '../world/types.ts';
import { edgeMark, fallbackShare, flyerPos, outline } from './arena-cues.ts';
import { bossDrawPos } from './boss-presenter.ts';
import { COLLECTABLE_COLORS } from './collectable-painter.ts';
import type { Effects } from './effects.ts';
import { ION_COLOUR, withAlpha } from './ship-module-painter.ts';
import type { SpriteCache } from './sprite-cache.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** How far the Purple Star wave's band trails behind its front, in arena pixels. */
const WAVE_BAND = 70;

/** How the canvas scene is placed this frame, so the overlay lines up with it. */
export interface SceneView {
  /** Where a body is drawn between two simulation steps. */
  readonly at: (body: Body) => Vec2;
  /** Screen shake, in arena pixels. */
  readonly shake: Vec2;
}

const STILL_VIEW: SceneView = { at: (body) => body.pos, shake: { x: 0, y: 0 } };

export class ModernEffectsLayer {
  readonly #host: HTMLDivElement;
  readonly #svg: SVGSVGElement;
  readonly #doc: Document;
  readonly #sprites: SpriteCache;
  readonly #look: () => ShipLook;
  readonly #wreckImages = new Map<string, string>();
  #disposed = false;

  constructor(canvas: HTMLCanvasElement, sprites: SpriteCache, look: () => ShipLook) {
    const parent = canvas.parentElement;
    if (parent === null) throw new Error('Arena canvas needs a parent element');
    this.#doc = canvas.ownerDocument;
    this.#sprites = sprites;
    this.#look = look;
    this.#host = this.#doc.createElement('div');
    this.#host.className = 'modern-effects-layer';
    this.#host.setAttribute('aria-hidden', 'true');
    this.#svg = this.#doc.createElementNS(SVG_NS, 'svg');
    this.#svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    this.#svg.setAttribute('focusable', 'false');
    this.#host.append(this.#svg);
    canvas.after(this.#host);
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#svg.replaceChildren();
    this.#wreckImages.clear();
    this.#host.remove();
  }

  render(world: World | null, fx: Effects, width: number, height: number, time: number, reducedMotion: boolean, view: SceneView = STILL_VIEW): void {
    if (this.#disposed) return;
    if (world === null) {
      this.#svg.replaceChildren();
      return;
    }
    this.#svg.setAttribute('viewBox', `${0 - view.shake.x} ${0 - view.shake.y} ${width} ${height}`);
    const nodes: SVGElement[] = [];
    const add = (tag: string, attrs: Record<string, string>): SVGElement => {
      const node = this.#doc.createElementNS(SVG_NS, tag);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
      nodes.push(node);
      return node;
    };

    for (const boss of world.bosses) {
      if (boss.dead) continue;
      const p = bossDrawPos(world, boss, view.at(boss), reducedMotion);
      const fade = boss.move.fade > 0 ? 0.35 : 1;
      const ring = (radius: number, stroke: string, strokeWidth: number, opacity: number): void => {
        add('circle', { cx: String(p.x), cy: String(p.y), r: String(radius), fill: 'none', stroke, 'stroke-width': String(strokeWidth), opacity: String(opacity * fade) });
      };
      if (boss.vulnerable > 0) {
        // Two solid bands around the hull: this layer lies over the boss, so a filled disc would hide it.
        const band = boss.def.size * 0.1;
        ring(boss.def.size * 0.55, '#ffffb4', band, 0.6);
        ring(boss.def.size * 0.65, '#ffffb4', band, 0.3);
      }
      if (boss.transition > 0) ring(boss.def.size * 0.6, '#fff', 4, 1);
    }

    for (const wreck of fx.wrecks) {
      const def = bossDef(world.config, wreck.boss);
      const progress = wreck.age / wreck.duration;
      const size = wreck.size * (1 - 0.6 * progress * progress);
      const x = wreck.x + (reducedMotion ? 0 : (Math.random() - 0.5) * 6 * progress);
      const opacity = String(1 - progress * 0.5);
      const color = Math.floor(wreck.age * 5) % 2 === 0 ? '#fff' : def.color;
      const key = `${this.#sprites.style}:${def.sprite}:${color}:${Math.max(4, Math.round(size))}`;
      let href = this.#wreckImages.get(key);
      if (href === undefined) {
        const sprite = this.#sprites.get(def.sprite, color, size);
        href = sprite?.toDataURL() ?? '';
        if (href !== '') this.#wreckImages.set(key, href);
      }
      if (href === '') add('circle', { cx: String(x), cy: String(wreck.y), r: String(size / 2), fill: def.color, opacity });
      else add('image', {
        href,
        x: String(x - size / 2),
        y: String(wreck.y - size / 2),
        width: String(size),
        height: String(size),
        opacity,
        transform: reducedMotion ? '' : `rotate(${wreck.age * wreck.age * 4 * 180 / Math.PI} ${x} ${wreck.y})`,
      });
    }
    for (const wave of world.purpleWaves) {
      const fade = 1 - wave.radius / wave.maxRadius;
      // The front is where the wave hits, so the band ends there and trails inward.
      const inner = Math.max(0, wave.radius - WAVE_BAND);
      add('circle', { cx: String(wave.origin.x), cy: String(wave.origin.y), r: String(wave.radius), fill: 'none', stroke: `rgba(255,235,255,${0.5 + 0.5 * fade})`, 'stroke-width': '3' });
      add('circle', { cx: String(wave.origin.x), cy: String(wave.origin.y), r: String((inner + wave.radius) / 2), fill: 'none', stroke: `rgba(199,125,255,${0.35 + 0.3 * fade})`, 'stroke-width': String(wave.radius - inner), opacity: '0.65' });
    }
    const pulse = world.powers.ring;
    if (pulse !== null && world.player.lives > 0) {
      const progress = Math.max(0, Math.min(1, pulse.radius / Math.max(1, pulse.maxRadius)));
      const envelope = Math.min(1, progress * 2.2, Math.max(0, (1 - progress) * 2.4));
      const tint = drawnWeapons(this.#look(), 'modern').ion.colour ?? ION_COLOUR;
      add('circle', { cx: String(pulse.origin.x), cy: String(pulse.origin.y), r: String(pulse.radius), fill: 'none', stroke: withAlpha(tint, envelope * 0.72), 'stroke-width': String(3 + progress * 8) });
      add('circle', { cx: String(pulse.origin.x), cy: String(pulse.origin.y), r: String(pulse.radius), fill: 'none', stroke: withAlpha('#ffffff', envelope * 0.85), 'stroke-width': String(1.5 + progress * 2) });
    }
    for (const ring of fx.rings) {
      const progress = 1 - ring.life / ring.max;
      const eased = 1 - (1 - progress) * (1 - progress);
      add('circle', { cx: String(ring.x), cy: String(ring.y), r: String(ring.from + (ring.to - ring.from) * eased), fill: 'none', stroke: ring.color, 'stroke-width': String(ring.width * (1 - progress * 0.6)), opacity: String(Math.max(0, 1 - progress)) });
    }
    for (const particle of fx.particles) add('rect', { x: String(particle.x - particle.size / 2), y: String(particle.y - particle.size / 2), width: String(particle.size), height: String(particle.size), fill: particle.color, opacity: String(Math.max(0, particle.life / particle.max)) });
    for (const popup of fx.popups) {
      const node = add('text', { x: String(popup.x), y: String(popup.y), fill: '#fff', 'font-family': '"Exo 2", system-ui, sans-serif', 'font-size': '12', 'font-weight': '700', 'text-anchor': 'middle', opacity: String(Math.min(1, popup.life * 2)), 'paint-order': 'stroke', stroke: '#111827', 'stroke-width': '2' });
      node.textContent = popup.text;
    }
    for (const flyer of fx.flyers) {
      const p = flyerPos(flyer, world.player.pos);
      add('rect', { x: String(p.x - 4), y: String(p.y - 4), width: '8', height: '8', fill: flyer.color });
    }
    const rare = world.config.rules.collectables.rareCue;
    if (reducedMotion || Math.floor(time * 4) % 2 === 0) {
      for (const collectable of world.collectables) {
        if (collectable.dead || !rare.includes(collectable.kind)) continue;
        const mark = edgeMark(collectable.pos, width, height);
        add('path', { d: 'M 14 0 L 0 -10 L 0 10 Z', fill: COLLECTABLE_COLORS[collectable.kind], stroke: '#05060f', 'stroke-width': '2', transform: `translate(${mark.at.x} ${mark.at.y}) rotate(${mark.angle * 180 / Math.PI})` });
      }
    }
    const share = fallbackShare(world);
    if (share !== null && share > 0) {
      const points = outline(share, width, height);
      if (points.length > 1) add('polyline', { points: points.map((point) => `${point.x},${point.y}`).join(' '), fill: 'none', stroke: 'rgba(127,212,255,0.7)', 'stroke-width': '3' });
    }
    if (fx.hitTint > 0) add('rect', { x: '0', y: '0', width: String(width), height: String(height), fill: '#ff283c', opacity: String(0.18 * fx.hitTint) });
    if (fx.flash > 0) add('rect', { x: '0', y: '0', width: String(width), height: String(height), fill: '#fff', opacity: String((reducedMotion ? 0.15 : 0.55) * fx.flash) });
    if (world.player.warped > 0) add('rect', { x: '4', y: '4', width: String(width - 8), height: String(height - 8), fill: 'none', stroke: '#c77dff', 'stroke-width': '8' });
    this.#svg.replaceChildren(...nodes);
  }
}
