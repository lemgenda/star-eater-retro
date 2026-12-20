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
    for (const [style, urls] of resolved) expect([...urls.keys()].sort(), style).toEqual([...assetRegistry.ids()].sort());
    // Loads every sprite module of every style: 1.2 s alone, up to 6.2 s under coverage on a loaded machine.
  }, 30_000);

  it('maps Futuristic boss, enemy and collectable art onto gameplay sprite IDs', () => {
    const base = new Set(assetRegistry.ids());
    const drawn = [...base].filter((id) => !id.startsWith('achievement-'));
    const expected = drawn.filter((id) =>
      id.startsWith('boss-') || id.startsWith('enemy-') || id.startsWith('collectable-'),
    );
    const own = assetRegistry.ownIds('futuristic');
    expect(own.filter((id) => !base.has(id)), 'futuristic stray ids').toEqual([]);
    expect([...own].sort()).toEqual(expected.sort());
  });

  it('keeps Modern art in its style-local SVG/CSS folders', () => {
    const modern = join(ROOT, 'assets', 'images', 'styles', 'modern');
    const svgFiles = (folder: string): string[] =>
      readdirSync(join(modern, folder)).filter((file) => file.endsWith('.svg'));
    expect(svgFiles('collectables')).toHaveLength(25);
    expect(svgFiles('hud')).toHaveLength(16);
    expect(svgFiles('player-enemies')).toHaveLength(11);

    const modernCss = readFileSync(join(ROOT, 'css', 'components', 'style-modern.css'), 'utf8');
    expect(modernCss).toContain('assets/images/styles/modern/collectables/collectables-icons.css');
    expect(modernCss).toContain('assets/images/styles/modern/hud/hud.css');
    expect(modernCss).toContain('assets/images/styles/modern/player-enemies/player-enemies.css');
    const collectableCss = readFileSync(join(modern, 'collectables', 'collectables-icons.css'), 'utf8');
    const collectableUrls = [...collectableCss.matchAll(/url\(["']?\.\/([^"')]+)["']?\)/gu)].map((match) => match[1]);
    expect(new Set(collectableUrls)).toHaveLength(25);
    const presenter = readFileSync(join(ROOT, 'js', 'modules', 'app', 'style-presenter.ts'), 'utf8');
    expect(presenter).toContain('assets/images/styles/modern/hud/${icon}.svg');
    const iconMap = /const HUD_ICON_FILES[^=]*=\s*\{([\s\S]*?)\};/u.exec(presenter)?.[1] ?? '';
    const iconMappings = [...iconMap.matchAll(/['"]?([a-z-]+)['"]?\s*:\s*'([^']+\.svg)'/gu)];
    expect(iconMappings).toHaveLength(16);
    const iconKeys = new Set(iconMappings.map((match) => match[1]));
    const modernHudKeys = new Set(svgFiles('hud').map((file) => file.replace(/\.svg$/u, '')));
    expect(iconKeys).toEqual(modernHudKeys);
    const hudCss = readFileSync(join(modern, 'hud', 'hud.css'), 'utf8');
    const hudCssFiles = new Set([...hudCss.matchAll(/url\("\.\/([a-z-]+\.svg)"\)/gu)].map((match) => match[1]));
    expect(hudCssFiles).toEqual(new Set(svgFiles('hud')));
    const hudScss = readFileSync(join(modern, 'hud', '_hud.scss'), 'utf8');
    expect([...hudScss.matchAll(/^\s*[a-z-]+:\s*"[^"]+\.svg"/gmu)]).toHaveLength(16);
    const index = readFileSync(join(ROOT, 'index.html'), 'utf8');
    const dataStyleIcons = [...index.matchAll(/data-style-icon="([^"]+)"/gu)].map((match) => match[1]);
    expect(dataStyleIcons).toHaveLength(21);
    expect(dataStyleIcons.every((icon) => iconKeys.has(icon))).toBe(true);
    expect(iconKeys.has('sound-off')).toBe(true);
    const settings = readFileSync(join(ROOT, 'js', 'modules', 'app', 'settings-presenter.ts'), 'utf8');
    expect(settings).toContain('styles/modern/hud/sound-on.svg');
    expect(settings).toContain('styles/modern/hud/sound-off.svg');
    const playerPainter = readFileSync(join(ROOT, 'js', 'modules', 'render', 'player-painter.ts'), 'utf8');
    expect(playerPainter).toContain('assets/images/styles/modern/player-enemies/santa.svg');
    const entityDirectory = join(modern, 'player-enemies');
    const entityCssFiles = readdirSync(entityDirectory).filter((file) => file.endsWith('.css') && file !== 'player-enemies.css');
    expect(entityCssFiles).toHaveLength(9);
    for (const file of entityCssFiles) {
      const css = readFileSync(join(entityDirectory, file), 'utf8');
      expect(css).not.toMatch(/\\bd:\\s*path\\(/u);
    }
    for (const file of svgFiles('player-enemies')) {
      const svg = readFileSync(join(entityDirectory, file), 'utf8');
      expect(svg).toMatch(/<path\\b[^>]*\\bd="/u);
    }
  });

  it('starts on the default style', () => {
    expect(DEFAULT_VISUAL_STYLE).toBe('retro');
    expect(new SpriteCache().style).toBe(DEFAULT_VISUAL_STYLE);
  });
});

describe('Futuristic sprite colour handling', () => {
  it('preserves prepared boss, enemy and collectable palettes instead of applying a second gameplay tint', async () => {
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
      {
        futuristic: {
          'boss-biohazard-titan.webp': () => Promise.resolve('futuristic-boss-url'),
          'collectable-gold-star.webp': () => Promise.resolve('futuristic-collectable-url'),
        },
      },
    );
    const sprites = new SpriteCache(registry);
    await sprites.load('futuristic');
    expect(sprites.get('boss-biohazard-titan', '#20b2aa', 32)).not.toBeNull();
    expect(sprites.get('collectable-gold-star', '#ffd700', 32)).not.toBeNull();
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
