/**
 * Collectables, enemies, bosses, boss wrecks and fire of Modern as SVG in the
 * page, not on the canvas (style contract, section 1). Each object keeps one
 * element for its life and only its transform changes per frame, which the
 * browser moves without painting again. The layer lies between two canvases:
 * hazards and cues below it, the player's ship above it. A second layer over the
 * ship holds its shield, its brake jets and the sparks of every hit. This module and its art
 * are their own file, which `renderer.ts` loads when Modern is first shown.
 */
import type { ShipLook } from '../accounts/ship-look.ts';
import type { World } from '../world/types.ts';
import { bossDef } from '../config/game-config.ts';
import { bossColour, bossDrawPos, HeadingTracker, wreckPose } from './boss-presenter.ts';
import { COLLECTABLE_COLORS, collectableMotion, isBlinkedOut, phaseOf } from './collectable-painter.ts';
import type { Effects, Wreck } from './effects.ts';
import type { Exhaust } from './exhaust.ts';
import { enemyColour } from './entity-presenter.ts';
import { type ArenaPlace, ModernEffectBoxes } from './modern-effect-boxes.ts';
import { effectsOver, effectsUnder } from './modern-effect-views.ts';
import { glowsUnder } from './modern-glow-views.ts';
import { objectPicture } from './modern-object-art.ts';
import { ModernBeamLines } from './modern-beam-lines.ts';
import { enemyBeams, PlayerBeams, shotViews } from './modern-fire-views.ts';
import type { ObjectView } from './modern-object-view.ts';
import { shipEffects } from './modern-ship-effects.ts';
import type { DrawFrame } from './presenter.ts';

type Pictures = (id: string, color: string | null) => string | null;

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

export class ModernObjectLayer {
  readonly #host: HTMLElement;
  /** Over the player's ship. */
  readonly #front: HTMLElement;
  readonly #effectsUnder: ModernEffectBoxes;
  readonly #effectsOver: ModernEffectBoxes;
  readonly #exhaust: Exhaust;
  readonly #pictures: Pictures;
  readonly #nodes = new Map<string, ObjectNode>();
  readonly #headings = new HeadingTracker();
  readonly #look: () => ShipLook;
  readonly #under: ModernBeamLines;
  readonly #over: ModernBeamLines;
  readonly #playerBeams = new PlayerBeams();
  #unit = 0;

  /** `before` is the canvas the objects lie under. */
  constructor(before: HTMLCanvasElement, look: () => ShipLook, exhaust: Exhaust, pictures: Pictures = objectPicture) {
    this.#pictures = pictures;
    const layer = (): HTMLElement => {
      const host = before.ownerDocument.createElement('div');
      host.className = 'modern-object-layer';
      host.setAttribute('aria-hidden', 'true');
      return host;
    };
    this.#host = layer();
    this.#front = layer();
    this.#exhaust = exhaust;
    // First, so the beams of the enemies are drawn over the explosions.
    this.#effectsUnder = new ModernEffectBoxes(this.#host, 'under');
    this.#effectsOver = new ModernEffectBoxes(this.#front, 'over');
    this.#look = look;
    this.#under = new ModernBeamLines(this.#host, 'under');
    this.#over = new ModernBeamLines(this.#host, 'over');
    before.before(this.#host);
    before.after(this.#front);
  }

  clear(): void {
    for (const beams of [this.#under, this.#over]) beams.render([], NOWHERE);
    for (const boxes of [this.#effectsUnder, this.#effectsOver]) boxes.render([], NOWHERE);
    for (const node of this.#nodes.values()) remove(node);
    this.#nodes.clear();
    this.#headings.clear();
  }

  dispose(): void {
    this.clear();
    this.#host.remove();
    this.#front.remove();
  }

  render(f: DrawFrame, world: World, fx: Effects, place: ArenaPlace): void {
    if (this.#unit !== place.scale) {
      // Written only on a change: a new value makes the browser style every object again.
      this.#unit = place.scale;
      this.#host.style.setProperty('--arena-unit', `${place.scale.toFixed(4)}px`);
    }
    const look = this.#look();
    this.#under.render(enemyBeams(world, look), place);
    this.#over.render(this.#playerBeams.strokes(f, world, look), place);
    const ship = shipEffects(f, world, look, this.#exhaust);
    this.#effectsUnder.render([...glowsUnder(f, world), ...effectsUnder(fx, f.reducedMotion), ...ship.under], place);
    this.#effectsOver.render([...ship.over, ...effectsOver(fx, f.reducedMotion)], place);
    const seen = new Set<string>();
    for (const view of [...collectables(f, world), ...enemies(f, world), ...this.#bosses(f, world), ...wreckViews(f, world, fx.wrecks), ...eyes(world), ...shotViews(f, world, look)]) {
      const src = this.#pictures(view.sprite, view.color);
      if (src === null) continue;
      seen.add(view.key);
      this.#show(view, src, place);
    }
    for (const [key, node] of this.#nodes) {
      if (seen.has(key)) continue;
      remove(node);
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
    node.picture.style.transform = `${move(x - size * (view.pivot?.x ?? 0.5), y - size * (view.pivot?.y ?? 0.5))} rotate(${view.angle.toFixed(4)}rad) scale(${scale.toFixed(3)})`;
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
    if (view.depth !== undefined) picture.dataset['depth'] = view.depth;
    if (view.pivot !== undefined) picture.style.transformOrigin = `${(view.pivot.x * 100).toFixed(2)}% ${(view.pivot.y * 100).toFixed(2)}%`;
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

const remove = (node: ObjectNode): void => {
  for (const element of [node.picture, node.pips, node.glint]) element?.remove();
};

const NOWHERE: ArenaPlace = { scale: 1, x: 0, y: 0 };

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

const eyes = (world: World): ObjectView[] =>
  world.eyes.filter((eye) => !eye.dead).map((eye) => ({ key: `eye-${String(eye.id)}`, sprite: 'boss-eye', color: null, at: eye.pos, size: 32, angle: 0, depth: 'eye' }));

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
