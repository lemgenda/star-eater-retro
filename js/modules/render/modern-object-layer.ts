/**
 * Collectables, enemies, bosses and boss wrecks of Modern as SVG pictures in the page, not
 * on the canvas (style contract, section 1). Each object keeps one element for
 * its life and only its transform changes per frame, which the browser moves
 * without painting again. The layer lies between two canvases: hazards and
 * cues below it, fire and the player's ship above it. This module and its art
 * are their own file, which `renderer.ts` loads when Modern is first shown.
 */
import type { Vec2 } from '../core/vec2.ts';
import type { World } from '../world/types.ts';
import { bossDef } from '../config/game-config.ts';
import { bossColour, bossDrawPos, HeadingTracker, wreckPose } from './boss-presenter.ts';
import { COLLECTABLE_COLORS, collectableMotion, isBlinkedOut, phaseOf } from './collectable-painter.ts';
import type { Wreck } from './effects.ts';
import { enemyColour } from './entity-presenter.ts';
import { objectPicture } from './modern-object-art.ts';
import type { DrawFrame } from './presenter.ts';

type Pictures = (id: string, color: string) => string | null;

interface ObjectView {
  readonly key: string;
  readonly sprite: string;
  readonly color: string;
  readonly at: Vec2;
  readonly size: number;
  readonly angle: number;
  readonly scale?: number;
  readonly opacity?: number;
  readonly pips?: number;
  readonly twinkle?: number;
}

/** The elements of one object, side by side: a picture that turned inside a moving box would be painted again every frame. */
interface ObjectNode {
  readonly picture: HTMLImageElement;
  readonly pips: HTMLImageElement | null;
  /** Made at the first twinkle. */
  glint: HTMLElement | null;
  src: string;
  size: number;
  opacity: number;
}

/** How the arena lies in the page: CSS pixels per arena unit, and its corner with the screen shake. */
export interface ArenaPlace {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

export class ModernObjectLayer {
  readonly #host: HTMLElement;
  readonly #pictures: Pictures;
  readonly #nodes = new Map<string, ObjectNode>();
  readonly #headings = new HeadingTracker();
  #unit = 0;

  /** `before` is the canvas the objects lie under. */
  constructor(before: HTMLCanvasElement, pictures: Pictures = objectPicture) {
    this.#pictures = pictures;
    this.#host = before.ownerDocument.createElement('div');
    this.#host.className = 'modern-object-layer';
    this.#host.setAttribute('aria-hidden', 'true');
    before.before(this.#host);
  }

  clear(): void {
    if (this.#nodes.size === 0) return;
    this.#nodes.clear();
    this.#host.replaceChildren();
    this.#headings.clear();
  }

  dispose(): void {
    this.clear();
    this.#host.remove();
  }

  render(f: DrawFrame, world: World, wrecks: readonly Wreck[], place: ArenaPlace): void {
    if (this.#unit !== place.scale) {
      // Written only on a change: a new value makes the browser style every object again.
      this.#unit = place.scale;
      this.#host.style.setProperty('--arena-unit', `${place.scale.toFixed(4)}px`);
    }
    const seen = new Set<string>();
    for (const view of [...collectables(f, world), ...enemies(f, world), ...this.#bosses(f, world), ...wreckViews(f, world, wrecks)]) {
      const src = this.#pictures(view.sprite, view.color);
      if (src === null) continue;
      seen.add(view.key);
      this.#show(view, src, place);
    }
    for (const [key, node] of this.#nodes) {
      if (seen.has(key)) continue;
      for (const element of [node.picture, node.pips, node.glint]) element?.remove();
      this.#nodes.delete(key);
    }
  }

  #bosses(f: DrawFrame, world: World): ObjectView[] {
    if (world.bosses.length === 0) this.#headings.clear();
    return world.bosses.filter((b) => !b.dead).map((b) => {
      const at = bossDrawPos(world, b, f.at(b), f.reducedMotion);
      return {
        key: `boss-${String(b.id)}`,
        sprite: b.def.sprite,
        color: bossColour(b, f.time),
        at,
        size: b.def.size,
        angle: f.reducedMotion ? 0 : this.#headings.turn(b.id, at, f.dt),
        opacity: b.move.fade > 0 ? 0.35 : 1,
      };
    });
  }

  #show(view: ObjectView, src: string, place: ArenaPlace): void {
    const node = this.#nodes.get(view.key) ?? this.#create(view);
    if (node.src !== src) {
      node.src = src;
      node.picture.src = src;
    }
    const size = view.size * place.scale;
    if (node.size !== size) {
      node.size = size;
      node.picture.style.width = `${size.toFixed(2)}px`;
      node.picture.style.height = `${size.toFixed(2)}px`;
    }
    const x = place.x + view.at.x * place.scale;
    const y = place.y + view.at.y * place.scale;
    const scale = view.scale ?? 1;
    const opacity = view.opacity ?? 1;
    node.picture.style.transform = `${move(x - size / 2, y - size / 2)} rotate(${view.angle.toFixed(4)}rad) scale(${scale.toFixed(3)})`;
    if (node.opacity !== opacity) {
      node.opacity = opacity;
      node.picture.style.opacity = String(opacity);
      if (node.pips !== null) node.pips.style.opacity = String(opacity);
    }
    if (node.pips !== null) {
      const wide = (view.pips ?? 0) * PIP_STEP * place.scale;
      node.pips.style.transform = move(x - wide / 2, y + size / 2 + 3 * place.scale);
    }
    this.#twinkle(node, view.twinkle ?? 0, x, y, size * scale, opacity);
  }

  /** The glint on a star's upper right edge. */
  #twinkle(node: ObjectNode, twinkle: number, x: number, y: number, size: number, opacity: number): void {
    if (twinkle <= 0) {
      node.glint?.remove();
      node.glint = null;
      return;
    }
    if (node.glint === null) {
      node.glint = this.#host.ownerDocument.createElement('i');
      node.glint.className = 'modern-glint';
      this.#host.append(node.glint);
    }
    node.glint.style.opacity = (twinkle * opacity).toFixed(2);
    node.glint.style.transform = `${move(x + size * 0.23, y - size * 0.23)} scale(${((size * 0.58 * twinkle) / GLINT_PX).toFixed(3)})`;
  }

