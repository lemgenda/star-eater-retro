/** Every image in the repository is an SVG or a WebP (owner, 2026-12-24), by its name and by its content. */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const tracked = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
  .split('\0')
  .filter((file) => file !== '' && existsSync(join(root, file)));

const IMAGE = /\.(?:svg|webp|png|apng|jpe?g|jfif|gif|ico|cur|bmp|tiff?|avif|heic|jxl)$/iu;
const images = tracked.filter((file) => IMAGE.test(file));

/** The format the content shows, whatever the file is called. */
function formatOf(file: string): string {
  const bytes = readFileSync(join(root, file));
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return '.webp';
  return bytes.toString('utf8').includes('<svg') ? '.svg' : 'other';
}

describe('image formats', () => {
  it('has only SVG and WebP images, each with one extension', () => {
    expect(images.length).toBeGreaterThan(0);
    expect(images.filter((file) => !/^[^.]+\.(?:svg|webp)$/u.test(file.slice(file.lastIndexOf('/') + 1)))).toEqual([]);
  });

  it('has the content its extension says', () => {
    expect(images.filter((file) => formatOf(file) !== extname(file))).toEqual([]);
  }, 30_000);

  it('hides no raster image inside an SVG', () => {
    const svgs = images.filter((file) => file.endsWith('.svg'));
    expect(svgs.filter((file) => /<image\b|data:image\//u.test(readFileSync(join(root, file), 'utf8')))).toEqual([]);
  }, 30_000);
});
