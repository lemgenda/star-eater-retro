/**
 * The game and the standalone sandbox share one asset folder: assets/ at
 * the repository root. Neither keeps media files of its own.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const MEDIA = /\.(?:png|jpe?g|webp|avif|gif|svg|ico|mp3|m4a|opus|ogg|wav|ttf|otf|woff2?)$/iu;
/** Tracked files, plus new ones that Git does not ignore, so a stray asset fails before it is committed. */
const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' })
  .split('\0')
  .filter((file) => file !== '');

describe('shared assets', () => {
  it('keeps every media file under assets/, apart from documentation figures', () => {
    const media = files.filter((file) => MEDIA.test(file));
    expect(media.length).toBeGreaterThan(0);
    expect(media.filter((file) => !file.startsWith('assets/') && !file.startsWith('docs/'))).toEqual([]);
  });

  it('keeps no assets folder in the sandbox', () => {
    expect(files.filter((file) => file.startsWith('sandbox/assets/'))).toEqual([]);
  });

  it('loads every sandbox asset from the shared folder', () => {
    const page = readFileSync(join(ROOT, 'sandbox', 'starship-sandbox.html'), 'utf8');
    const paths = [...page.matchAll(/["'`(]([^"'`(\s]*assets\/[^"'`)\s]*)/gu)].map((match) => match[1] ?? '');
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      expect(path).toMatch(/^\.\.\/assets\//u);
      const fixed = path.replace(/\?url$/u, '').replace(/\$\{.*$/u, '');
      expect(existsSync(join(ROOT, 'sandbox', fixed)), path).toBe(true);
    }
  });
});