  #create(view: ObjectView): ObjectNode {
    const image = (name: string): HTMLImageElement => {
      const element = this.#host.ownerDocument.createElement('img');
      element.className = name;
      element.alt = '';
      // A new colour must show in the same frame as the new place.
      element.decoding = 'sync';
      this.#host.append(element);
      return element;
    };
    const picture = image('modern-object');
    picture.dataset['object'] = view.key;
    const count = view.pips ?? 0;
    const pips = count > 0 ? image('modern-pips') : null;
    if (pips !== null) {
      pips.src = pipsPicture(count);
      pips.style.setProperty('--pips', String(count));
    }
    const node: ObjectNode = { picture, pips, glint: null, src: '', size: 0, opacity: 1 };
    this.#nodes.set(view.key, node);
    return node;
  }
}

const move = (x: number, y: number): string => `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;

/** Size of `.modern-glint` before it is scaled. */
const GLINT_PX = 32;

/** Arena units from one pip to the next. */
const PIP_STEP = 6;

/** `count` white squares of 4 units, 6 apart, as one picture: separate boxes would snap to uneven gaps. */
const pipsPicture = (count: number): string => {
  const squares = Array.from({ length: count }, (_, i) => `<path d="M${String(i * PIP_STEP)} 0h4v4h-4z"/>`).join('');
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${String(count * PIP_STEP)} 4" fill="#fff">${squares}</svg>`)}`;
};

/** A boss leaves one wreck, so its kind and place name it. */
function wreckViews(f: DrawFrame, world: World, wrecks: readonly Wreck[]): ObjectView[] {
  return wrecks.map((w) => {
    const def = bossDef(world.config, w.boss);
    return { key: `wreck-${w.boss}-${w.x.toFixed(1)}-${w.y.toFixed(1)}`, sprite: def.sprite, ...wreckPose(w, def.color, f.reducedMotion) };
  });
}

function collectables(f: DrawFrame, world: World): ObjectView[] {
  const { kinds, blinkLast } = world.config.rules.collectables;
  return world.collectables.filter((c) => !c.dead && !isBlinkedOut(c, blinkLast, f.time)).map((c) => {
    const { radius, sprite } = kinds[c.kind];
    const m = collectableMotion(c.kind, c.age, phaseOf(c.id), f.reducedMotion);
    return {
      key: `item-${String(c.id)}`,
      sprite,
      color: COLLECTABLE_COLORS[c.kind],
      at: { x: c.pos.x + m.dx, y: c.pos.y + m.dy },
      size: radius * 2.4,
      angle: m.rotate,
      scale: m.scale,
      opacity: c.fadeIn > 0 ? 0.4 : 1,
      twinkle: m.twinkle,
    };
  });
}

function enemies(f: DrawFrame, world: World): ObjectView[] {
  return world.enemies.filter((e) => !e.dead).map((e) => ({
    key: `enemy-${String(e.id)}`,
    sprite: e.def.sprite,
    color: enemyColour(e, world),
    at: f.at(e),
    size: e.def.size,
    angle: e.heading,
    // Its portal is open: the picture loads, but only the ring shows.
    opacity: e.spawning > 0 ? 0 : 1,
    pips: e.def.pips,
  }));
}
