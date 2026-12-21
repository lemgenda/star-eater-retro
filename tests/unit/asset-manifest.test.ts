/**
 * The asset manifest (docs/assets/asset-manifest.json) stays the
 * authoritative inventory: it parses, lists every file under assets/
 * exactly once, and lists as active every sprite and sound the data names.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { assetManifestSchema } from '../../tooling/asset-manifest.ts';
import { soundsFileSchema } from '../../js/modules/config/schemas.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const manifest = assetManifestSchema.parse(JSON.parse(readFileSync(join(ROOT, 'docs', 'assets', 'asset-manifest.json'), 'utf8')));
const byPath = new Map(manifest.assets.map((a) => [a.path, a]));
const dataDir = join(ROOT, 'data');
const data = readdirSync(dataDir)
  .filter((name) => name.endsWith('.json'))
  .map((name): unknown => JSON.parse(readFileSync(join(dataDir, name), 'utf8')));
const sounds = soundsFileSchema.parse(JSON.parse(readFileSync(join(dataDir, 'sounds.json'), 'utf8')));

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? filesUnder(full) : [relative(ROOT, full).split('\\').join('/')];
  });
}

/** Every `sprite` value anywhere in a data tree. */
function sprites(node: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(node)) for (const v of node) sprites(v, found);
  else if (node !== null && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key === 'sprite' && typeof value === 'string') found.add(value);
      else sprites(value, found);
    }
  }
  return found;
}

