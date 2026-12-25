/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShipLook } from '../../js/modules/accounts/ship-look.ts';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { spawnEnemyOfType } from '../../js/modules/enemies/director.ts';
import { assetRegistry } from '../../js/modules/render/asset-registry.ts';
import { Effects } from '../../js/modules/render/effects.ts';
import { Exhaust } from '../../js/modules/render/exhaust.ts';
import { PROJECTILE_COLORS } from '../../js/modules/render/enemy-fire-colours.ts';
import { shotViews } from '../../js/modules/render/modern-fire-views.ts';
import { objectPicture } from '../../js/modules/render/modern-object-art.ts';
import { ModernObjectLayer } from '../../js/modules/render/modern-object-layer.ts';
import type { DrawFrame } from '../../js/modules/render/presenter.ts';
import { iconPlace } from '../../js/modules/render/projectile-icons.ts';
import { Renderer } from '../../js/modules/render/renderer.ts';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import type { BeamState, ProjectileState, World } from '../../js/modules/world/types.ts';
import { installCanvas, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';
import { config, newWorld } from '../helpers/world.ts';

beforeEach(() => {
  loadIndexHtml();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const look = (): ShipLook => ({ hull: '#daa520', decal: '#ffffff', futuristicDesign: 'white', ...STANDARD_WEAPONS });

const PLACE = { scale: 0.5, x: 10, y: 20 };

const frame = (over: Partial<DrawFrame> = {}): DrawFrame => ({
  ctx: installCanvas().context, time: 0, dt: 0.016, reducedMotion: true, at: (body) => body.pos, width: 1280, height: 720, ...over,
});

/** A world with one Gold Star, one enemy that has arrived, and one boss. */
function scene(): World {
  const world = newWorld();
  world.enemies.length = 0;
  world.collectables.length = 0;
  spawnCollectable(world, 'goldStar', { x: 200, y: 100 });
  const [type] = world.config.enemies.keys();
  if (type === undefined) throw new Error('no enemy');
  const enemy = spawnEnemyOfType(world, type, false);
  Object.assign(enemy, { spawning: 0, pos: { x: 400, y: 300 }, heading: 1 });
  world.bosses.push(createBoss(world, bossDef(world.config, 'skullReaper'), false, 0, 1));
  return world;
}

function layerWith(): ModernObjectLayer {
  installCanvas();
  return new ModernObjectLayer(byId('arena', HTMLCanvasElement), look, new Exhaust(), (id, color) => `data:,${id}${color ?? ''}`);
}

const node = (kind: string): HTMLImageElement => {
  const found = document.querySelector<HTMLImageElement>(`[data-object^="${kind}-"]`);
  if (found === null) throw new Error(`No ${kind} in the layer`);
  return found;
};
const count = (): number => document.querySelectorAll('.modern-object').length;

describe('Modern object layer', () => {
  it('shows each object once, at its place and size on the page, and keeps its element', () => {
    const layer = layerWith();
    const world = scene();
    layer.render(frame(), world, new Effects(), PLACE);
    expect(count()).toBe(3);
    const enemy = node('enemy');
    const def = world.enemies[0]?.def;
    if (def === undefined) throw new Error('no enemy');
    const size = def.size * PLACE.scale;
    expect(parseFloat(enemy.style.width)).toBeCloseTo(size, 1);
    expect(enemy.style.transform).toBe(`translate(${(10 + 200 - size / 2).toFixed(2)}px, ${(20 + 150 - size / 2).toFixed(2)}px) rotate(1.0000rad) scale(1.000)`);
    const pips = document.querySelector<HTMLImageElement>('.modern-pips')?.src ?? '';
    expect(decodeURIComponent(pips).split('<path')).toHaveLength(def.pips + 1);
    for (const enemyState of world.enemies) enemyState.pos = { x: 500, y: 300 };
    layer.render(frame(), world, new Effects(), PLACE);
    expect(node('enemy')).toBe(enemy);
    expect(enemy.style.transform).toContain(`translate(${(10 + 250 - size / 2).toFixed(2)}px`);
  });

  it('colours frozen enemies, hides arriving ones and fades a hidden boss', () => {
    const layer = layerWith();
    const world = scene();
    world.freeze = 1;
    for (const boss of world.bosses) boss.move.fade = 1;
    layer.render(frame(), world, new Effects(), PLACE);
    expect(node('enemy').src).toContain('#9fdfff');
    expect(node('boss').style.opacity).toBe('0.35');
    for (const enemy of world.enemies) enemy.spawning = 1;
    layer.render(frame(), world, new Effects(), PLACE);
    expect(node('enemy').style.opacity).toBe('0');
  });

  it('takes away what is gone, and blinks a collectable at the end of its life', () => {
    const layer = layerWith();
    const world = scene();
    layer.render(frame(), world, new Effects(), PLACE);
    for (const enemy of world.enemies) enemy.dead = true;
    for (const item of world.collectables) item.life = 0.5;
    layer.render(frame({ time: 0 }), world, new Effects(), PLACE);
    expect(count()).toBe(1);
    layer.render(frame({ time: 0.25 }), world, new Effects(), PLACE);
    expect(count()).toBe(2);
    layer.clear();
    expect(count()).toBe(0);
    layer.dispose();
    expect(document.querySelector('.modern-object-layer')).toBeNull();
  });

  it('gives a star its glint only while it twinkles, and takes it away with the star', () => {
    const layer = layerWith();
    const world = scene();
    const [star] = world.collectables;
    if (star === undefined) throw new Error('no star');
    const glint = (): HTMLElement | null => document.querySelector<HTMLElement>('.modern-glint');
    layer.render(frame(), world, new Effects(), PLACE);
    expect(glint()).toBeNull();
    for (star.age = 1; glint() === null && star.age < 4; star.age += 0.1) layer.render(frame({ reducedMotion: false }), world, new Effects(), PLACE);
    expect(Number(glint()?.style.opacity)).toBeGreaterThan(0);
    star.dead = true;
    layer.render(frame(), world, new Effects(), PLACE);
    expect(glint()).toBeNull();
  });

  it('tumbles a wreck in one element, and holds it still with reduced motion', () => {
    const layer = layerWith();
    const world = scene();
    const effects = new Effects();
    effects.bossDeath('skullReaper', { x: 300, y: 240 }, 80);
    const [wreck] = effects.wrecks;
    if (wreck === undefined) throw new Error('no wreck');
    layer.render(frame({ reducedMotion: false }), world, effects, PLACE);
    const first = node('wreck');
    expect(first.src).toContain('#ffffff');
    wreck.age = wreck.duration / 2;
    layer.render(frame({ reducedMotion: false }), world, effects, PLACE);
    expect(node('wreck')).toBe(first);
    expect(parseFloat(first.style.width)).toBeLessThan(40);
    expect(first.style.transform).not.toContain('rotate(0.0000rad)');
    layer.render(frame(), world, effects, PLACE);
    expect(first.style.transform).toContain('rotate(0.0000rad)');
  });
});

describe('Modern fire', () => {
  const shot = (over: Partial<ProjectileState>): ProjectileState => ({
    id: 900, kind: 'burst', radius: 8, fromBoss: false, skin: null, pos: { x: 200, y: 100 }, prev: { x: 200, y: 100 }, vel: { x: 0, y: 100 },
    life: 9, age: 0, turnRate: 0, splitAfter: 0, splitCount: 0, splitSpeed: 0, dead: false, ...over,
  });
  const beam = (over: Partial<BeamState> = {}): BeamState => ({
    id: 901, kind: 'beam', owner: 1, origin: { x: 10, y: 20 }, angle: 0, length: 100, width: 8, telegraph: 1, active: 1, age: 1.5, dead: false, ...over,
  } as unknown as BeamState);
  const lines = (depth: 'under' | 'over'): SVGLineElement[] => [...document.querySelectorAll<SVGLineElement>(`.modern-beams-${depth} line`)];

  it('lays the body of a shot on its place, turned along its flight, over the objects', () => {
    const layer = layerWith();
    const world = scene();
    world.projectiles.push(shot({ skin: 'enemy-shooter-teal' }));
    layer.render(frame(), world, new Effects(), PLACE);
    const { size, angle, pivot } = iconPlace('shot-teal', 8, Math.PI / 2);
    const picture = node('shot');
    expect(picture.src).toContain('shot-teal');
    expect(picture.dataset['depth']).toBe('fire');
    expect(picture.style.transformOrigin).toBe(`${(pivot.x * 100).toFixed(2)}% ${(pivot.y * 100).toFixed(2)}%`);
    expect(picture.style.transform).toBe(
      `translate(${(10 + 100 - size * 0.5 * pivot.x).toFixed(2)}px, ${(20 + 50 - size * 0.5 * pivot.y).toFixed(2)}px) rotate(${angle.toFixed(4)}rad) scale(1.000)`,
    );
    for (const projectile of world.projectiles) projectile.dead = true;
    layer.render(frame(), world, new Effects(), PLACE);
    expect(document.querySelector('[data-object^="shot-"]')).toBeNull();
  });

  it('has a picture for every shot an enemy, a boss or the player can fire, so none is invisible', () => {
    // In season, so the Santa ship fires its gifts.
    vi.useFakeTimers({ now: new Date(2026, 11, 24), toFake: ['Date'] });
    const skins = [...config().enemies.values()].map((def) => def.sprite);
    const kinds = Object.keys(PROJECTILE_COLORS) as ProjectileState['kind'][];
    const world = newWorld();
    world.playerShots.push({ id: 1, pos: { x: 1, y: 1 }, vel: { x: 1, y: 0 }, life: 1, damage: 1, dead: false });
    world.projectiles.push(...kinds.flatMap((kind) => [null, ...skins].map((skin) => shot({ kind, skin }))));
    for (const santa of [false, true]) {
      const views = shotViews(frame(), world, { ...look(), futuristicDesign: santa ? 'santa' : 'white' });
      expect(views).toHaveLength(world.projectiles.length + 1);
      for (const view of views) expect(objectPicture(view.sprite, view.color), view.sprite).not.toBeNull();
      expect(views.at(-1)?.sprite).toBe(santa ? 'gift' : 'shot-player');
    }
  });

  it('draws enemy beams under the objects: dashed as a warning, solid when live', () => {
    const layer = layerWith();
    const world = scene();
    world.beams.push(beam({ age: 0.5 }));
    layer.render(frame(), world, new Effects(), PLACE);
    expect(lines('under').map((line) => line.getAttribute('stroke-dasharray'))).toEqual(['12 10']);
    const [first] = lines('under');
    world.beams[0] = beam();
    layer.render(frame(), world, new Effects(), PLACE);
    expect(lines('under').map((line) => line.getAttribute('stroke-dasharray'))).toEqual(['none', 'none']);
    expect(lines('under')[0]).toBe(first);
    expect(lines('under')[0]?.getAttribute('x2')).toBe('110.00');
    layer.clear();
    expect(lines('under')).toEqual([]);
  });

  it('draws the beam of the player over the objects, and nothing before it has a length', () => {
    const layer = layerWith();
    const world = scene();
    world.bosses.length = 0;
    world.enemies.length = 0;
    Object.assign(world.run.arsenal.beam, { status: 'firing', timer: 0 });
    layer.render(frame(), world, new Effects(), PLACE);
    expect(lines('over')).toEqual([]);
    world.run.arsenal.beam.timer = 0.2;
    layer.render(frame(), world, new Effects(), PLACE);
    expect(lines('over')).toHaveLength(3);
  });

  it("shows the Cosmic Horror's eyes between the objects and the fire", () => {
    const layer = layerWith();
    const world = scene();
    world.eyes.push({ id: 5, boss: 1, pos: { x: 100, y: 100 }, life: 1, dead: false });
    layer.render(frame(), world, new Effects(), PLACE);
    expect(node('eye').dataset['depth']).toBe('eye');
    expect(objectPicture('boss-eye', null)).toContain(encodeURIComponent('#c77dff'));
  });
});

describe('Modern art', () => {
  it('has a picture in the asked colour for every enemy, boss and collectable', () => {
    const { enemies, bosses, rules } = config();
    const ids = [...enemies.values(), ...bosses.values(), ...Object.values(rules.collectables.kinds)].map((def) => def.sprite);
    for (const id of new Set(ids)) {
      const picture = objectPicture(id, '#123456');
      expect(picture, id).toMatch(/^data:image\/svg\+xml,/u);
      expect(decodeURIComponent(picture ?? ''), id).toContain('fill="#123456"');
      expect(objectPicture(id, '#123456')).toBe(picture);
    }
    expect(objectPicture('no-such-picture', '#fff')).toBeNull();
  });

  it('loads no raster picture as an object of Modern', async () => {
    const urls = [...(await assetRegistry.resolve('modern')).values(), ...(await assetRegistry.choices('modern')).values()];
    expect(urls.length).toBeGreaterThan(40);
    expect(urls.filter((url) => !/\.svg(?:$|\?)|^data:image\/svg/u.test(url))).toEqual([]);
  });
});

describe('renderer in Modern', () => {
  it('moves the objects from the canvas to the page once the art is there, and back for another style', async () => {
    installCanvas();
    const cache = new SpriteCache();
    const load = async (style: 'modern' | 'retro'): Promise<void> => {
      await cache.load(style);
    };
    vi.stubGlobal('Image', class { decode = (): Promise<void> => Promise.resolve(); });
    await load('modern');
    const renderer = new Renderer(byId('arena', HTMLCanvasElement), cache, new Effects(), look);
    const world = scene();
    const under = document.querySelector<HTMLCanvasElement>('.modern-under-canvas');
    renderer.render(world, 1, 0);
    expect(under?.hidden).toBe(true);
    expect(count()).toBe(0);
    await vi.waitFor(() => {
      renderer.render(world, 1, 0);
      expect(count()).toBe(3);
    });
    expect(under?.hidden).toBe(false);
    await load('retro');
    renderer.render(world, 1, 0);
    expect(count()).toBe(0);
    expect(under?.hidden).toBe(true);
    renderer.dispose();
  });
});
