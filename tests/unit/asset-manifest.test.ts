/**
 * The asset manifest (docs/assets/asset-manifest.json) stays the
 * authoritative inventory: it parses, lists every file under assets/
 * exactly once, and lists as active every sprite and sound the data names.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { assetManifestSchema } from '../../tooling/asset-manifest.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const manifest = assetManifestSchema.parse(JSON.parse(readFileSync(join(ROOT, 'docs', 'assets', 'asset-manifest.json'), 'utf8')));
const provenance = JSON.parse(readFileSync(join(ROOT, 'docs', 'assets', 'asset-provenance.json'), 'utf8')) as {
  records: {
    path: string;
    category: string;
    fileType: string;
    fileSize: number;
    sha256: string;
    verificationStatus: string;
    license: string | null;
    requiredAttribution: string | null;
    ownerProvenanceStatement: string | null;
    sourceUrl: string | null;
    svgMetadata?: { xmlWellFormed: boolean; embeddedNotices: string[] };
  }[];
  statusValues: string[];
  statusDefinitions: Record<string, string>;
};
const byPath = new Map(manifest.assets.map((a) => [a.path, a]));
const dataDir = join(ROOT, 'data');
const data = readdirSync(dataDir)
  .filter((name) => name.endsWith('.json'))
  .map((name): unknown => JSON.parse(readFileSync(join(dataDir, name), 'utf8')));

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
  }, 30_000);

  it('keeps the generated asset catalogue and inventory summary in sync with the manifest', () => {
    const catalogue = readFileSync(join(ROOT, 'docs', 'assets', 'asset-catalogue.md'), 'utf8');
    const readme = readFileSync(join(ROOT, 'docs', 'assets', 'README.md'), 'utf8');
    const totalBytes = manifest.assets.reduce((sum, asset) => sum + asset.fileSize, 0);
    const totalKiB = (totalBytes / 1024).toFixed(1);
    const totalMiB = (totalBytes / (1024 * 1024)).toFixed(2);
    expect(catalogue).toContain(`**${manifest.assets.length} files · ${totalKiB} KiB total.**`);
    expect((catalogue.match(/^\| `assets\//gmu) ?? []).length).toBe(manifest.assets.length);
    expect(readme).toContain(`${manifest.assets.length} files, ${totalMiB} MiB`);
  });

  it('lists every sprite the data names as an active SVG of Modern', () => {
    const named = new Set(data.flatMap((d) => [...sprites(d)]));
    expect(named.size).toBeGreaterThan(0);
    const active = new Set(manifest.assets.filter((a) => a.usageStatus === 'active' && a.path.startsWith('assets/images/styles/modern/')).map((a) => a.path.split('/').at(-1)));
    expect([...named].filter((name) => !active.has(`${name}.svg`))).toEqual([]);
  });

  it('holds no recording: the only sound file is the silent one', () => {
    expect(manifest.assets.filter((a) => a.category === 'sound-effects').map((a) => a.path)).toEqual(['assets/audio/silence.mp3']);
  });

  it('gives the Futuristic and Modern game-mode icons the same names', () => {
    const names = (style: string, extension: string): string[] => readdirSync(join(ROOT, 'assets/images/styles', style, 'hud/hud-icons'))
      .filter((file) => file.endsWith(`-hud.${extension}`)).map((file) => file.slice(0, -extension.length - 1)).sort();
    expect(names('futuristic', 'webp')).toHaveLength(7);
    expect(names('futuristic', 'webp')).toEqual(names('modern', 'svg'));
  });

  it('names each reference file that exists', () => {
    for (const a of manifest.assets) for (const ref of a.usageReferences) expect(existsSync(join(ROOT, ref)), `${a.path} -> ${ref}`).toBe(true);
  }, 30_000);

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

  it('records author and licence of the badge icons', () => {
    const badgeIcons = manifest.assets.filter((asset) => asset.path.startsWith('assets/images/badge-icons/'));
    const own = badgeIcons.filter((asset) => asset.source.startsWith('Drawn in this project'));
    expect(own.map((asset) => asset.name)).toEqual(['test flask']);
    expect(badgeIcons).toHaveLength(33);
    for (const asset of badgeIcons.filter((icon) => !own.includes(icon))) {
      expect(asset.license, asset.path).toBe('CC-BY-3.0');
      expect(asset.attribution, asset.path).toMatch(/^Icon [a-z-]+ by Delapouite, game-icons\.net, CC BY 3\.0$/u);
    }
  });

  it('audits all 520 registered assets with matching paths, sizes, hashes, and licence states', () => {
    expect(provenance.records).toHaveLength(520);
    expect(new Set(provenance.records.map((record) => record.path)).size).toBe(520);
    expect(Object.fromEntries(provenance.statusValues.map((status) => [
      status,
      provenance.records.filter((record) => record.verificationStatus === status).length,
    ]))).toEqual({ 'verified': 32, 'owner-confirmed': 340, 'partially-verified': 148, 'unverified': 0, 'requires-replacement': 0 });
    expect(Object.keys(provenance.statusDefinitions).sort()).toEqual([...provenance.statusValues].sort());
    expect(Object.fromEntries(['badges', 'futuristic', 'modern', 'retro', 'video'].map((category) => [
      category,
      provenance.records.filter((record) => record.category === category).length,
    ]))).toEqual({ badges: 33, futuristic: 292, modern: 152, retro: 18, video: 25 });

    for (const record of provenance.records) {
      const path = join(ROOT, record.path);
      const asset = byPath.get(record.path);
      expect(existsSync(path), record.path).toBe(true);
      expect(asset, record.path).toBeDefined();
      expect(statSync(path).size, record.path).toBe(record.fileSize);
      expect(asset?.fileSize, record.path).toBe(record.fileSize);
      expect(createHash('sha256').update(readFileSync(path)).digest('hex'), record.path).toBe(record.sha256);
      expect(asset?.license, record.path).toBe(record.license);
      if (!['verified', 'partially-verified'].includes(record.verificationStatus)) expect(record.license, record.path).toBeNull();
    }
  }, 30_000);

  it('records the licence of exactly the audited SVGs that embed a Font Awesome notice', () => {
    const noticed = provenance.records.filter((record) => record.fileType === 'svg' && readFileSync(join(ROOT, record.path), 'utf8').includes('Font Awesome Free'));
    expect(noticed).toHaveLength(13);
    expect(noticed.map((record) => record.path)).toEqual(provenance.records.filter((record) => record.license !== null && record.license !== 'CC-BY-3.0').map((record) => record.path));
    for (const record of noticed) {
      expect(record.verificationStatus, record.path).toBe('partially-verified');
      expect(record.license, record.path).toBe('CC-BY-4.0');
      expect(record.svgMetadata?.embeddedNotices, record.path).toHaveLength(1);
      expect(record.requiredAttribution, record.path).toContain('Font Awesome Free 7.1.0');
      expect(byPath.get(record.path)?.attribution, record.path).toContain('Font Awesome Free 7.1.0');
    }
  });

  it('records author, source and licence of the mission, game mode and wingman icons of Futuristic and Modern, made from Game Icons', () => {
    const made = provenance.records.filter((record) => record.license === 'CC-BY-3.0' && record.category !== 'badges');
    const files = (extension: string): string[] => ['bosses', 'hunt', 'kill-all', 'survive', 'waves'].map((name) => `mission-${name}.${extension}`);
    const modes = ['campaign', 'survival', 'lemnet', 'lemnet-home-team', 'lemnet-team'];
    const buttons = ['campaign.webp', 'campaign-hover.webp', 'survival.webp', 'survival-hover.webp', 'lemnet.webp', 'lemnet-hover.webp', ...modes.slice(2).map((name) => `${name}-later.webp`)];
    const calls = ['berserker', 'sentinel', 'pirate'].flatMap((role) => [`${role}_support.webp`, `collectable-${role}-support.svg`]);
    expect(made.map((record) => record.path.split('/').at(-1) ?? '').sort()).toEqual(
      [...files('webp'), ...files('svg'), ...buttons, ...calls, ...modes.flatMap((name) => [`${name}.svg`, `${name}-hud.svg`])].sort(),
    );
    for (const record of made) {
      expect(record.verificationStatus, record.path).toBe('partially-verified');
      expect(record.sourceUrl, record.path).toMatch(/^https:\/\/game-icons\.net\/1x1\/(?:lorc|delapouite)\//u);
      expect(record.requiredAttribution, record.path).toMatch(/by (?:Lorc|Delapouite), game-icons\.net, CC BY 3\.0/u);
      expect(byPath.get(record.path)?.attribution, record.path).toBe(record.requiredAttribution);
    }
  });

  it('records the origin of the picture in the opening film as the owner stated it, without a licence', () => {
    const opening = provenance.records.find((record) => record.path === 'assets/video/opening.mp4');
    expect(opening?.verificationStatus).toBe('partially-verified');
    expect(opening?.ownerProvenanceStatement).toContain('Owner statement, 2026-12-27');
    expect(opening?.license).toBeNull();
  });

  it('records the origin of the films and the hangar stills as the owner stated it, without a licence', () => {
    const films = provenance.records.filter((record) => /^assets\/video\/(?:hangar|scenes)\//u.test(record.path) || record.path.includes('/hud/hangar/still-'));
    expect(films).toHaveLength(30);
    for (const record of films) {
      expect(record.verificationStatus, record.path).toBe('owner-confirmed');
      expect(record.ownerProvenanceStatement, record.path).toContain('Owner statement, 2026-12-26');
      expect(record.license, record.path).toBeNull();
    }
  });

  it('records a source icon for all 30 pictures of the game modes', () => {
    const modes = provenance.records.filter((record) => /\/(?:campaign|survival|hotseat-coop|network-coop|lemnet[a-z-]*?)(?:-hud|-hover|-later)?\.(?:svg|webp)$/u.test(record.path));
    expect(modes).toHaveLength(32);
    for (const record of modes) {
      expect(record.verificationStatus, record.path).toBe('partially-verified');
      expect(record.sourceUrl, record.path).toMatch(/^https:\/\/(?:game-icons\.net|github\.com\/Templarian)\//u);
    }
  });

  it('gives all ten ship sheets the same grid of 10 by 6 square cells', () => {
    const sheets = manifest.assets.filter((asset) => asset.path.endsWith('_topdown.webp'));
    expect(sheets).toHaveLength(10);
    for (const sheet of sheets) {
      const dims = sheet.dimensions as { width: number; height: number };
      expect(dims.width / 10, sheet.path).toBe(dims.height / 6);
    }
  });

  it('accounts for every Modern file type and validates all 110 Modern SVGs', () => {
    const modern = provenance.records.filter((record) => record.category === 'modern');
    expect(Object.fromEntries(['svg', 'webp', 'css', 'scss'].map((fileType) => [
      fileType,
      modern.filter((record) => record.fileType === fileType).length,
    ]))).toEqual({ svg: 110, webp: 42, css: 0, scss: 0 });
    expect(modern.filter((record) => record.fileType === 'svg' && record.svgMetadata?.xmlWellFormed)).toHaveLength(110);
  });
});
