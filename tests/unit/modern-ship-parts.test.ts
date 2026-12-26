import { describe, expect, it } from 'vitest';
import { buildModernShipPicture, type ModernShipParts } from '../../shared/modern-ship-parts.ts';
import { buildShipPresentation, type ShipPresentationInput } from '../../shared/ship-presentation.ts';
import { DEFAULT_PART_LAYOUT } from '../../shared/ship-part-layout.ts';
import { MODERN_SHIP_DESIGN_IDS } from '../../shared/ship-designs.ts';
import { MOUNT_TABLES } from '../../js/modules/render/ship-mounts.ts';

const STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const HULL = '#112233';
const DECAL = '#445566';

const picture = (state: Partial<ShipPresentationInput> = {}, look: Partial<ModernShipParts> = {}): string =>
  buildModernShipPicture({
    layers: buildShipPresentation({
      style: 'modern', hullColour: HULL, decalColour: DECAL,
      engineRank: 1, hullRank: 1, beamRank: 1, blasterRank: 1, ionCoreRank: 1, shieldRank: 1,
      beamVisible: true, beamAnimation: 'idle', blasterVisible: true, blasterAnimation: 'idle',
      shieldVisible: false, thrusting: true, hullHit: false, blasterTracks: {}, beamTracks: {},
      innerWingBlasters: false, thirdNoseBlaster: false, wingTipLasers: false, ...state,
    }),
    mounts: MOUNT_TABLES.modern,
    design: 'starfighter', hull: HULL, decal: DECAL, blaster: '#aa0001', beams: ['#aa0002', '#aa0003'], ion: '#aa0005', beamCore: '#aa0004', ...look,
  });

/** The markup of one part of the picture. */
const part = (svg: string, id: string): string | undefined =>
  new RegExp(`<g data-part="${id}"[^>]*>(.*?)</g>(?=<g data-part=|</svg>$)`, 'su').exec(svg)?.[1];

describe('Modern ship picture', () => {
  it('draws moved parts elsewhere and in their order, and is the same without a layout', () => {
    const parts = (svg: string): (string | undefined)[] => [...svg.matchAll(/data-part="(\w+)"/gu)].map((match) => match[1]);
    expect(picture({}, { layout: DEFAULT_PART_LAYOUT })).toBe(picture());
    const moved = picture({}, { layout: { order: ['ionCore', 'hull', 'engine', 'projectileWeapon', 'beamWeapon'], offsets: { ...DEFAULT_PART_LAYOUT.offsets, engine: { x: 0.1, y: 0.2 }, beamWeapon: { x: 0.1, y: 0 } } } });
    expect(parts(moved)).toEqual(['ionCore', 'hull', 'engineGlow', 'engine', 'projectileWeapon', 'beamWeapon', 'beamLenses']);
    // The nose points up: forward is up, starboard is right.
    for (const id of ['engineGlow', 'engine']) expect(moved).toContain(`data-part="${id}" transform="translate(85.4 -42.7)"`);
    for (const id of ['beamWeapon', 'beamLenses']) expect(moved).toContain(`data-part="${id}" transform="translate(0 -42.7)"`);
    expect(moved).not.toContain('data-part="hull" transform');
  });

  describe.each(MODERN_SHIP_DESIGN_IDS)('%s', (design) => {
    it.each([
      ['engineGlow', 'engineRank'],
      ['engine', 'engineRank'],
      ['beamLenses', 'beamRank'],
      ['hull', 'hullRank'],
      ['projectileWeapon', 'blasterRank'],
      ['ionCore', 'ionCoreRank'],
    ] as const)('shows ten different steps of %s and changes no other part with them', (id, rank) => {
      const drawn = STEPS.map((step) => picture({ [rank]: step }, { design }));
      const own = drawn.map((svg) => part(svg, id));
      expect(own).not.toContain(undefined);
      expect(new Set(own).size).toBe(10);
      for (const other of ['beamLenses', 'hull', 'projectileWeapon', 'ionCore'].filter((name) => name !== id)) {
        expect(new Set(drawn.map((svg) => part(svg, other))).size).toBe(1);
      }
    });

    it('bolts panels on with the Structural Integrity steps and never takes one off', () => {
      const plates = STEPS.map((step) => picture({ hullRank: step }, { design }).split('stroke-linejoin').length);
      expect(plates).toEqual([...plates].sort((a, b) => a - b));
      expect(plates.at(-1)).toBeGreaterThan(plates[0] ?? 0);
    });
  });

  it('draws the visible parts back to front and leaves out the hidden ones', () => {
    const order = (svg: string): (string | undefined)[] => [...svg.matchAll(/data-part="(\w+)"/gu)].map((match) => match[1]);
    expect(order(picture())).toEqual(['engineGlow', 'engine', 'beamWeapon', 'hull', 'projectileWeapon', 'ionCore', 'beamLenses']);
    expect(order(picture({ thrusting: false, beamVisible: false, blasterVisible: false, shieldVisible: true }))).toEqual(['engine', 'hull', 'ionCore']);
  });

  it('puts one weapon on each mount of the milestones', () => {
    const count = (svg: string, colour: string): number => svg.split(`fill="${colour}"`).length - 1;
    // At step 1 a gun has one ring in its colour.
    expect(count(picture(), '#aa0001')).toBe(1);
    expect(count(picture({ innerWingBlasters: true }), '#aa0001')).toBe(2);
    expect(count(picture({ innerWingBlasters: true, thirdNoseBlaster: true }), '#aa0001')).toBe(3);
    expect(count(picture(), '#aa0004')).toBe(1);
    const wings = picture({ wingTipLasers: true });
    expect([count(wings, '#aa0002'), count(wings, '#aa0003'), count(wings, '#aa0004')]).toEqual([1, 1, 2]);
  });

  it('uses solid colours only and takes nothing but colours from the look', () => {
    for (const step of STEPS) {
      expect(picture({ engineRank: step, beamRank: step, hullRank: step, blasterRank: step, ionCoreRank: step })).not.toMatch(/gradient|filter|url\(/iu);
    }
    const hostile = 'red" onload="alert(1)';
    expect(picture({}, { hull: hostile, decal: hostile, blaster: hostile, beams: [hostile, hostile], ion: hostile })).not.toContain('onload');
  });

  it('colours hull and decal panels apart, and darkens the hull where there is no decal', () => {
    expect(part(picture(), 'hull')).toContain(DECAL);
    expect(part(picture({}, { decal: null }), 'hull')).not.toContain(DECAL);
  });

  it('gives a hull too dark for the arena a light edge', () => {
    expect(picture({}, { hull: '#030414' })).toContain('#eaf8f8');
    expect(picture({}, { hull: '#dcc300' })).not.toContain('#eaf8f8');
  });

  it('shortens the flames for the flicker and nothing else', () => {
    const [long, short] = [picture(), picture({}, { shortFlame: true })];
    expect(part(short, 'engineGlow')).not.toBe(part(long, 'engineGlow'));
    expect(part(short, 'hull')).toBe(part(long, 'hull'));
  });

  it('draws a hull with its own art at the size of the ship, whatever size its file has', () => {
    const svg = picture({}, { ownHull: { id: 'santa', svg: '<?xml version="1.0"?>\n<svg x="0px" y="0px" width="9" viewBox="0 0 300 300"><path id="sleigh"/></svg>' } });
    expect(svg).toContain('data-ship-art="santa"');
    expect(part(svg, 'hull')).toBe('<svg width="427" height="427" x="42.5" y="42.5" viewBox="0 0 300 300"><path id="sleigh"/></svg>');
  });
});
