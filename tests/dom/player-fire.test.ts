/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { drawnWeapons, type ShipLook } from '../../js/modules/accounts/ship-look.ts';
import { enemyFireColour, PROJECTILE_COLORS } from '../../js/modules/render/enemy-fire-colours.ts';
import { FirePresenter } from '../../js/modules/render/fire-presenter.ts';
import { drawPlayerBeamArt, drawPlayerBurstArt } from '../../js/modules/render/player-fire-art.ts';
import { PLAYER_FIRE_SPRITES } from '../../js/modules/render/player-fire-sprites.ts';
import { DANGER, type DrawFrame } from '../../js/modules/render/presenter.ts';
import { withAlpha } from '../../js/modules/render/ship-module-painter.ts';
import type { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { contrast, PALETTE, rgbDistance } from '../../shared/ship-colours.ts';
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { SANTA_WEAPONS, WEAPON_EFFECTS } from '../../shared/weapon-loadout.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';
import type { World } from '../../js/modules/world/types.ts';
import { campaignEnd } from '../../js/modules/progression/level-planner.ts';
import { config, newWorld } from '../helpers/world.ts';

const CHRISTMAS = new Date('2026-12-24T12:00:00Z');
const SUMMER = new Date('2026-07-01T12:00:00Z');
const LOOK: ShipLook = { hull: '#dcc300', decal: '#a0e5ff', futuristicDesign: 'comet', ...STANDARD_WEAPONS };
const SANTA: ShipLook = { ...LOOK, futuristicDesign: 'santa' };
const [RED, GREEN] = ['#ff3b30', '#3fc463'] as const;

interface Drawn { readonly name: string; readonly args: readonly number[] }

/** A canvas that notes stroke colours and which picture was drawn where. */
function recorder(): { readonly ctx: CanvasRenderingContext2D; readonly strokes: string[]; readonly pictures: Drawn[] } {
  const strokes: string[] = [];
  const pictures: Drawn[] = [];
  const target: Record<string, unknown> = {
    globalAlpha: 1,
    drawImage: (image: { name: string }, ...args: number[]) => pictures.push({ name: image.name, args }),
  };
  const ctx = new Proxy(target, {
    get: (own, key) => (typeof key === 'string' && key in own ? own[key] : () => undefined),
    set: (own, key, value: unknown) => {
      if (key === 'strokeStyle' && typeof value === 'string') strokes.push(value);
      if (typeof key === 'string') own[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, strokes, pictures };
}

const spritesOf = (style: VisualStyleId): SpriteCache =>
  ({
    style,
    get: () => null,
    image: (name: string) => ({ name, naturalWidth: name.includes('beam') ? 256 : 1536, naturalHeight: name.includes('beam') ? 1280 : 256 }),
  }) as unknown as SpriteCache;

function armed(beams: 1 | 2): World {
  const world = newWorld({ mode: 'endless', startLevel: campaignEnd(config()) + 1 });
  world.run.arsenal.blaster = true;
  world.run.arsenal.alienLaser = true;
  world.run.arsenal.energyCapacity = 100;
  world.run.arsenal.energy = 100;
  world.run.arsenal.beam.status = 'firing';
  world.run.arsenal.beam.timer = 0.2;
  world.run.arsenal.beam.dual = beams === 2;
  world.playerShots.push({ id: 1, pos: { x: 100, y: 100 }, vel: { x: 300, y: 0 }, life: 1, damage: 10, dead: false });
  return world;
}

function draw(style: VisualStyleId, look: ShipLook, beams: 1 | 2 = 1, presenter = new FirePresenter(spritesOf(style), () => look), world = armed(beams)): ReturnType<typeof recorder> {
  const rec = recorder();
  const frame: DrawFrame = { ctx: rec.ctx, time: 0, dt: 0, reducedMotion: false, at: (body) => body.pos, width: 1280, height: 720 };
  presenter.draw(frame, world);
  return rec;
}
const beamPictures = (rec: ReturnType<typeof recorder>): string[] => [...new Set(rec.pictures.map((p) => p.name).filter((name) => name.includes('beam')))];

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the weapon look a player chose', () => {
  it('colours each weapon on its own in Modern, and follows the decal without a choice', () => {
    const look: ShipLook = { ...LOOK, weaponColours: { blaster: '#00ff88', beam: null, ion: null } };
    const { strokes } = draw('modern', look);
    expect(strokes).toContain(withAlpha('#00ff88', 0.85));
    expect(strokes).toContain(withAlpha('#a0e5ff', 0.9));
    expect(drawnWeapons(look, 'retro').blaster.colour).toBe('#a0e5ff');
  });

  it('draws the chosen effects in Futuristic', () => {
    const rec = draw('futuristic', { ...LOOK, weaponEffects: { blaster: 'flaming', beam: 'alien', ion: 'fire' } });
    expect(rec.pictures[0]?.name).toBe('player-shot-flaming');
    expect(beamPictures(rec)).toEqual(['player-beam-alien']);
  });

  it('has a picture for every effect on offer and for Santa', () => {
    const wanted = [
      ...WEAPON_EFFECTS.blaster.map((id) => `player-shot-${id}`),
      ...WEAPON_EFFECTS.beam.map((id) => `player-beam-${id}`),
      ...WEAPON_EFFECTS.ion.map((id) => `player-burst-${id}`),
      `player-shot-${SANTA_WEAPONS.blaster.effect}`,
      ...SANTA_WEAPONS.beams.map((beam) => `player-beam-${beam.effect}`),
      `player-burst-${SANTA_WEAPONS.ion.effect}`,
    ];
    expect([...PLAYER_FIRE_SPRITES.keys()].sort()).toEqual(wanted.sort());
  });

  it('makes the bright core as wide as the beam and ends with it', () => {
    const { ctx, pictures } = recorder();
    drawPlayerBeamArt(ctx, spritesOf('futuristic'), 'plasma', { from: { x: 0, y: 0 }, to: { x: 500, y: 0 }, width: 20 }, 1);
    // Size 1 of the plasma sheet has a core of 10 rows, so the art is drawn at twice its size.
    expect(pictures.at(-1)?.args).toEqual([0, 0, 250, 128, 0, -118, 500, 256]);
  });

  it('turns every second piece of a long beam round, so its ends meet without a seam', () => {
    const { ctx, pictures } = recorder();
    drawPlayerBeamArt(ctx, spritesOf('futuristic'), 'plasma', { from: { x: 0, y: 0 }, to: { x: 768, y: 0 }, width: 20 }, 1);
    expect(pictures.slice(-2).map(({ args }) => args)).toEqual([
      [0, 0, 256, 128, 0, -118, 512, 256],
      // The second piece begins with the last column of the art.
      [128, 0, 128, 128, -256, -118, 256, 256],
    ]);
  });

  it('starts a beam round, from behind its origin up to its full width', () => {
    const start = (width: number, length: number): readonly (readonly number[])[] => {
      const { ctx, pictures } = recorder();
      drawPlayerBeamArt(ctx, spritesOf('futuristic'), 'plasma', { from: { x: 0, y: 0 }, to: { x: length, y: 0 }, width }, 1);
      return pictures.map(({ args }) => args.slice(4)).filter(([x = 0]) => x < 0);
    };
    const slices = start(20, 500);
    expect(slices[0]?.[0]).toBeCloseTo(-10);
    const heights = slices.map(([, , , height = 0]) => height);
    expect(heights).toEqual(heights.toSorted((a, b) => a - b));
    expect(heights.at(-1)).toBeLessThanOrEqual(256);
    // A thin beam still reaches the nose of the drawn ship; a beam without length shows nothing.
    expect(start(2, 500)[0]?.[0]).toBeCloseTo(-8);
    expect(start(20, 0)).toEqual([]);
  });

  it('puts the ring of a pulse on the front that hits', () => {
    const { ctx, pictures } = recorder();
    drawPlayerBurstArt(ctx, spritesOf('futuristic'), 'void', { x: 0, y: 0 }, 79, 1000, false);
    expect(pictures[0]?.args.slice(4)).toEqual([-256, -256, 512, 512]);
  });
});

describe('the Santa ship', () => {
  it.each(['modern', 'futuristic'] as const)('fires a red beam on the left and a green one on the right in %s', (style) => {
    vi.useFakeTimers({ toFake: ['Date'], now: CHRISTMAS });
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const rec = draw(style, SANTA, 2);
    if (style === 'futuristic') expect(beamPictures(rec)).toEqual(['player-beam-xmas-red', 'player-beam-xmas-green']);
    else expect(rec.strokes.filter((c) => c === withAlpha(RED, 0.9) || c === withAlpha(GREEN, 0.9))).toEqual([withAlpha(RED, 0.9), withAlpha(GREEN, 0.9)]);
  });

  it('draws one beam red or green at random, the same for the whole sweep', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: CHRISTMAS });
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const presenter = new FirePresenter(spritesOf('futuristic'), () => SANTA);
    const world = armed(1);
    const beam = (): string[] => beamPictures(draw('futuristic', SANTA, 1, presenter, world));
    expect(beam()).toEqual(['player-beam-xmas-red']);
    random.mockReturnValue(0.9);
    expect(beam()).toEqual(['player-beam-xmas-red']);
    world.run.arsenal.beam.status = 'cooldown';
    expect(beam()).toEqual([]);
    world.run.arsenal.beam.status = 'firing';
    expect(beam()).toEqual(['player-beam-xmas-green']);
  });

  it('fires gold gifts in Modern', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: CHRISTMAS });
    expect(draw('modern', SANTA).pictures[0]?.name).toBe('player-shot-present');
  });

  it('has its own weapons only in season, and never in Retro', () => {
    expect(drawnWeapons(SANTA, 'modern', CHRISTMAS)).toBe(SANTA_WEAPONS);
    expect(drawnWeapons(SANTA, 'futuristic', SUMMER).blaster.effect).toBe('bullet');
    expect(drawnWeapons(SANTA, 'retro', CHRISTMAS).blaster.colour).toBe('#a0e5ff');
  });

  it('moves enemy fire away from its red, green and gold', () => {
    const own = [RED, GREEN, SANTA_WEAPONS.blaster.colour ?? ''];
    for (const colour of [DANGER, ...Object.values(PROJECTILE_COLORS)]) {
      const beside = enemyFireColour(colour, true);
      for (const santa of own) expect(rgbDistance(beside, santa), `${beside} beside ${santa}`).toBeGreaterThanOrEqual(PALETTE.minEnemyDistance);
      expect(contrast(beside, PALETTE.arenaBackground)).toBeGreaterThanOrEqual(PALETTE.minContrast);
      expect(enemyFireColour(colour, false)).toBe(colour);
    }
  });
});
