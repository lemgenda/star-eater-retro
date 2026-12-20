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
import { AssetRegistry, assetId, assetRegistry } from '../../js/modules/render/asset-registry.ts';
import { Effects } from '../../js/modules/render/effects.ts';
import { Renderer } from '../../js/modules/render/renderer.ts';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { DEFAULT_VISUAL_STYLE, VISUAL_STYLE_IDS } from '../../shared/visual-styles.ts';
import { botInput } from '../helpers/bot.ts';
import { installCanvas, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { newWorld, run } from '../helpers/world.ts';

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
    { retro: { 'styles/retro/ship.png': () => Promise.resolve('retro-ship') } },
  );

  it('names an asset by its file name without the extension', () => {
    expect(assetId('../../assets/images/design/player-avatar.svg')).toBe('player-avatar');
    expect(assetId('styles/retro/ship.png')).toBe('ship');
  });

  it('uses a style own art where it has some and the base art for the rest', async () => {
    const retro = await registry.resolve('retro');
    expect(retro.get('ship')).toBe('retro-ship');
    expect(retro.get('enemy')).toBe('base-enemy');
    expect(registry.ownIds('retro')).toEqual(['ship']);
  });

  it('gives a style without art of its own the base art for every asset', async () => {
    const futuristic = await registry.resolve('futuristic');
    expect([...futuristic]).toEqual([
      ['ship', 'base-ship'],
      ['enemy', 'base-enemy'],
    ]);
    expect(registry.ownIds('futuristic')).toEqual([]);
    expect(registry.ownIds('modern')).toEqual([]);
  });

  it('registers today art as the base, so every style can draw every sprite', async () => {
    const files = readdirSync(join(ROOT, 'assets', 'images', 'design')).filter((f) => f.endsWith('.svg'));
    expect([...assetRegistry.ids()].sort()).toEqual(files.map((f) => assetId(f)).sort());
    const resolved = await Promise.all(VISUAL_STYLE_IDS.map(async (style) => [style, await assetRegistry.resolve(style)] as const));
    for (const [style, urls] of resolved) {
      const expected = [...new Set([...assetRegistry.ids(), ...assetRegistry.ownIds(style)])].sort();
      expect([...urls.keys()].sort(), style).toEqual(expected);
    }
    // Loads every sprite module of every style: 1.2 s alone, up to 6.2 s under coverage on a loaded machine.
  }, 30_000);

  it('keeps Retro generic art complete and treats nested Futuristic art as a separate asset family', () => {
    const base = new Set(assetRegistry.ids());
    const drawn = [...base].filter((id) => !id.startsWith('achievement-'));
    const retro = assetRegistry.ownIds('retro');
    expect(retro.filter((id) => !base.has(id)), 'retro stray ids').toEqual([]);
    expect([...retro].sort()).toEqual(drawn.sort());

    // Nested boss/enemy and collectable WebP files are mapped onto logical
    // gameplay IDs. Other VFX, chassis, background, HUD and extras remain
    // separate from this generic registry.
    const futuristicRoot = join(ROOT, 'assets', 'images', 'styles', 'futuristic');
    const nestedFiles = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? nestedFiles(path) : [path];
    });
    const futuristicFiles = nestedFiles(futuristicRoot);
    expect(futuristicFiles.length).toBeGreaterThan(0);
    expect(futuristicFiles.every((path) => /\.(?:png|jpe?g|webp)$/iu.test(path))).toBe(true);
    const futuristic = assetRegistry.ownIds('futuristic');
    const bossAndEnemyIds = drawn.filter((id) => id.startsWith('boss-') || id.startsWith('enemy-'));
    const collectableIds = futuristicFiles
      .map((path) => path.replaceAll(String.fromCharCode(92), '/'))
      .filter((path) => path.includes('/collectables/') && path.endsWith('.webp'))
      .map((path) => {
        const filename = path.split('/').at(-1) ?? '';
        return `collectable-${filename.replace(/\.webp$/u, '').replaceAll('_', '-')}`;
      });
    expect(collectableIds).toHaveLength(25);
    // The player blaster is a separately mapped Futuristic projectile, not a boss/enemy or collectable sprite.
    const playerProjectileIds = ['projectile-player-blaster'];
    expect([...futuristic].sort()).toEqual([...bossAndEnemyIds, ...collectableIds, ...playerProjectileIds].sort());

    // Standard game rules use 23 collectables. The two additional assets are
    // reserved for the seasonal Santa event and must not enter standard gameplay
    // until the event rules are finalized. Keep both visual styles inventoried.
    const seasonalCollectableNames = ['nick_changer_token', 'present'];
    const modernCollectables = readdirSync(join(ROOT, 'assets', 'images', 'styles', 'modern', 'collectables'));
    for (const name of seasonalCollectableNames) {
      expect(collectableIds).toContain(`collectable-${name.replaceAll('_', '-')}`);
      expect(modernCollectables).toContain(`${name}.svg`);
    }

    const game = JSON.parse(readFileSync(join(ROOT, 'data', 'game.json'), 'utf8')) as {
      collectables: { kinds: Record<string, { sprite: string }> };
    };
    const configuredCollectables = Object.values(game.collectables.kinds).map((kind) => kind.sprite);
    expect(configuredCollectables).toHaveLength(23);
    expect(configuredCollectables.every((id) => futuristic.includes(id)), 'configured collectable sprites').toBe(true);
    expect(configuredCollectables.some((id) => seasonalCollectableNames.some((name) =>
      id === `collectable-${name.replaceAll('_', '-')}`)), 'seasonal Santa assets excluded from standard rules').toBe(false);
  });

  it('keeps Modern free of prepared raster sprites and resolves its objects to vector base art', async () => {
    expect(assetRegistry.ownIds('modern')).toEqual([]);
    const modern = await assetRegistry.resolve('modern');
    expect([...modern.keys()].sort()).toEqual([...assetRegistry.ids()].sort());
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
      { futuristic: { 'boss-biohazard-titan.webp': () => Promise.resolve('futuristic-boss-url') } },
    );
    const sprites = new SpriteCache(registry);
    await sprites.load('futuristic');
    expect(sprites.get('boss-biohazard-titan', '#20b2aa', 32)).not.toBeNull();
    expect(fillRect).not.toHaveBeenCalled();
    expect(context.globalCompositeOperation).toBe('source-over');
  });
});

describe('style independence', () => {
  it('renders the same world with every style and leaves the world as it was', async () => {
    for (const style of VISUAL_STYLE_IDS) {
      const sprites = new SpriteCache(new AssetRegistry({}, {}));
      await sprites.load(style);
      expect(sprites.style).toBe(style);
      const rec = installCanvas();
      const world = newWorld({ startLevel: 30, seed: 7 });
      world.player.lives = 9;
      run(world, 12, botInput);
      const before = JSON.stringify({ player: world.player, enemies: world.enemies, bosses: world.bosses, rules: world.config.rules });
      const renderer = new Renderer(byId('arena', HTMLCanvasElement), sprites, new Effects(), () => ({
        hull: '#daa520',
        decal: '#ffffff',
        futuristicDesign: 'white',
      }));
      for (let i = 0; i < 5; i++) renderer.render(world, 0.5, 1 / 60);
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
