import { describe, expect, it } from 'vitest';
import {
  buildShipPresentation,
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

describe('shared ship presentation contract', () => {
  it('defines one canonical back-to-front layer order', () => {
    expect(SHIP_LAYER_IDS).toEqual([
      'engineGlow', 'engine', 'beamWeapon', 'hull', 'projectileWeapon', 'decal', 'shield',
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
    expect(byId['shield']?.variation).toBe(7);
    expect(byId['projectileWeapon']?.modules).toEqual([
      { id: 'noseBlasters', variation: 6 },
      { id: 'innerWingBlasters', variation: 6 },
      { id: 'fireInterval', variation: 5 },
      { id: 'range', variation: 3 },
      { id: 'bulletSpeed', variation: 2 },
    ]);
    expect(byId['beamWeapon']?.modules).toEqual([
      { id: 'noseEmitter', variation: 8 },
      { id: 'wingTipLasers', variation: 8 },
      { id: 'width', variation: 4 },
      { id: 'range', variation: 3 },
    ]);
  });

  it('keeps visibility and animation separate from progression', () => {
    const layers = buildShipPresentation(input({
      beamVisible: false,
      blasterVisible: false,
      shieldVisible: false,
      thrusting: false,
      hullHit: true,
      beamAnimation: 'locked',
    }));
    const byId = Object.fromEntries(layers.map((layer) => [layer.id, layer]));
    expect(byId['engine']Glow).toMatchObject({ visible: false, animation: 'idle' });
    expect(byId['beamWeapon']).toMatchObject({ visible: false, animation: 'locked' });
    expect(byId['projectileWeapon']?.visible).toBe(false);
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

  it('clamps fractional or out-of-range progression to the shared 1-to-10 scale', () => {
    expect([-2, 0, 0.9, 1, 4.9, 10, 12].map(variationFor)).toEqual([1, 1, 1, 1, 4, 10, 10]);
  });
});