describe('asset manifest', () => {
  it('lists every file under assets/ exactly once, with its real size', () => {
    const files = filesUnder(join(ROOT, 'assets')).sort();
    expect(manifest.assets.map((a) => a.path).sort()).toEqual(files);
    expect(new Set(manifest.assets.map((a) => a.id)).size).toBe(manifest.assets.length);
    for (const a of manifest.assets) {
      expect(existsSync(join(ROOT, a.path)), a.path).toBe(true);
      expect(statSync(join(ROOT, a.path)).size, a.path).toBe(a.fileSize);
      expect(a.path.endsWith(`.${a.fileType}`), a.path).toBe(true);
    }
  });

  it('marks the dedicated Modern HUD SVGs active with their real runtime consumers', () => {
    const icons = manifest.assets.filter((asset) =>
      asset.path.startsWith('assets/images/styles/modern/hud/') && asset.fileType === 'svg',
    );
    expect(icons).toHaveLength(16);
    for (const asset of icons) {
      expect(asset.usageStatus, asset.path).toBe('active');
      expect(asset.usageReferences, asset.path).toContain('js/modules/ui/modern-hud-icons.ts');
      expect(asset.usageReferences, asset.path).toContain('js/modules/app/style-presenter.ts');
      expect(asset.usageReferences, asset.path).toContain('index.html');
    }
  });

  it('records the canonical dimensions and exact byte sizes of the six production ship sheets', () => {
    const sheets = manifest.assets.filter((asset) =>
      (asset.path.startsWith('assets/images/styles/futuristic/ships/player/') &&
        asset.path.endsWith('_topdown.webp')) ||
      asset.path === 'assets/images/styles/futuristic/ships/xmas/santa_topdown.webp',
    );
    expect(sheets).toHaveLength(6);
    for (const asset of sheets) {
      expect(asset.dimensions, asset.path).toEqual({ width: 2560, height: 1536, unit: 'px' });
      expect(asset.fileSize, asset.path).toBe(statSync(join(ROOT, asset.path)).size);
      expect(asset.usageStatus, asset.path).toBe('active');
      expect(asset.usageReferences, asset.path).toContain('js/modules/render/futuristic-ship-sheets.ts');
    }
  });

  it('records the actual PNG dimensions for every Futuristic HUD atlas', () => {
    const atlases = manifest.assets.filter((asset) =>
      asset.path.startsWith('assets/images/styles/futuristic/hud/') && asset.fileType === 'png',
    );
    expect(atlases.length).toBeGreaterThan(0);
    for (const asset of atlases) {
      const png = readFileSync(join(ROOT, asset.path));
      expect(png.subarray(0, 8), asset.path).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      expect(asset.dimensions, asset.path).not.toBeNull();
      expect(asset.dimensions?.width, asset.path).toBe(png.readUInt32BE(16));
      expect(asset.dimensions?.height, asset.path).toBe(png.readUInt32BE(20));
    }
  });

  it('records native dimensions and alpha metadata for Futuristic review WebP assets', () => {
    const images = manifest.assets.filter((asset) =>
      asset.path.startsWith('assets/images/styles/futuristic/') &&
      asset.fileType === 'webp' &&
      asset.usageStatus === 'needs_review',
    );
    expect(images).toHaveLength(75);
    for (const asset of images) {
      expect(asset.dimensions, asset.path).not.toBeNull();
      expect(asset.dimensions?.unit, asset.path).toBe('px');
      expect(asset.transparency, asset.path).toBe(true);
      if (
        (asset.dimensions?.width === 3072 && asset.dimensions.height === 512) ||
        (asset.dimensions?.width === 1536 && asset.dimensions.height === 256)
      ) {
        expect(asset.frameCount, asset.path).toBe(6);
      } else if (asset.dimensions?.width === 256 && asset.dimensions.height === 1280) {
        expect(asset.frameCount, asset.path).toBe(10);
      } else {
        expect(asset.frameCount, asset.path).toBeNull();
      }
    }
    expect(images.filter((asset) => asset.frameCount === 6)).toHaveLength(38);
    expect(images.filter((asset) => asset.frameCount === 10)).toHaveLength(9);
  });

  it('includes every nested Futuristic style asset in the authoritative inventory', () => {
    const futuristicRoot = join(ROOT, 'assets', 'images', 'styles', 'futuristic');
    const nestedFiles = filesUnder(futuristicRoot).sort();
    const inventoried = manifest.assets
      .filter((asset) => asset.path.startsWith('assets/images/styles/futuristic/'))
      .map((asset) => asset.path)
      .sort();
    expect(inventoried).toEqual(nestedFiles);
    expect(nestedFiles.length).toBeGreaterThan(0);
  });

  it('lists every sprite the data names as an active design SVG', () => {
    const named = new Set(data.flatMap((d) => [...sprites(d)]));
    expect(named.size).toBeGreaterThan(0);
    for (const name of named) expect(byPath.get(`assets/images/design/${name}.svg`)?.usageStatus, name).toBe('active');
  });

  it('lists every recorded sound in each format of the audio ladder as active', () => {
    for (const sample of Object.values(sounds.samples)) {
      for (const rung of sounds.ladder) {
        expect(byPath.get(`assets/audio/design/${sample.file}.${rung.ext}`)?.usageStatus, sample.file).toBe('active');
      }
    }
  });

  it('names each reference file that exists', () => {
    for (const a of manifest.assets) for (const ref of a.usageReferences) expect(existsSync(join(ROOT, ref)), `${a.path} -> ${ref}`).toBe(true);
  });

  it('flags every asset with an unrecorded licence for owner review', () => {
    for (const asset of manifest.assets) {
      if (asset.license === null) {
        expect(asset.replacementStatus, asset.path).toBe('needs-licence');
      }
      if (asset.replacementStatus === 'needs-licence') {
        expect(asset.license, asset.path).toBeNull();
      }
    }
  });

  it('keeps badge icons with unknown provenance flagged for licence review', () => {
    const badgeIcons = manifest.assets.filter((asset) => asset.path.startsWith('assets/images/badge-icons/'));
    expect(badgeIcons).toHaveLength(32);
    for (const asset of badgeIcons) {
      expect(asset.license, asset.path).toBeNull();
      expect(asset.replacementStatus, asset.path).toBe('needs-licence');
    }
  });
});
