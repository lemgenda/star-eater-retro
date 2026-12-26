import { describe, expect, it } from 'vitest';
import type { World } from '../../js/modules/world/types.ts';
import { EntityPresenter } from '../../js/modules/render/entity-presenter.ts';
import type { DrawFrame } from '../../js/modules/render/presenter.ts';
import type { SpriteCache } from '../../js/modules/render/sprite-cache.ts';

function renderEnemy(style: SpriteCache['style'], heading: number): number[] {
  const rotations: number[] = [];
  const ctx = {
    save: () => undefined,
    restore: () => undefined,
    translate: () => undefined,
    rotate: (angle: number) => rotations.push(angle),
    beginPath: () => undefined,
    arc: () => undefined,
    fill: () => undefined,
  } as unknown as CanvasRenderingContext2D;
  const sprites = { style, get: () => null } as unknown as SpriteCache;
  const enemy = {
    dead: false,
    pos: { x: 100, y: 120 },
    prev: { x: 100, y: 120 },
    spawning: 0,
    frozen: 0,
    heading,
    def: { size: 24, color: '#20b2aa', sprite: 'enemy-rammer-teal', pips: 0 },
    attack: { phase: 'idle', beamId: null },
  };
  const world = {
    collectables: [],
    enemies: [enemy],
    freeze: 0,
    config: { rules: { collectables: {}, levelFlow: {} } },
  } as unknown as World;
  const frame = {
    ctx,
    time: 0,
    reducedMotion: false,
    at: () => ({ x: 100, y: 120 }),
  } as unknown as DrawFrame;
  new EntityPresenter(sprites).draw(frame, world);
  return rotations;
}

describe('Futuristic enemy sprite orientation', () => {
  it('preserves the +x basis for Retro and Modern enemy art', () => {
    expect(renderEnemy('retro', 0)).toContain(0);
    expect(renderEnemy('modern', 0)).toContain(0);
  });

  it('rotates top-down Futuristic sprites from +y into the world heading', () => {
    expect(renderEnemy('futuristic', 0)).toContain(-Math.PI / 2);
    expect(renderEnemy('futuristic', Math.PI / 2)).toContain(0);
    expect(renderEnemy('futuristic', Math.PI)).toContain(Math.PI / 2);
  });
});
