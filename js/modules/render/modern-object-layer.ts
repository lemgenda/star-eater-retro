/**
 * Collectables, enemies and bosses of Modern as SVG pictures in the page, not
 * on the canvas (style contract, section 1). Each object keeps one element for
 * its life and only its transform changes per frame, which the browser moves
 * without painting again. The layer lies between two canvases: hazards and
 * cues below it, fire and the player's ship above it.
 */
import { detach } from '../core/detach.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { World } from '../world/types.ts';
import { bossColour, bossDrawPos, HeadingTracker } from './boss-presenter.ts';
import { COLLECTABLE_COLORS, collectableMotion, isBlinkedOut, phaseOf } from './collectable-painter.ts';
import { enemyColour } from './entity-presenter.ts';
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

interface ObjectNode {
  readonly root: HTMLElement;
  readonly picture: HTMLImageElement;
  readonly glint: HTMLElement;
  src: string;
  size: number;
}

/** How the arena lies in the page: CSS pixels per arena unit, and its corner with the screen shake. */
export interface ArenaPlace {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

const loadArt = async (): Promise<Pictures> => (await import('./modern-object-art.ts')).objectPicture;

export class ModernObjectLayer {
  readonly #host: HTMLElement;
  readonly #load: () => Promise<Pictures>;
  readonly #nodes = new Map<string, ObjectNode>();
  readonly #headings = new HeadingTracker();
  #pictures: Pictures | null = null;
  #asked = false;

  /** `before` is the canvas the objects lie under. */
  constructor(before: HTMLCanvasElement, load: () => Promise<Pictures> = loadArt) {
    this.#load = load;
    this.#host = before.ownerDocument.createElement('div');
    this.#host.className = 'modern-object-layer';
    this.#host.setAttribute('aria-hidden', 'true');
    before.before(this.#host);
  }

  /** True once the art is there; until then the canvas draws the objects. The first call loads it. */
  ready(): boolean {
    if (!this.#asked) {
      this.#asked = true;
      detach(this.#fetch(), 'modernObjects.loadRejected');
    }
    return this.#pictures !== null;
  }

  async #fetch(): Promise<void> {
    this.#pictures = await this.#load();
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

  render(f: DrawFrame, world: World, place: ArenaPlace): void {
    const pictures = this.#pictures;
    if (pictures === null) return;
    const seen = new Set<string>();
    for (const view of [...collectables(f, world), ...enemies(f, world), ...this.#bosses(f, world)]) {
      const src = pictures(view.sprite, view.color);
      if (src === null) continue;
      seen.add(view.key);
      this.#show(view, src, place);
    }
    for (const [key, node] of this.#nodes) {
      if (seen.has(key)) continue;
      node.root.remove();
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
      node.root.style.width = `${size.toFixed(2)}px`;
      node.root.style.height = `${size.toFixed(2)}px`;
    }
    const x = place.x + view.at.x * place.scale - size / 2;
    const y = place.y + view.at.y * place.scale - size / 2;
    node.root.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${(view.scale ?? 1).toFixed(3)})`;
    node.picture.style.transform = `rotate(${view.angle.toFixed(4)}rad)`;
    node.root.style.opacity = String(view.opacity ?? 1);
    node.glint.style.opacity = (view.twinkle ?? 0).toFixed(2);
  }

  #create(view: ObjectView): ObjectNode {
    const doc = this.#host.ownerDocument;
    const root = doc.createElement('div');
    root.className = 'modern-object';
    const picture = doc.createElement('img');
    picture.alt = '';
    const glint = doc.createElement('i');
    glint.className = 'modern-glint';
    root.append(picture, glint);
    if (view.pips !== undefined && view.pips > 0) {
      const pips = doc.createElement('div');
      pips.className = 'modern-pips';
      pips.append(...Array.from({ length: view.pips }, () => doc.createElement('i')));
      root.append(pips);
    }
    this.#host.append(root);
    const node: ObjectNode = { root, picture, glint, src: '', size: 0 };
    this.#nodes.set(view.key, node);
    return node;
  }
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
