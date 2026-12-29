/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import { WINGMAN_ROLES } from '../../js/modules/config/wingmen-schema.ts';
import { FirePresenter } from '../../js/modules/render/fire-presenter.ts';
import { PlayerBeams, shotViews } from '../../js/modules/render/modern-fire-views.ts';
import type { DrawFrame } from '../../js/modules/render/presenter.ts';
import type { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { wingmanColour } from '../../js/modules/render/wingman-look.ts';
import { WingmanPresenter } from '../../js/modules/render/wingman-presenter.ts';
import { WINGMAN_SPRITES } from '../../js/modules/render/wingman-sprites.ts';
import { callWingmen } from '../../js/modules/wingmen/call-wingmen.ts';
import type { WingmanState, World } from '../../js/modules/world/types.ts';
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';
import { newWorld } from '../helpers/world.ts';

const LOOK = { hull: '#dcc300', decal: '#a0e5ff', futuristicDesign: 'comet', ...STANDARD_WEAPONS } as const;

function recorder(): { readonly frame: DrawFrame; readonly pictures: string[]; readonly arcs: { colour: unknown; end: number }[]; readonly strokes: unknown[] } {
  const pictures: string[] = [];
  const arcs: { colour: unknown; end: number }[] = [];
  const strokes: unknown[] = [];
  const target: Record<string, unknown> = { globalAlpha: 1 };
  target['drawImage'] = (image: { name: string }) => pictures.push(image.name);
  target['arc'] = (_x: number, _y: number, _r: number, _from: number, end: number) => arcs.push({ colour: target['strokeStyle'], end });
  target['createLinearGradient'] = () => ({ addColorStop: () => undefined });
  const ctx = new Proxy(target, {
    get: (own, key) => (typeof key === 'string' && key in own ? own[key] : () => undefined),
    set: (own, key, value) => {
      if (key === 'strokeStyle') strokes.push(value);
      if (typeof key === 'string') own[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { frame: { ctx, time: 0, dt: 0, reducedMotion: false, at: (body) => body.pos, width: 1280, height: 720 }, pictures, arcs, strokes };
}

const spritesOf = (style: VisualStyleId): SpriteCache =>
  ({ style, get: (name: string) => ({ name }), pixels: () => null, image: (name: string) => ({ name, naturalWidth: 256, naturalHeight: 1280 }) }) as unknown as SpriteCache;

function withWingman(role: (typeof WINGMAN_ROLES)[number]): { readonly world: World; readonly wingman: WingmanState } {
  const world = newWorld({ mode: 'endless', startLevel: 76 });
  callWingmen(world, role);
  const [wingman] = world.wingmen;
  if (wingman === undefined) throw new Error('no wingman came');
  world.wingmen.length = 1;
  return { world, wingman };
}

describe('the drawing of the wingmen', () => {
  it.each(WINGMAN_ROLES)('%s has a prepared Futuristic picture and shows it', (role) => {
    expect(WINGMAN_SPRITES.has(`wingman-${role}`)).toBe(true);
    const { frame, pictures } = recorder();
    new WingmanPresenter(spritesOf('futuristic'), () => undefined).draw(frame, withWingman(role).world);
    expect(pictures).toEqual([`wingman-${role}`]);
  });

  it('puts a ring in the colour of the role around it, whose arc is the time left', () => {
    const { world, wingman } = withWingman('sentinel');
    wingman.left /= 2;
    const { frame, arcs } = recorder();
    new WingmanPresenter(spritesOf('modern'), () => undefined).draw(frame, world);
    expect(arcs.map(({ colour }) => colour)).toEqual([wingmanColour('sentinel'), wingmanColour('sentinel')]);
    expect(arcs[1]?.end).toBeCloseTo(Math.PI / 2);
  });

  it('shows no ring on the way out, and nothing of a lost one', () => {
    const { world, wingman } = withWingman('pirate');
    wingman.leaving = 0.6;
    const out = recorder();
    const presenter = new WingmanPresenter(spritesOf('futuristic'), () => undefined);
    presenter.draw(out.frame, world);
    expect(out.arcs).toEqual([]);
    expect(out.pictures).toHaveLength(1);
    wingman.dead = true;
    const gone = recorder();
    presenter.draw(gone.frame, world);
    expect(gone.pictures).toEqual([]);
  });

  it('gives the fire of a wingman the colour of its role in every drawn style', () => {
    const { world, wingman } = withWingman('berserker');
    const red = wingmanColour('berserker');
    world.playerShots.push({ id: 900, pos: { x: 10, y: 10 }, vel: { x: 300, y: 0 }, life: 1, damage: 1, dead: false, wingman: wingman.id });
    world.playerShots.push({ id: 901, pos: { x: 10, y: 10 }, vel: { x: 300, y: 0 }, life: 1, damage: 1, dead: false });
    wingman.laser = { from: { x: 0, y: 0 }, to: { x: 100, y: 0 }, width: 8 };
    const { frame, strokes } = recorder();
    const [wing, own] = shotViews(frame, world, LOOK);
    expect(wing?.color).toBe(red);
    expect(own?.color).not.toBe(red);
    expect(new PlayerBeams().strokes(frame, world, LOOK).length).toBeGreaterThan(0);
    new FirePresenter(spritesOf('retro'), () => LOOK).draw(frame, world);
    expect(strokes).toContain(red);
  });
});
