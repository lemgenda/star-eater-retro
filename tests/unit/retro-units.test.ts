import { describe, expect, it } from 'vitest';
import { RETRO_UNITS, retroUnit } from '../../js/modules/render/retro-units.ts';
import { bossesTurn, enemyTurn, paintUnit } from '../../js/modules/render/unit-painter.ts';
import type { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import type { EnemyState, World } from '../../js/modules/world/types.ts';
import { pixelGridOf } from '../../shared/visual-styles.ts';
import { config } from '../helpers/world.ts';

const GRID = pixelGridOf('retro') ?? 1;

describe('Retro enemies and bosses', () => {
  const units = [...config().enemies.values(), ...config().bosses.values()];

  it('has a square bitmap for every unit, about as large as the unit', () => {
    for (const { id, sprite, size } of units) {
      const rows = retroUnit(sprite);
      expect(rows, id).not.toBeNull();
      for (const row of rows ?? []) {
        expect(row, id).toMatch(/^[.#+o-]+$/u);
        expect(row, id).toHaveLength(rows?.length ?? 0);
      }
      expect(Math.abs((rows?.length ?? 0) * GRID - size), id).toBeLessThanOrEqual(size * 0.09);
    }
  });

  it('uses every bitmap, and has none for another picture', () => {
    const used = new Set(units.map(({ sprite }) => retroUnit(sprite)));
    expect(used.size).toBe(Object.keys(RETRO_UNITS).length);
    expect(retroUnit('collectable-gold-star')).toBeNull();
  });

  it('draws the flying enemies the same on both sides of their flight', () => {
    for (const id of ['enemy-shooter', 'enemy-beam-shooter', 'enemy-destroyer'] as const) {
      expect([...RETRO_UNITS[id]].reverse(), id).toEqual([...RETRO_UNITS[id]]);
    }
  });
});

describe('how a unit lies on the canvas', () => {
  const painted = (style: SpriteCache['style']): number => {
    let drawn = 0;
    const ctx = { drawImage: (_image: unknown, _x: number, _y: number, width: number) => { drawn = width; } } as unknown as CanvasRenderingContext2D;
    const sprites = { style, get: () => ({ width: 23, height: 23 }) } as unknown as SpriteCache;
    paintUnit(ctx, sprites, { sprite: 'enemy-rammer-teal', color: '#20b2aa', size: 45 });
    return drawn;
  };

  it('gives each bitmap pixel one whole cell in Retro, and the size of the unit elsewhere', () => {
    expect(painted('retro')).toBe(23 * GRID);
    expect(painted('futuristic')).toBe(45);
  });

  it('turns the Beam Shooter along its beam, and every other enemy along its flight', () => {
    const world = { beams: [{ id: 7, angle: 2 }] } as unknown as World;
    const enemy = (kind: string, beamId: number | null): EnemyState => ({ heading: 0.5, attack: { beamId }, def: { attack: { kind } } }) as unknown as EnemyState;
    expect(enemyTurn(enemy('beam', 7), world)).toBe(2);
    expect(enemyTurn(enemy('beam', null), world)).toBe(0.5);
    expect(enemyTurn(enemy('beam', 8), world)).toBe(0.5);
    expect(enemyTurn(enemy('dual', 7), world)).toBe(0.5);
  });

  it('keeps the bosses upright except in Futuristic', () => {
    expect(bossesTurn('retro')).toBe(false);
    expect(bossesTurn('modern')).toBe(false);
    expect(bossesTurn('futuristic')).toBe(true);
  });
});
