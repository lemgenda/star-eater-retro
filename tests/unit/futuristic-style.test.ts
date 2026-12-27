/**
 * Futuristic 3D: the nested asset inventory and active payload are measured
 * against the recorded budget; combat readability and ship mount placement
 * remain regression-tested across the style's rendering paths.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { stylesFor, TIERS } from '../../shared/accounts-contract.ts';
import { CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS } from '../../shared/ship-designs.ts';
import { VISUAL_STYLE_IDS } from '../../shared/visual-styles.ts';
import { PROJECTILE_COLORS } from '../../js/modules/render/enemy-fire-colours.ts';
import { enemySpriteRotation } from '../../js/modules/render/entity-presenter.ts';
import { MOUNT_TABLES } from '../../js/modules/render/ship-mounts.ts';
import { filmName } from '../../js/modules/scenes/film-shelf.ts';
import { SCENE_IDS } from '../../js/modules/scenes/scene-ids.ts';

const ROOT = process.cwd();
const read = (...path: string[]): string => readFileSync(join(ROOT, ...path), 'utf8');

/** Budget for the Futuristic files in use, set by the owner on 2026-12-24 (docs/assets/futuristic-art-direction.md). */
const FUTURISTIC_BUDGET_BYTES = 15 * 1024 * 1024;
/** The six films of the hangar have a budget of their own (owner, 2026-12-25: 5.6 MB). */
const HANGAR_FILMS_BUDGET_BYTES = 5.7 * 1000 * 1000;
/** The 18 films of the cut scenes, fetched one by one when their scene is near. */
const SCENE_FILMS_BUDGET_BYTES = 8.5 * 1000 * 1000;
/** The film before the start screen, which every visitor loads. */
const OPENING_FILM_BUDGET_BYTES = 1.25 * 1000 * 1000;

/** The pictures of the start screen in all styles have a third one (owner, 2026-12-26: 2 MB). */
const COCKPIT_BUDGET_BYTES = 2 * 1000 * 1000;
/** The popup frame is used by the start screen alone. */
const ofCockpit = (asset: { readonly path: string }): boolean => asset.path.includes('/cockpit/') || asset.path.endsWith('/info-confirmation-popup.webp');

const manifest = JSON.parse(read('docs', 'assets', 'asset-manifest.json')) as {
  assets: { path: string; fileSize: number; usageStatus: string }[];
};

describe('the Futuristic style pack', () => {
  it('inventories every nested Futuristic file and keeps the files in use within the 15 MiB budget', () => {
    const dir = join(ROOT, 'assets', 'images', 'styles', 'futuristic');
    const walk = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
      const path = join(folder, entry.name);
      return entry.isDirectory() ? walk(path) : [path];
    });
    const files = walk(dir);
    const entries = manifest.assets.filter((asset) => asset.path.startsWith('assets/images/styles/futuristic/'));
    const relativePaths = files.map((file) => file.slice(ROOT.length + 1).replaceAll('\\', '/')).sort();
    expect(entries).toHaveLength(269);
    expect(relativePaths).toEqual(entries.map((asset) => asset.path).sort());
    const totalBytes = files.reduce((sum, file) => sum + statSync(file).size, 0);
    expect(totalBytes).toBe(entries.reduce((sum, asset) => sum + asset.fileSize, 0));
    const active = entries.filter((asset) => asset.usageStatus === 'active');
    expect(active).toHaveLength(264);
    const activeBytes = active.filter((asset) => !ofCockpit(asset)).reduce((sum, asset) => sum + asset.fileSize, 0);
    expect(activeBytes).toBeLessThanOrEqual(FUTURISTIC_BUDGET_BYTES);
  });

  it('keeps the pictures of the start screen within their own budget', () => {
    const pictures = manifest.assets.filter(ofCockpit);
    expect(pictures.length).toBeGreaterThan(40);
    expect(pictures.reduce((sum, asset) => sum + asset.fileSize, 0)).toBeLessThanOrEqual(COCKPIT_BUDGET_BYTES);
  });

  it('keeps the six films of the hangar within their own budget, one per ship', () => {
    const films = manifest.assets.filter((asset) => asset.path.startsWith('assets/video/hangar/'));
    expect(films.map((asset) => asset.path)).toEqual([...CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS].sort().map((id) => `assets/video/hangar/${id}.mp4`));
    expect(films.reduce((sum, asset) => sum + asset.fileSize, 0)).toBeLessThanOrEqual(HANGAR_FILMS_BUDGET_BYTES);
  });

  it('keeps the films of the cut scenes within their own budget, one per scene', () => {
    const films = manifest.assets.filter((asset) => asset.path.startsWith('assets/video/scenes/'));
    expect(films.map((asset) => asset.path).sort()).toEqual(SCENE_IDS.map((id) => `assets/video/scenes/${filmName(id)}.mp4`).sort());
    expect(films.reduce((sum, asset) => sum + asset.fileSize, 0)).toBeLessThanOrEqual(SCENE_FILMS_BUDGET_BYTES);
  });

  it('keeps the film before the start screen within its own budget', () => {
    const film = manifest.assets.find((asset) => asset.path === 'assets/video/opening.mp4');
    expect(film?.fileSize).toBeLessThanOrEqual(OPENING_FILM_BUDGET_BYTES);
  });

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
  const light = (part: string): number => {
    // A layer can have a rule of its own and share one with others.
    const rule = [...starfield.matchAll(new RegExp(`\\n\\.futuristic-layer-${part} \\{([^}]*)\\}`, 'gu'))].map((match) => match[1] ?? '').join('');
    return Number(/brightness\(([\d.]+)\)/u.exec(rule)?.[1] ?? 1) * Number(/opacity: ([\d.]+)/u.exec(rule)?.[1] ?? 1);
  };
  const lights = ['base', 'stars', 'gas', 'galaxy', 'object'].map(light);

  it('dims every background picture so its whitest pixel stays below every projectile', () => {
    // One dimming only: a second one over the whole starfield made the pictures nearly black.
    expect(read('css', 'components', 'style-futuristic.css')).not.toContain('brightness(');
    for (const cap of lights) {
      expect(cap).toBeGreaterThan(0);
      for (const [kind, colour] of Object.entries(PROJECTILE_COLORS)) {
        const picture = luminance(grey(cap));
        expect(luminance(colour), kind).toBeGreaterThan(picture);
        expect(contrast(luminance(colour), picture), kind).toBeGreaterThanOrEqual(1.5);
      }
    }
  });

  it('keeps the still background pictures bright enough to be seen on a phone', () => {
    expect(light('base')).toBeGreaterThanOrEqual(0.4);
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

  it('gives the popup of the start screen a height of its own, which Safari needs', () => {
    const popup = readFileSync(join(ROOT, 'css/components/choice-popup.css'), 'utf8');
    expect(popup).toContain('height: calc(var(--frame) * 276 / 448);');
    expect(popup).not.toContain('aspect-ratio');
  });
});
