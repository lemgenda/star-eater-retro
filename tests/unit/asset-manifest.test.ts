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

  it('records pixel-verified Futuristic VFX dimensions and alpha channels', () => {
    const verified = [
      ['assets/images/styles/futuristic/ships/vfx/beams/vfx_beam_alien.webp', 256, 1280],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_proj_blue.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/ion-burst/vfx_burst_ion.webp', 1076, 190],
      ['assets/images/styles/futuristic/ships/bosses/meteor-commander/vfx/vfx_meteor_spread.webp', 256, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_proj_bullet.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_proj_flaming.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/beams/vfx_beam_ice.webp', 256, 1280],
      ['assets/images/styles/futuristic/ships/vfx/explosions/vfx_explosion_ice.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_big_meteor_split.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_machine_missile_barrage.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_meteor_spread.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_proj_alien.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_proj_blue.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_proj_bullet.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_proj_electric.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_proj_flaming.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_proj_ice.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_proj_photonic.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_proj_pink.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_proj_plasma.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_proj_silver.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_proj_teal.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_skull_barrage.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/projectiles/vfx_xmas_present_projectile.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/explosions/vfx_explosion_electric.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/explosions/vfx_explosion_fire.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/explosions/vfx_explosion_gas.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/explosions/vfx_explosion_ice.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/explosions/vfx_explosion_organic.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/explosions/vfx_explosion_plasma.webp', 1536, 256],
      ['assets/images/styles/futuristic/ships/vfx/ion-burst/vfx_burst_electric.webp', 1089, 194],
      ['assets/images/styles/futuristic/ships/vfx/ion-burst/vfx_burst_fire.webp', 1089, 202],
      ['assets/images/styles/futuristic/ships/vfx/ion-burst/vfx_burst_ice.webp', 1089, 201],
      ['assets/images/styles/futuristic/ships/vfx/ion-burst/vfx_burst_void.webp', 1089, 196],
      ['assets/images/styles/futuristic/ships/bosses/biohazard-titan/vfx/vfx_biohazard_acid_puddle.webp', 3072, 512],
      ['assets/images/styles/futuristic/ships/bosses/biohazard-titan/vfx/vfx_biohazard_summon_pod.webp', 3072, 512],
      ['assets/images/styles/futuristic/ships/bosses/biohazard-titan/vfx/vfx_biohazard_toxic_cloud.webp', 3072, 512],
      ['assets/images/styles/futuristic/ships/bosses/cosmic-horror/vfx/vfx_cosmic_black_hole.webp', 3072, 512],
      ['assets/images/styles/futuristic/ships/bosses/cosmic-horror/vfx/vfx_cosmic_eye.webp', 256, 256],
      ['assets/images/styles/futuristic/ships/bosses/cosmic-horror/vfx/vfx_cosmic_ray.webp', 256, 128],
      ['assets/images/styles/futuristic/ships/bosses/cosmic-horror/vfx/vfx_cosmic_reality_warp.webp', 3072, 512],
      ['assets/images/styles/futuristic/ships/bosses/cosmic-horror/vfx/vfx_cosmic_void_blast.webp', 3072, 512],
      ['assets/images/styles/futuristic/ships/bosses/meteor-commander/vfx/vfx_big_meteor_split.webp', 256, 256],
      ['assets/images/styles/futuristic/ships/bosses/meteor-commander/vfx/vfx_meteor_spread.webp', 256, 256],
      ['assets/images/styles/futuristic/ships/bosses/meteor-commander/vfx/vfx_orbital_strike.webp', 3072, 512],
      ['assets/images/styles/futuristic/ships/bosses/skull-reaper/vfx/vfx_death_spiral.webp', 3072, 512],
      ['assets/images/styles/futuristic/ships/bosses/skull-reaper/vfx/vfx_reaper_sweep_beam.webp', 256, 128],
      ['assets/images/styles/futuristic/ships/bosses/skull-reaper/vfx/vfx_skull_barrage.webp', 256, 256],
      ['assets/images/styles/futuristic/ships/bosses/the-machine/vfx/vfx_machine_laser_grid.webp', 3072, 512],
      ['assets/images/styles/futuristic/ships/bosses/the-machine/vfx/vfx_machine_missile_barrage.webp', 256, 256],
      ['assets/images/styles/futuristic/ships/bosses/the-machine/vfx/vfx_machine_rotating_lasers.webp', 3072, 512],
      ['assets/images/styles/futuristic/ships/enemies/beam-shooter/vfx/vfx_beam_blue.webp', 256, 128],
      ['assets/images/styles/futuristic/ships/enemies/destroyer/vfx/vfx_beam_blue.webp', 256, 128],
      ['assets/images/styles/futuristic/ships/enemies/destroyer/vfx/vfx_proj_blue.webp', 256, 256],
      ['assets/images/styles/futuristic/ships/enemies/shooter/vfx/vfx_proj_blue.webp', 256, 256],
      ['assets/images/styles/futuristic/ships/player/vfx/vfx_beam.webp.webp', 256, 1280],
      ['assets/images/styles/futuristic/ships/player/vfx/vfx_blaster.webp', 256, 256],
      ['assets/images/styles/futuristic/ships/player/vfx/vfx_ion_burst.webp', 3072, 512],
      ['assets/images/styles/futuristic/ships/xmas/vfx/vfx_xmas_beam_green.webp', 256, 1280],
      ['assets/images/styles/futuristic/ships/xmas/vfx/vfx_xmas_beam_red.webp', 256, 1280],
      ['assets/images/styles/futuristic/ships/xmas/vfx/vfx_xmas_present_projectile.webp', 256, 256],
      ['assets/images/styles/futuristic/ships/xmas/vfx/vfx_xmas_wreath_burst.webp', 3072, 512],
      ['assets/images/styles/futuristic/ships/vfx/beams/vfx_beam_alien.webp', 256, 1280],
      ['assets/images/styles/futuristic/ships/vfx/beams/vfx_beam_electric7.webp', 256, 1280],
      ['assets/images/styles/futuristic/ships/vfx/beams/vfx_beam_ice.webp', 256, 1280],
      ['assets/images/styles/futuristic/ships/vfx/beams/vfx_beam_plasma.webp', 256, 1280],
      ['assets/images/styles/futuristic/ships/vfx/beams/vfx_beam_tachyon.webp', 256, 1280],
      ['assets/images/styles/futuristic/ships/vfx/beams/vfx_beam_void.webp', 256, 1280],
    ] as const;

    for (const [path, width, height] of verified) {
      const asset = byPath.get(path);
      expect(asset, path).toBeDefined();
      expect(asset?.dimensions, path).toEqual({ width, height, unit: 'px' });
      expect(asset?.transparency, path).toBe(true);
      expect(asset?.usageStatus, path).toBe('needs_review');
    }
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
