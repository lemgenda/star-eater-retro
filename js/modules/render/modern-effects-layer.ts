/** Modern 2D decorative effects rendered in a logical-coordinate SVG overlay. */
import { bossDef } from '../config/game-config.ts';
import type { World } from '../world/types.ts';
import type { SpriteCache } from './sprite-cache.ts';
import type { ShipLook } from '../accounts/ship-look.ts';
import { withAlpha } from './ship-module-painter.ts';
import { edgeMark, fallbackShare, flyerPos, outline } from './arena-cues.ts';
import { COLLECTABLE_COLORS } from './collectable-painter.ts';
import type { Effects } from './effects.ts';
const NS = 'http://www.w3.org/2000/svg';

export class ModernEffectsLayer {
  readonly #host: HTMLDivElement;
  readonly #svg: SVGSVGElement;
  readonly #doc: Document;
  readonly #sprites: SpriteCache;
  readonly #look: () => ShipLook;
  readonly #wreckImages = new Map<string, string>();
  constructor(canvas: HTMLCanvasElement, sprites: SpriteCache, look: () => ShipLook) {
    this.#doc = canvas.ownerDocument;
    this.#sprites = sprites;
    this.#look = look;
    this.#host = this.#doc.createElement('div');
    this.#host.className = 'modern-effects-layer';
    this.#host.setAttribute('aria-hidden', 'true');
    this.#svg = this.#doc.createElementNS(NS, 'svg');
    this.#svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    this.#svg.setAttribute('focusable', 'false');
    this.#host.append(this.#svg);
    if (canvas.parentElement === null) throw new Error('Arena canvas needs a parent element');
    canvas.parentElement.append(this.#host);
  }
  dispose(): void { this.#host.remove(); }
  render(world: World | null, fx: Effects, width: number, height: number, time: number, reducedMotion: boolean): void {
    if (world === null) { this.#svg.replaceChildren(); return; }
    this.#svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const nodes: SVGElement[] = [];
    const add = (tag: string, attrs: Record<string, string>): SVGElement => {
      const node = this.#doc.createElementNS(NS, tag);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
      nodes.push(node); return node;
    };
    for (const boss of world.bosses) {
      if (boss.dead) continue;
      const p = boss.pos;
      if (boss.vulnerable > 0) {
        const id = `boss-glow-${boss.id}`;
        const defs = add('defs', {});
        const gradient = this.#doc.createElementNS(NS, 'radialGradient');
        gradient.setAttribute('id', id);
        const inner = this.#doc.createElementNS(NS, 'stop'); inner.setAttribute('offset', '0%'); inner.setAttribute('stop-color', '#ffffb4'); inner.setAttribute('stop-opacity', '0.9');
        const outer = this.#doc.createElementNS(NS, 'stop'); outer.setAttribute('offset', '100%'); outer.setAttribute('stop-color', '#ffffb4'); outer.setAttribute('stop-opacity', '0');
        gradient.append(inner, outer); defs.append(gradient);
        add('circle', { cx: String(p.x), cy: String(p.y), r: String(boss.def.size * 0.7), fill: `url(#${id})` });
      }
      if (boss.transition > 0) add('circle', { cx: String(p.x), cy: String(p.y), r: String(boss.def.size * 0.6), fill: 'none', stroke: '#fff', 'stroke-width': '4' });
    }
    for (const wreck of fx.wrecks) {
      const def = bossDef(world.config, wreck.boss);
      const t = wreck.age / wreck.duration;
      const size = wreck.size * (1 - 0.6 * t * t);
      const hot = Math.floor(wreck.age * 5) % 2 === 0;
      const color = hot ? '#fff' : def.color;
      const key = `${this.#sprites.style}:${def.sprite}:${color}:${Math.max(4, Math.round(size))}`;
      let href = this.#wreckImages.get(key);
      if (href === undefined) {
        const sprite = this.#sprites.get(def.sprite, color, size);
        href = sprite?.toDataURL() ?? '';
        if (href !== '') this.#wreckImages.set(key, href);
      }
      if (href !== '') add('image', { href, x: String(wreck.x - size / 2), y: String(wreck.y - size / 2), width: String(size), height: String(size), opacity: String(1 - t * 0.5), transform: reducedMotion ? '' : `rotate(${wreck.age * wreck.age * 4 * 180 / Math.PI} ${wreck.x} ${wreck.y})` });
    }
    for (const wave of world.purpleWaves) {
      const fade = 1 - wave.radius / wave.maxRadius;
      add('circle', { cx: String(wave.origin.x), cy: String(wave.origin.y), r: String(wave.radius), fill: 'none', stroke: `rgba(255,235,255,${0.5 + 0.5 * fade})`, 'stroke-width': '3' });
      add('circle', { cx: String(wave.origin.x), cy: String(wave.origin.y), r: String(wave.radius), fill: 'none', stroke: `rgba(199,125,255,${0.35 + 0.3 * fade})`, 'stroke-width': '70', opacity: '0.65' });
    }
    const pulse = world.powers.ring;
    if (pulse !== null) {
      const progress = Math.max(0, Math.min(1, pulse.radius / Math.max(1, pulse.maxRadius)));
      const envelope = Math.min(1, progress * 2.2, Math.max(0, (1 - progress) * 2.4));
      const tint = this.#look().decal ?? '#7fd4ff';
      add('circle', { cx: String(pulse.origin.x), cy: String(pulse.origin.y), r: String(pulse.radius), fill: 'none', stroke: withAlpha(tint, envelope * 0.72), 'stroke-width': String(3 + progress * 8) });
      add('circle', { cx: String(pulse.origin.x), cy: String(pulse.origin.y), r: String(pulse.radius), fill: 'none', stroke: withAlpha('#ffffff', envelope * 0.85), 'stroke-width': String(1.5 + progress * 2) });
    }
    for (const ring of fx.rings) {
      const t = 1 - ring.life / ring.max;
      const eased = 1 - (1 - t) * (1 - t);
      add('circle', { cx: String(ring.x), cy: String(ring.y), r: String(ring.from + (ring.to - ring.from) * eased), fill: 'none', stroke: ring.color, 'stroke-width': String(ring.width * (1 - t * 0.6)), opacity: String(Math.max(0, 1 - t)) });
    }
    for (const p of fx.particles) add('rect', { x: String(p.x - p.size / 2), y: String(p.y - p.size / 2), width: String(p.size), height: String(p.size), fill: p.color, opacity: String(Math.max(0, p.life / p.max)) });
    for (const p of fx.popups) {
      const node = add('text', { x: String(p.x), y: String(p.y), fill: '#fff', 'font-family': '"Exo 2", system-ui, sans-serif', 'font-size': '12', 'font-weight': '700', 'text-anchor': 'middle', opacity: String(Math.min(1, p.life * 2)), 'paint-order': 'stroke', stroke: '#111827', 'stroke-width': '2' });
      node.textContent = p.text;
    }
    for (const flyer of fx.flyers) {
      const p = flyerPos(flyer, world.player.pos);
      add('rect', { x: String(p.x - 4), y: String(p.y - 4), width: '8', height: '8', fill: flyer.color });
    }
    const rare = world.config.rules.collectables.rareCue;
    if (reducedMotion || Math.floor(time * 4) % 2 === 0) for (const c of world.collectables) {
      if (c.dead || !rare.includes(c.kind)) continue;
      const mark = edgeMark(c.pos, width, height);
      add('path', { d: 'M 14 0 L 0 -10 L 0 10 Z', fill: COLLECTABLE_COLORS[c.kind], stroke: '#05060f', 'stroke-width': '2', transform: `translate(${mark.at.x} ${mark.at.y}) rotate(${mark.angle * 180 / Math.PI})` });
    }
    const share = fallbackShare(world);
    if (share !== null && share > 0) {
      const points = outline(share, width, height);
      if (points.length > 1) add('polyline', { points: points.map(p => `${p.x},${p.y}`).join(' '), fill: 'none', stroke: 'rgba(127,212,255,0.7)', 'stroke-width': '3' });
    }
    if (fx.hitTint > 0) add('rect', { x: '0', y: '0', width: String(width), height: String(height), fill: '#ff283c', opacity: String(0.18 * fx.hitTint) });
    if (fx.flash > 0) add('rect', { x: '0', y: '0', width: String(width), height: String(height), fill: '#fff', opacity: String((reducedMotion ? 0.15 : 0.55) * fx.flash) });
    if (world.player.warped > 0) add('rect', { x: '4', y: '4', width: String(width - 8), height: String(height - 8), fill: 'none', stroke: '#c77dff', 'stroke-width': '8' });
    this.#svg.replaceChildren(...nodes);
  }
}
