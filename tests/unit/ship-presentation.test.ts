import { describe, expect, it } from 'vitest';
import { positionedShipModules, shipMountToArena, type ShipMountTable } from '../../shared/ship-mount-geometry.ts';
import {
  buildShipPresentation,
  FUTURISTIC_SHEET_LAYER_ORDER,
  LAYER_COLOUR,
  SHIP_LAYER_IDS,
  variationFor,
  type ShipPresentationInput,
} from '../../shared/ship-presentation.ts';

const input = (overrides: Partial<ShipPresentationInput> = {}): ShipPresentationInput => ({
  style: 'modern',
  hullColour: '#123456',
  decalColour: '#abcdef',
  engineRank: 10,
  hullRank: 4,
  beamRank: 8,
  blasterRank: 6,
  ionCoreRank: 3,
  shieldRank: 7,
  beamVisible: true,
  beamAnimation: 'firing',
  blasterVisible: true,
  blasterAnimation: 'idle',
  shieldVisible: true,
  thrusting: true,
  hullHit: false,
  blasterTracks: { damage: 6, fireInterval: 5, range: 3, bulletSpeed: 2 },
  beamTracks: { damagePerSecond: 8, width: 4, range: 3 },
  innerWingBlasters: true,
  thirdNoseBlaster: false,
  wingTipLasers: true,
  ...overrides,
});

const MOUNTS: ShipMountTable = {
  modules: {
    noseBlasters: [{ x: 0.22, y: 0 }],
    innerWingBlasters: [{ x: -0.06, y: -0.22 }, { x: -0.06, y: 0.22 }],
    thirdNoseBlaster: [{ x: 0.33, y: 0 }],
    noseEmitter: [{ x: 0.4, y: 0 }],
    wingTipLasers: [{ x: -0.2, y: -0.36 }, { x: -0.2, y: 0.36 }],
  },
  engine: { x: -0.36, y: 0 },
};

