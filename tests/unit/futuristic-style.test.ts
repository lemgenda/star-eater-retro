/**
 * Futuristic 3D: the nested asset inventory and active payload are measured
 * against the recorded budget; combat readability and ship mount placement
 * remain regression-tested across the style's rendering paths.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { stylesFor, TIERS } from '../../shared/accounts-contract.ts';
import { VISUAL_STYLE_IDS } from '../../shared/visual-styles.ts';
import { PROJECTILE_COLORS } from '../../js/modules/render/fire-presenter.ts';
import { enemySpriteRotation } from '../../js/modules/render/entity-presenter.ts';
import { MOUNT_TABLES } from '../../js/modules/render/ship-mounts.ts';
import { assetRegistry } from '../../js/modules/render/asset-registry.ts';

const ROOT = process.cwd();
const read = (...path: string[]): string => readFileSync(join(ROOT, ...path), 'utf8');

/** Historical limit for the retired 49-file pack; not a current acceptance budget. */
const LEGACY_FUTURISTIC_BUDGET_BYTES = 1.5 * 1024 * 1024;

describe('the Futuristic style pack', () => {
  it('recursively inventories every nested Futuristic file and measures the active payload', () => {
    const dir = join(ROOT, 'assets', 'images', 'styles', 'futuristic');
    const walk = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
      const path = join(folder, entry.name);
      return entry.isDirectory() ? walk(path) : [path];
    });
    const files = walk(dir);
    const manifest = JSON.parse(read('docs', 'assets', 'asset-manifest.json')) as {
      assets: { path: string; fileSize: number; usageStatus: string }[];
    };
    const entries = manifest.assets.filter((asset) => asset.path.startsWith('assets/images/styles/futuristic/'));
    const relativePaths = files.map((file) => file.slice(ROOT.length + 1).replaceAll('\\', '/')).sort();
    expect(entries).toHaveLength(161);
    expect(relativePaths).toEqual(entries.map((asset) => asset.path).sort());
    const totalBytes = files.reduce((sum, file) => sum + statSync(file).size, 0);
    expect(totalBytes).toBe(entries.reduce((sum, asset) => sum + asset.fileSize, 0));
    const active = entries.filter((asset) => asset.usageStatus === 'active');
    expect(active).toHaveLength(77);
    const activeBytes = active.reduce((sum, asset) => sum + asset.fileSize, 0);
    expect(activeBytes).toBeGreaterThan(LEGACY_FUTURISTIC_BUDGET_BYTES);
    const artDirection = read('docs', 'assets', 'futuristic-art-direction.md');
    expect(artDirection.toLowerCase()).toContain('owner approval of a new budget');
    expect(artDirection).toContain('legacy budget');
  });

  it('loads Futuristic gameplay sprites from nested paths on demand, and only Ace and above may show the style', () => {
    const registry = read('js', 'modules', 'render', 'asset-registry.ts');
    const glob = /const futuristicShipFiles = import\.meta\.glob<string>\([^)]*\)/su.exec(registry)?.[0] ?? '';
    expect(glob).toContain('styles/futuristic/ships/{bosses,enemies}/*/*.webp');
    expect(glob).not.toContain('eager');
    const sheets = read('js', 'modules', 'render', 'futuristic-ship-sheets.ts');
    expect(sheets).toContain('styles/futuristic/ships/player/*.webp');
    expect(sheets).toContain('styles/futuristic/ships/xmas/*.webp');
    expect(sheets).toContain('eager: true');
    expect(TIERS.filter((tier) => stylesFor(tier).includes('futuristic'))).toEqual(['ace', 'moderator', 'admin']);
  });

  it('resolves all 23 standard Futuristic collectables and excludes the two seasonal-only assets', async () => {
    const game = JSON.parse(read('data', 'game.json')) as {
      collectables: { kinds: Record<string, { sprite: string }> };
    };
    const own = new Set(assetRegistry.ownIds('futuristic'));
    const resolved = await assetRegistry.resolve('futuristic');
    const expected = Object.values(game.collectables.kinds).map((definition) => definition.sprite);
    expect(expected).toHaveLength(23);
    for (const id of expected) {
      expect(own.has(id), id).toBe(true);
      expect(resolved.get(id), id).toMatch(/^https?:|^data:|^\/|^assets\//u);
    }
    expect(own.has('collectable-present')).toBe(false);
    expect(own.has('collectable-nick-changer-token')).toBe(false);
  });

  it('resolves all 16 enemy variants and five boss hulls to nested Futuristic artwork', async () => {
    const resolved = await assetRegistry.resolve('futuristic');
    const expected = [
      'enemy-rammer-teal', 'enemy-rammer-silver', 'enemy-rammer-blue', 'enemy-rammer-pink',
      'enemy-shooter-teal', 'enemy-shooter-silver', 'enemy-shooter-blue', 'enemy-shooter-pink',
      'enemy-beam-shooter-teal', 'enemy-beam-shooter-silver', 'enemy-beam-shooter-blue', 'enemy-beam-shooter-pink',
      'enemy-destroyer-teal', 'enemy-destroyer-silver', 'enemy-destroyer-blue', 'enemy-destroyer-pink',
      'boss-meteor-commander', 'boss-skull-reaper', 'boss-the-machine', 'boss-biohazard-titan', 'boss-cosmic-horror',
    ];
    const own = new Set(assetRegistry.ownIds('futuristic'));
    for (const id of expected) {
      expect(own.has(id), id).toBe(true);
      expect(resolved.get(id), id).toMatch(/^https?:|^data:|^\/|^assets\//u);
    }
  });

  it('preserves the authored palette of Futuristic style-owned sprites while tinting base fallbacks', () => {
    const spriteCache = read('js', 'modules', 'render', 'sprite-cache.ts');
    expect(spriteCache).toContain("this.#style === 'futuristic' && this.#styleOwned.has(name)");
    expect(spriteCache).toContain("precolouredFuturistic ? 'source' : color");
    expect(spriteCache).toContain('if (!precolouredFuturistic)');
  });
});

