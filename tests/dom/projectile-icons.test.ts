/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import { CollectablePainter } from '../../js/modules/render/collectable-painter.ts';
import type { CollectableState } from '../../js/modules/world/types.ts';
import type { Vec2 } from '../../js/modules/core/vec2.ts';
import { drawProjectileIcon, projectileIcon, type ProjectileIcon } from '../../js/modules/render/projectile-icons.ts';
import { RETRO_COLLECTABLES } from '../../js/modules/render/retro-collectables.ts';
import { RETRO_PROJECTILES } from '../../js/modules/render/retro-projectiles.ts';
import type { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { config } from '../helpers/world.ts';

interface Drawn {
  readonly turn: number;
  readonly at: Vec2;
  /** Offset and drawn size of the picture. */
  readonly box: readonly number[];
  readonly rows: readonly string[] | null;
}

/** Draws one shot of radius 8 at (101, 57) and notes what reached the canvas. */
function draw(style: VisualStyleId, icon: ProjectileIcon, heading: number, loaded = true): Drawn | null {
  let turn = 0;
  let at: Vec2 = { x: 0, y: 0 };
  let box: readonly number[] = [];
  let rows: readonly string[] | null = null;
  const ctx = {
    save: () => undefined,
    restore: () => undefined,
    translate: (x: number, y: number) => { at = { x, y }; },
    rotate: (angle: number) => { turn = angle; },
    drawImage: (_image: unknown, ...args: number[]) => { box = args; },
  } as unknown as CanvasRenderingContext2D;
  const sprites = {
    style,
    get: () => (loaded ? { width: 1, height: 1 } : null),
    pixels: (art: readonly string[]) => {
      rows = art;
      return { width: art[0]?.length ?? 0, height: art.length };
    },
  } as unknown as SpriteCache;
  return drawProjectileIcon(ctx, sprites, icon, { x: 101, y: 57, radius: 8, heading }, '#ff6b6b') ? { turn, at, box, rows } : null;
}

describe('projectile icons', () => {
  it('gives every enemy that fires projectiles and every boss projectile its icon', () => {
    const shooters = [...config().enemies.values()].map((enemy) => enemy.sprite).filter((sprite) => /-(?:shooter|destroyer)-/u.test(sprite));
    expect(shooters.length).toBeGreaterThan(0);
    for (const skin of shooters) expect(projectileIcon({ kind: 'burst', skin }), skin).toBe(`shot-${skin.slice(skin.lastIndexOf('-') + 1)}`);
    expect((['meteor', 'bigMeteor', 'skull', 'missile'] as const).map((kind) => projectileIcon({ kind, skin: null })))
      .toEqual(['shot-meteor', 'shot-big-meteor', 'shot-skull', 'shot-missile']);
    expect(projectileIcon({ kind: 'burst', skin: null })).toBeNull();
  });

  it('turns the nose of a vector icon along the flight and keeps the skull upright', () => {
    // The blast is drawn flying up, the meteor down-right.
    expect(draw('modern', 'shot-teal', 0)?.turn).toBeCloseTo(Math.PI / 2);
    expect(draw('modern', 'shot-meteor', Math.PI / 4)?.turn).toBeCloseTo(0);
    expect(draw('modern', 'shot-meteor', Math.PI)?.turn).toBeCloseTo((3 * Math.PI) / 4);
    expect(draw('modern', 'shot-skull', 2)?.turn).toBe(0);
  });

  it('lays the solid body of a vector icon over the hit circle', () => {
    const { at, box } = draw('modern', 'shot-meteor', 1) ?? { at: null, box: [] };
    const scale = 8 / 165;
    expect(at).toEqual({ x: 101, y: 57 });
    expect(box[0]).toBeCloseTo(-335 * scale);
    expect(box[2]).toBeCloseTo(512 * scale);
  });

  it('snaps a Retro shot to the pixel grid and to quarter turns of two bitmaps', () => {
    const { right, downRight } = RETRO_PROJECTILES['shot-blue'];
    const flights = [0, 1, 2, 3, 4, 5, 6, 7].map((step) => draw('retro', 'shot-blue', step * (Math.PI / 4) + 0.1));
    expect(flights.map((flight) => flight?.rows === right.rows)).toEqual([true, false, true, false, true, false, true, false]);
    expect(flights[1]?.rows).toBe(downRight?.rows);
    for (const flight of flights) expect(((flight?.turn ?? 1) / (Math.PI / 2)) % 1).toBeCloseTo(0);
    expect(flights[0]?.at).toEqual({ x: 101, y: 57 });
    expect(flights[0]?.box.slice(2)).toEqual([(right.rows[0]?.length ?? 0) * 2, right.rows.length * 2]);
    expect(draw('retro', 'shot-skull', 1)?.turn).toBe(0);
  });

  it('leaves Futuristic to its sheets and reports an icon that is not loaded', () => {
    expect(draw('futuristic', 'shot-teal', 0)).toBeNull();
    expect(draw('modern', 'shot-teal', 0, false)).toBeNull();
  });
});

describe('Retro collectables', () => {
  /** Where the painter puts a picture of 17 pixels, and how far it turns it. */
  function place(style: VisualStyleId): { readonly turns: readonly number[]; readonly left: number } {
    const turns: number[] = [];
    let middle = 0;
    let left = 0;
    const ctx = {
      save: () => undefined, restore: () => undefined, beginPath: () => undefined, arc: () => undefined, fill: () => undefined, scale: () => undefined,
      moveTo: () => undefined, lineTo: () => undefined, stroke: () => undefined,
      createRadialGradient: () => ({ addColorStop: () => undefined }),
      translate: (x: number) => { middle = x; },
      rotate: (angle: number) => { turns.push(angle); },
      drawImage: (_image: unknown, x: number) => { left = middle + x; },
    } as unknown as CanvasRenderingContext2D;
    const sprites = { style, get: () => ({ width: 17, height: 17 }) } as unknown as SpriteCache;
    const item = { id: 1, kind: 'redRocket', pos: { x: 101.3, y: 57 }, age: 1, fadeIn: 0 } as unknown as CollectableState;
    new CollectablePainter(sprites).draw(ctx, item, 14, 'collectable-red-rocket', false);
    return { turns, left };
  }

  it('stand upright on whole pixels, while Modern ones rock', () => {
    const retro = place('retro');
    expect(retro.turns).toEqual([]);
    expect(retro.left % 2).toBeCloseTo(0);
    expect(place('modern').turns).toHaveLength(1);
  });
});

describe('Retro bitmaps', () => {
  it('draws every collectable of the game on a full 16 by 16 grid', () => {
    const ids = Object.values(config().rules.collectables.kinds).map((kind) => kind.sprite);
    expect(ids.filter((id) => !Object.hasOwn(RETRO_COLLECTABLES, id))).toEqual([]);
    for (const [id, rows] of Object.entries(RETRO_COLLECTABLES)) {
      expect(rows, id).toHaveLength(16);
      for (const row of rows) expect(row, id).toMatch(/^[.#+o]{16}$/u);
    }
  });

  it('keeps projectile rows even and their middle on a painted pixel', () => {
    for (const [id, flight] of Object.entries(RETRO_PROJECTILES)) {
      for (const { rows, x, y } of [flight.right, flight.downRight ?? flight.right]) {
        expect(new Set(rows.map((row) => row.length)).size, id).toBe(1);
        expect(rows[y]?.[x], id).toMatch(/[#+o]/u);
      }
    }
  });
});