describe('shared ship presentation contract', () => {
  it('defines one canonical back-to-front layer order', () => {
    expect(FUTURISTIC_SHEET_LAYER_ORDER).toEqual([
      { id: 'shield', row: 1 },
      { id: 'engine', row: 2 },
      { id: 'beamWeapon', row: 4 },
      { id: 'hull', row: 0 },
      { id: 'projectileWeapon', row: 3 },
      { id: 'ionCore', row: 5 },
    ]);
    expect(SHIP_LAYER_IDS).toEqual([
      'engineGlow', 'engine', 'beamWeapon', 'hull', 'projectileWeapon', 'ionCore', 'decal', 'shield',
    ]);
    expect(buildShipPresentation(input()).map((layer) => layer.id)).toEqual([...SHIP_LAYER_IDS]);
  });

  it('maps every independent component and weapon track to its own variation', () => {
    const layers = buildShipPresentation(input());
    const byId = Object.fromEntries(layers.map((layer) => [layer.id, layer]));
    expect(byId['engine']?.variation).toBe(10);
    expect(byId['hull']?.variation).toBe(4);
    expect(byId['beamWeapon']?.variation).toBe(8);
    expect(byId['projectileWeapon']?.variation).toBe(6);
    expect(byId['ionCore']?.variation).toBe(3);
    expect(byId['shield']?.variation).toBe(7);
    expect(byId['projectileWeapon']?.modules).toEqual([
      { id: 'innerWingBlasters', variation: 6 },
      { id: 'fireInterval', variation: 5 },
      { id: 'range', variation: 3 },
      { id: 'bulletSpeed', variation: 2 },
    ]);
    expect(byId['beamWeapon']?.modules).toEqual([
      { id: 'wingTipLasers', variation: 8 },
      { id: 'width', variation: 4 },
      { id: 'range', variation: 3 },
    ]);
  });

  it('replaces initial weapon mounts at the two progression milestones', () => {
    const initial = Object.fromEntries(buildShipPresentation(input({
      innerWingBlasters: false,
      thirdNoseBlaster: false,
      wingTipLasers: false,
    })).map((layer) => [layer.id, layer]));
    expect(initial['projectileWeapon']?.modules[0]).toMatchObject({ id: 'noseBlasters' });
    const initialMount = initial['projectileWeapon'];
    if (initialMount === undefined) throw new Error('Initial projectile layer is missing');
    const initialPoints = positionedShipModules(initialMount, MOUNTS, 100);
    expect(initialPoints).toHaveLength(1);
    expect(initialPoints[0]).toMatchObject({ id: 'noseBlasters', x: 22, y: 0 });
    expect(initial['beamWeapon']?.modules[0]).toMatchObject({ id: 'noseEmitter' });

    const upgraded = Object.fromEntries(buildShipPresentation(input({
      innerWingBlasters: true,
      thirdNoseBlaster: true,
      wingTipLasers: true,
    })).map((layer) => [layer.id, layer]));
    expect(upgraded['projectileWeapon']?.modules.map((module) => module.id)).toEqual([
      'innerWingBlasters', 'thirdNoseBlaster', 'fireInterval', 'range', 'bulletSpeed',
    ]);
    expect(upgraded['beamWeapon']?.modules.map((module) => module.id)).toEqual([
      'wingTipLasers', 'width', 'range',
    ]);
  });

  it('keeps visibility and animation separate from progression', () => {
    const layers = buildShipPresentation(input({
      beamVisible: false,
      blasterVisible: false,
      shieldVisible: false,
      ionCoreRank: 9,
      thrusting: false,
      hullHit: true,
      beamAnimation: 'locked',
    }));
    const byId = Object.fromEntries(layers.map((layer) => [layer.id, layer]));
    expect(byId['engineGlow']).toMatchObject({ visible: false, animation: 'idle' });
    expect(byId['beamWeapon']).toMatchObject({ visible: false, animation: 'locked' });
    expect(byId['projectileWeapon']?.visible).toBe(false);
    expect(byId['ionCore']).toMatchObject({ visible: true, variation: 9 });
    expect(byId['hull']?.animation).toBe('hit');
    expect(byId['shield']?.visible).toBe(false);
  });

  it('applies the same colour policy for Retro, Modern and Futuristic', () => {
    const modern = buildShipPresentation(input());
    expect(modern.every((layer) => layer.tint === (
      LAYER_COLOUR[layer.id] === 'hull' ? '#123456' : '#abcdef'
    ))).toBe(true);
    const retro = buildShipPresentation(input({ style: 'retro', decalColour: null }));
    expect(retro.every((layer) => layer.tint === '#123456')).toBe(true);
    expect(retro.find((layer) => layer.id === 'decal')?.visible).toBe(true);
    const futuristic = buildShipPresentation(input({ style: 'futuristic' }));
    expect(futuristic.every((layer) => layer.tint === null)).toBe(true);
  });

  it('resolves unlocked weapon modules through the shared configured mount table', () => {
    const projectile = buildShipPresentation(input()).find((layer) => layer.id === 'projectileWeapon');
    if (!projectile) throw new Error('Projectile presentation layer is missing');
    const points = positionedShipModules(projectile, MOUNTS, 100)
      .filter((point) => point.id === 'noseBlasters' || point.id === 'innerWingBlasters');
    expect(points).toHaveLength(2);
    expect(points.map(({ id, variation }) => ({ id, variation }))).toEqual([
      { id: 'innerWingBlasters', variation: 6 },
      { id: 'innerWingBlasters', variation: 6 },
    ]);
    expect(points[0]?.x).toBeCloseTo(-6);
    expect(points[0]?.y).toBeCloseTo(-22);
    expect(points[1]?.x).toBeCloseTo(-6);
    expect(points[1]?.y).toBeCloseTo(22);
  });

  it('transforms shared ship-space anchors into the same arena coordinates at any facing', () => {
    expect(shipMountToArena({ x: 100, y: 200 }, Math.PI / 2, 40, { x: 0.5, y: 0.25 })).toEqual({
      x: 90,
      y: 220,
    });
  });

  it('clamps fractional or out-of-range progression to the shared 1-to-10 scale', () => {
    expect([-2, 0, 0.9, 1, 4.9, 10, 12].map(variationFor)).toEqual([1, 1, 1, 1, 4, 10, 10]);
  });
});