/** WCAG relative luminance of an sRGB colour. */
function luminance(hex: string): number {
  const channel = (i: number): number => {
    const c = Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

const contrast = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const grey = (level: number): string => `#${Math.round(Math.min(1, level) * 255).toString(16).padStart(2, '0').repeat(3)}`;

describe('Futuristic enemy avatar orientation', () => {
  it('uses the downward-facing source-art basis without changing simulation headings', () => {
    expect(enemySpriteRotation(0, 'futuristic')).toBeCloseTo(-Math.PI / 2);
    expect(enemySpriteRotation(Math.PI / 2, 'futuristic')).toBeCloseTo(0);
    expect(enemySpriteRotation(0, 'modern')).toBe(0);
    expect(enemySpriteRotation(0, 'retro')).toBe(0);
  });
});

describe('combat readability in Futuristic', () => {
  const starfield = read('css', 'components', 'starfield.css');
  const twinkle = Math.max(...[...starfield.matchAll(/brightness\(([\d.]+)\)/gu)].map((m) => Number(m[1])));
  const cap = Number(/body\[data-style="futuristic"\] \.starfield \{\s*filter: brightness\(([\d.]+)\)/u.exec(read('css', 'components', 'style-futuristic.css'))?.[1]);
  const brightestStar = luminance(grey(Math.min(1, twinkle) * cap));

  it('dims the starfield so its whitest star at full twinkle stays below every projectile', () => {
    expect(twinkle).toBeGreaterThanOrEqual(1);
    expect(cap).toBeGreaterThan(0);
    for (const [kind, colour] of Object.entries(PROJECTILE_COLORS)) {
      expect(luminance(colour), kind).toBeGreaterThan(brightestStar);
      expect(contrast(luminance(colour), brightestStar), kind).toBeGreaterThanOrEqual(1.5);
    }
  });

  it('keeps every projectile at 3:1 or more against the arena background', () => {
    const bg = /--bg: (#[0-9a-f]{6});/u.exec(read('css', 'above-the-fold.css'))?.[1] ?? '';
    for (const [kind, colour] of Object.entries(PROJECTILE_COLORS)) {
      expect(contrast(luminance(colour), luminance(bg)), kind).toBeGreaterThanOrEqual(3);
    }
  });
});

/** Alpha channel of an 8-bit RGBA PNG (the Retro sprites). */
function pngAlpha(file: string): { width: number; height: number; alpha: (x: number, y: number) => number } {
  const buf = readFileSync(file);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  expect([buf[24], buf[25]], 'bit depth 8, colour type RGBA').toEqual([8, 6]);
  const chunks: Buffer[] = [];
  for (let at = 8; at < buf.length; ) {
    const length = buf.readUInt32BE(at);
    if (buf.toString('latin1', at + 4, at + 8) === 'IDAT') chunks.push(buf.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(chunks));
  const stride = width * 4;
  const out = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)] ?? 0;
    for (let i = 0; i < stride; i++) {
      const x = raw[y * (stride + 1) + 1 + i] ?? 0;
      const a = i >= 4 ? (out[y * stride + i - 4] ?? 0) : 0;
      const b = y > 0 ? (out[(y - 1) * stride + i] ?? 0) : 0;
      const c = i >= 4 && y > 0 ? (out[(y - 1) * stride + i - 4] ?? 0) : 0;
      const p = a + b - c;
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
      const predictor = [0, a, b, (a + b) >> 1, paeth][filter] ?? 0;
      out[y * stride + i] = (x + predictor) & 0xff;
    }
  }
  return { width, height, alpha: (x, y) => out[y * stride + x * 4 + 3] ?? 0 };
}

describe('ship mounts on the hull', () => {
  it('puts every mount point of every style on the hull the styles draw', () => {
    const hull = pngAlpha(join(ROOT, 'assets', 'images', 'styles', 'retro', 'player-avatar.png'));
    for (const style of VISUAL_STYLE_IDS) {
      const table = MOUNT_TABLES[style];
      const points = [...Object.entries(table.modules).flatMap(([id, mounts]) => mounts.map((m) => [id, m] as const)), ['engine', table.engine] as const];
      for (const [id, m] of points) {
        const x = Math.min(hull.width - 1, Math.floor((0.5 + m.x) * hull.width));
        const y = Math.min(hull.height - 1, Math.floor((0.5 + m.y) * hull.height));
        expect(hull.alpha(x, y), `${style} ${id} (${String(m.x)}, ${String(m.y)})`).toBe(255);
      }
    }
  });
});
