/**
 * @vitest-environment jsdom
 *
 * Presentation styles (spec 20.1): one game, three looks. The asset
 * registry falls back per asset, every style renders the same world, and
 * no style can change what the simulation does.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { assetId } from '../../js/modules/render/asset-id.ts';
import { AssetRegistry, assetRegistry } from '../../js/modules/render/asset-registry.ts';
import type { ShipLook } from '../../js/modules/accounts/ship-look.ts';
import { CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS, MODERN_SHIP_DESIGN_IDS } from '../../shared/ship-designs.ts';
import { RetryWait } from '../../js/modules/core/retry-wait.ts';
import { Effects } from '../../js/modules/render/effects.ts';
import { Renderer } from '../../js/modules/render/renderer.ts';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { DEFAULT_VISUAL_STYLE, VISUAL_STYLE_IDS } from '../../shared/visual-styles.ts';
import { botInput } from '../../tooling/bot-pilot.ts';
import { installCanvas, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { newWorld, run } from '../helpers/world.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';

beforeEach(() => {
  loadIndexHtml();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const ROOT = process.cwd();
const RENDER = join(ROOT, 'js', 'modules', 'render');

describe('asset registry', () => {
  const registry = new AssetRegistry(
    { 'design/ship.svg': 'base-ship', 'design/enemy.svg': 'base-enemy' },
    { retro: () => Promise.resolve(new Map([['ship', 'retro-ship']])) },
  );

  it('names an asset by its file name without the extension', () => {
    expect(assetId('../../assets/images/styles/modern/ships/player-avatar.svg')).toBe('player-avatar');
    expect(assetId('styles/retro/ship.png')).toBe('ship');
  });

  it('uses a style own art where it has some and the base art for the rest', async () => {
    const retro = await registry.resolve('retro');
    expect(retro.get('ship')).toBe('retro-ship');
    expect(retro.get('enemy')).toBe('base-enemy');
    expect([...(await registry.own('retro')).keys()]).toEqual(['ship']);
  });

  it('gives a style without art of its own the base art for every asset', async () => {
    const futuristic = await registry.resolve('futuristic');
    expect([...futuristic]).toEqual([
      ['ship', 'base-ship'],
      ['enemy', 'base-enemy'],
    ]);
    expect((await registry.own('futuristic')).size).toBe(0);
    expect((await registry.own('modern')).size).toBe(0);
  });

  it('registers today art as the base, so every style can draw every sprite', async () => {
    const modern = join(ROOT, 'assets', 'images', 'styles', 'modern');
    const files = ['bosses', 'enemies', 'collectables', 'collectables/solid', 'projectiles', 'ships']
      .flatMap((folder) => readdirSync(join(modern, folder)))
      .filter((file) => /^(?:boss|enemy|collectable|projectile|player)-.+\.svg$/u.test(file));
    // One picture for each id, so none hides another.
    expect(new Set(files).size).toBe(files.length);
    expect([...assetRegistry.ids()].sort()).toEqual(files.map((f) => assetId(f)).sort());
    const resolved = await Promise.all(VISUAL_STYLE_IDS.map(async (style) => [style, await assetRegistry.resolve(style)] as const));
    // A style may add ids the base art does not have; it may not lack one.
    for (const [style, urls] of resolved) expect(assetRegistry.ids().filter((id) => !urls.has(id)), style).toEqual([]);
    // Loads every sprite module of every style: 1.2 s alone, up to 6.2 s under coverage on a loaded machine.
  }, 30_000);

  it('keeps Retro on its procedural pixel renderer and treats nested Futuristic art as a separate asset family', async () => {
    const base = new Set(assetRegistry.ids());
    const drawn = [...base];
    const retro = [...(await assetRegistry.own('retro')).keys()];
    expect(retro.filter((id) => !base.has(id)), 'retro stray ids').toEqual([]);
    // Retro no longer ships generic PNG sprites: its gameplay art is drawn procedurally on the pixel grid.
    expect(retro).toEqual([]);

    // Nested boss, enemy and collectable WebP files are mapped onto the logical
    // IDs consumed by data/*.json, eight projectile sheets onto shots, eight
    // beams onto the ships that fire them and two explosion strips onto blasts.
    // Other nested VFX, chassis, background and HUD assets remain separate
    // from this generic registry.
    const futuristicRoot = join(ROOT, 'assets', 'images', 'styles', 'futuristic');
    const nestedFiles = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? nestedFiles(path) : [path];
    });
    const futuristicFiles = nestedFiles(futuristicRoot);
    expect(futuristicFiles.length).toBeGreaterThan(0);
    const imageFiles = futuristicFiles.filter((path) => /\.(?:png|jpe?g|webp)$/iu.test(path));
    const sourceFiles = futuristicFiles.filter((path) => !/\.(?:png|jpe?g|webp)$/iu.test(path));
    expect(imageFiles).toHaveLength(309);
    expect(sourceFiles).toEqual([]);
    const futuristic = [...(await assetRegistry.own('futuristic')).keys()];
    const objectIds = drawn.filter((id) => /^(?:boss|enemy|collectable)-/u.test(id));
    const projectileIds = ['projectile-meteor', 'projectile-big-meteor', 'projectile-skull', 'projectile-missile'];
    const colours = ['blue', 'pink', 'silver', 'teal'];
    const fireIds = colours.flatMap((colour) => [`shot-${colour}`, `beam-enemy-beam-shooter-${colour}`, `beam-enemy-destroyer-${colour}`]);
    const blastIds = ['blast-fire', 'blast-plasma'];
    expect([...futuristic].sort()).toEqual([...objectIds, ...projectileIds, ...fireIds, ...blastIds].sort());
  });

  it('keeps Modern free of prepared raster sprites: its icons and the base art are vectors', async () => {
    const own = [...(await assetRegistry.own('modern')).keys()];
    expect(own.filter((id) => id.startsWith('shot-'))).toHaveLength(9);
    // The hull plate, the bullet and the bullet pack keep the base icon (owner).
    const base = assetRegistry.ids().filter((id) => id.startsWith('collectable-') && !own.includes(id));
    expect(base.sort()).toEqual(['collectable-bullet', 'collectable-bullet-pack', 'collectable-hull-plate']);
    const modern = await assetRegistry.resolve('modern');
    expect(assetRegistry.ids().filter((id) => !modern.has(id))).toEqual([]);
    expect([...modern.values()].every((url) => url.endsWith('.svg'))).toBe(true);
  });

  it('starts on the default style', () => {
    expect(DEFAULT_VISUAL_STYLE).toBe('retro');
    expect(new SpriteCache().style).toBe(DEFAULT_VISUAL_STYLE);
  });
});

describe('Futuristic sprite colour handling', () => {
  it('preserves full-colour boss and enemy WebP art instead of applying a second gameplay tint', async () => {
    class FullColourImage {
      readonly naturalWidth = 10;
      readonly naturalHeight = 10;
      decoding: 'async' | 'sync' | 'auto' = 'auto';
      src = '';
      decode(): Promise<void> { return Promise.resolve(); }
    }
    const fillRect = vi.fn();
    const context = {
      drawImage: vi.fn(),
      fillRect,
      globalCompositeOperation: 'source-over',
      imageSmoothingEnabled: true,
    } as unknown as CanvasRenderingContext2D;
    vi.stubGlobal('Image', FullColourImage);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => context);
    const registry = new AssetRegistry(
      { 'design/base.svg': 'base-url' },
      { futuristic: () => Promise.resolve(new Map([['boss-biohazard-titan', 'futuristic-boss-url']])) },
    );
    const sprites = new SpriteCache(registry);
    await sprites.load('futuristic');
    expect(sprites.get('boss-biohazard-titan', '#20b2aa', 32)).not.toBeNull();
    expect(fillRect).not.toHaveBeenCalled();
    expect(context.globalCompositeOperation).toBe('source-over');

    // The single-colour base art it falls back to is black or the wrong colour without the tint.
    expect(sprites.get('base', '#ff6b6b', 32)).not.toBeNull();
    expect(context.globalCompositeOperation).toBe('source-in');
    expect(context.fillStyle).toBe('#ff6b6b');
    expect(fillRect).toHaveBeenCalledTimes(1);
  });
});

describe('two styles asked for at once', () => {
  it('ends on the newer one, even when the older one arrives last', async () => {
    const arrive = new Map<string, () => void>();
    class SlowImage {
      readonly naturalWidth = 10;
      readonly naturalHeight = 10;
      decoding = 'auto';
      src = '';
      decode(): Promise<void> {
        return new Promise((resolve) => arrive.set(this.src, resolve));
      }
    }
    vi.stubGlobal('Image', SlowImage);
    const sprites = new SpriteCache(new AssetRegistry(
      { 'design/ship.svg': 'base' },
      { modern: () => Promise.resolve(new Map([['ship', 'modern-ship']])), futuristic: () => Promise.resolve(new Map([['ship', 'futuristic-ship']])) },
    ));
    const older = sprites.load('modern');
    const newer = sprites.load('futuristic');
    await vi.waitFor(() => {
      expect(arrive.size).toBe(2);
    });
    arrive.get('futuristic-ship')?.();
    await newer;
    arrive.get('modern-ship')?.();
    await older;
    expect(sprites.style).toBe('futuristic');
    expect(sprites.image('ship')?.src).toBe('futuristic-ship');
  });
});

describe('art that did not load', () => {
  it('is asked for again after a wait, and shown once it is there', async () => {
    let broken = true;
    let asked = 0;
    class FlakyImage {
      readonly naturalWidth = 10;
      readonly naturalHeight = 10;
      decoding = 'auto';
      src = '';
      decode(): Promise<void> {
        asked += 1;
        return broken ? Promise.reject(new DOMException('no connection', 'EncodingError')) : Promise.resolve();
      }
    }
    vi.stubGlobal('Image', FlakyImage);
    installCanvas();
    let time = 0;
    const sprites = new SpriteCache(new AssetRegistry({ 'design/base.svg': 'base-url' }, {}), new RetryWait(() => time));
    await sprites.load('futuristic');
    for (let frame = 0; frame < 100; frame++) expect(sprites.get('base', '#ff6b6b', 32)).toBeNull();
    expect(asked).toBe(1);
    broken = false;
    time = 250;
    expect(sprites.get('base', '#ff6b6b', 32)).toBeNull();
    await vi.waitFor(() => { expect(sprites.get('base', '#ff6b6b', 32)).not.toBeNull(); });
    expect(asked).toBe(2);
  });
});

describe('a change of style', () => {
  it('keeps the old art on show until all of the new art is there', async () => {
    const waiting: (() => void)[] = [];
    let slow = false;
    class SlowImage {
      readonly naturalWidth = 10;
      readonly naturalHeight = 10;
      decoding = 'auto';
      src = '';
      decode(): Promise<void> {
        return slow ? new Promise((resolve) => { waiting.push(resolve); }) : Promise.resolve();
      }
    }
    vi.stubGlobal('Image', SlowImage);
    installCanvas();
    const sprites = new SpriteCache(new AssetRegistry(
      { 'design/base.svg': 'base-url' },
      { futuristic: () => Promise.resolve(new Map([['boss', 'boss-url']])) },
    ));
    await sprites.load('retro');
    slow = true;
    const change = sprites.load('futuristic');
    await vi.waitFor(() => { expect(waiting).toHaveLength(2); });
    waiting[0]?.();
    expect(sprites.style).toBe('retro');
    expect(sprites.image('base')).not.toBeNull();
    expect(sprites.image('boss')).toBeNull();
    waiting[1]?.();
    await change;
    expect(sprites.style).toBe('futuristic');
    expect(sprites.image('base')).not.toBeNull();
    expect(sprites.image('boss')).not.toBeNull();
  });
});

describe('style independence', () => {
  it('renders the same world with every style and ship design and leaves the world as it was', async () => {
    for (const style of VISUAL_STYLE_IDS) {
      const sprites = new SpriteCache(new AssetRegistry({}, {}));
      await sprites.load(style);
      expect(sprites.style).toBe(style);
      const rec = installCanvas();
      const world = newWorld({ startLevel: 30, seed: 7 });
      world.player.lives = 9;
      run(world, 12, botInput);
      const before = JSON.stringify({ player: world.player, enemies: world.enemies, bosses: world.bosses, rules: world.config.rules });
      let look: ShipLook = { hull: '#daa520', decal: '#ffffff', futuristicDesign: 'white', ...STANDARD_WEAPONS };
      const renderer = new Renderer(byId('arena', HTMLCanvasElement), sprites, new Effects(), () => look);
      for (const futuristicDesign of CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS) {
        look = { ...look, futuristicDesign };
        renderer.render(world, 0.5, 1 / 60);
      }
      for (const modernDesign of MODERN_SHIP_DESIGN_IDS) {
        look = { ...look, modernDesign };
        renderer.render(world, 0.5, 1 / 60);
      }
      renderer.dispose();
      const after = JSON.stringify({ player: world.player, enemies: world.enemies, bosses: world.bosses, rules: world.config.rules });
      expect(after, style).toBe(before);
      vi.restoreAllMocks();
      // Rendering is intentionally style-specific: Retro uses canvas pixel
      // primitives while Modern/Futuristic may draw tinted sprites. Assert
      // that each path actually paints, not that their command counts match.
      expect(rec.calls.filter((c) => !c.startsWith('ResizeObserver')).length, style).toBeGreaterThan(0);
    }
  });

  it('keeps style and art modules away from the simulation', () => {
    const simulation = /from '\.\.\/(simulation|player|enemies|bosses|progression|endless|collectables|powerups)\//u;
    for (const file of ['asset-registry.ts', 'sprite-cache.ts', 'presenter.ts']) {
      expect(readFileSync(join(RENDER, file), 'utf8'), file).not.toMatch(simulation);
    }
    for (const file of readdirSync(RENDER)) {
      expect(readFileSync(join(RENDER, file), 'utf8'), file).not.toMatch(/from '\.\.\/simulation\//u);
    }
  });

  it('takes hitboxes from the data, not from the art', () => {
    const source = readdirSync(RENDER)
      .map((f) => readFileSync(join(RENDER, f), 'utf8'))
      .join('\n');
    expect(source).not.toMatch(/hurtRadius|pickupRadius/u);
  });
});
