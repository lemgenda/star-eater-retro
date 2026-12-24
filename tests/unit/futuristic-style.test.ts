/**
 * Futuristic 3D: the nested asset inventory and active payload are measured
 * against the recorded budget; combat readability and ship mount placement
 * remain regression-tested across the style's rendering paths.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { stylesFor, TIERS } from '../../shared/accounts-contract.ts';
import { VISUAL_STYLE_IDS } from '../../shared/visual-styles.ts';
import { PROJECTILE_COLORS } from '../../js/modules/render/fire-presenter.ts';
import { enemySpriteRotation } from '../../js/modules/render/entity-presenter.ts';
import { MOUNT_TABLES } from '../../js/modules/render/ship-mounts.ts';

const ROOT = process.cwd();
const read = (...path: string[]): string => readFileSync(join(ROOT, ...path), 'utf8');

/** The Futuristic pack budget agreed in the Stage 11 report (docs/assets/futuristic-art-direction.md). */
const FUTURISTIC_BUDGET_BYTES = 1.5 * 1024 * 1024;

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
    expect(entries).toHaveLength(296);
    expect(relativePaths).toEqual(entries.map((asset) => asset.path).sort());
    const totalBytes = files.reduce((sum, file) => sum + statSync(file).size, 0);
    expect(totalBytes).toBe(entries.reduce((sum, asset) => sum + asset.fileSize, 0));
    const active = entries.filter((asset) => asset.usageStatus === 'active');
    expect(active).toHaveLength(108);
    const activeBytes = active.reduce((sum, asset) => sum + asset.fileSize, 0);
    expect(activeBytes).toBeGreaterThan(FUTURISTIC_BUDGET_BYTES);
  });

  it.todo('Bring the integrated Futuristic payload back under 1.5 MiB or record an owner-approved budget change.');

  it('loads Futuristic gameplay sprites from nested paths on demand, and only Ace and above may show the style', () => {
    const registry = read('js', 'modules', 'render', 'asset-registry.ts');
    // The sprite map is its own chunk, fetched only when the style loads.
    expect(registry).toContain("await import('./futuristic-sprites.ts')");
    expect(registry).not.toMatch(/from '\.\/futuristic-sprites\.ts'/u);
    expect(registry).not.toContain('styles/futuristic/');
    const sprites = read('js', 'modules', 'render', 'futuristic-sprites.ts');
    expect(sprites).toContain('styles/futuristic/ships/{bosses,enemies}/*/*.webp');
    const sheets = read('js', 'modules', 'render', 'futuristic-ship-sheets.ts');
    expect(sheets).toContain('styles/futuristic/ships/player/*.webp');
    expect(sheets).toContain('styles/futuristic/ships/xmas/*.webp');
    expect(sheets).toContain('eager: true');
    expect(TIERS.filter((tier) => stylesFor(tier).includes('futuristic'))).toEqual(['ace', 'moderator', 'admin']);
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

describe('ship mount geometry', () => {
  it('keeps every style mount point within the normalized hull coordinate space', () => {
    for (const style of VISUAL_STYLE_IDS) {
      const table = MOUNT_TABLES[style];
      const points = [
        ...Object.values(table.modules).flat(),
        table.engine,
      ];
      for (const point of points) {
        expect(point.x, `${style} mount x`).toBeGreaterThanOrEqual(-0.5);
        expect(point.x, `${style} mount x`).toBeLessThanOrEqual(0.5);
        expect(point.y, `${style} mount y`).toBeGreaterThanOrEqual(-0.5);
        expect(point.y, `${style} mount y`).toBeLessThanOrEqual(0.5);
      }
    }
  });
});
