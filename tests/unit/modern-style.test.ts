/**
 * Modern 2D (prompt pack Stage 10): the self-hosted Exo 2 UI font in
 * latin and latin-ext, the `--font-ui` token every page face goes
 * through, and the font's credit in both languages.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { stringsEn } from '../../js/modules/ui/strings-en.ts';
import { stringsHr } from '../../js/modules/ui/strings-hr.ts';

const ROOT = process.cwd();
const css = (file: string): string => readFileSync(join(ROOT, 'css', file), 'utf8');

describe('the Modern style', () => {
  const modern = css('components/style-modern.css');
  const faces = [...css('components/font-exo-2.css').matchAll(/@font-face\s*\{([^}]*)\}/gu)].map((m) => m[1] ?? '');

  it('self-hosts Exo 2 in latin and latin-ext, weights 400 and 700, with files that exist', () => {
    const declared = faces.map((face) => {
      const url = /url\("\.\.\/\.\.\/(assets\/fonts\/[^"]+)"\)/u.exec(face)?.[1] ?? '';
      expect(existsSync(join(ROOT, url)), url).toBe(true);
      expect(face).toContain('font-family: "Exo 2"');
      expect(face).toContain('font-display: swap');
      return url.replace('assets/fonts/', '');
    });
    expect(declared.sort()).toEqual([
      'exo-2-400-latin-ext.woff2',
      'exo-2-400-latin.woff2',
      'exo-2-700-latin-ext.woff2',
      'exo-2-700-latin.woff2',
    ]);
    expect(existsSync(join(ROOT, 'assets', 'fonts', 'exo-2-ofl.txt'))).toBe(true);
  });

  it('covers the Croatian letters in its latin-ext range', () => {
    const ext = faces.find((face) => face.includes('latin-ext')) ?? '';
    expect(ext).toContain('U+0100-02BA');
  });

  it('switches the page face through --font-ui only while Modern is shown', () => {
    expect(modern).toMatch(/body\[data-style="modern"\]\s*\{[^}]*--font-ui: "Exo 2"/u);
    const above = css('above-the-fold.css');
    expect(above).toContain('--font-ui: var(--font-pixel);');
    expect(above).toMatch(/body \{[^}]*font-family: var\(--font-ui\);/u);
    expect(css('main.css')).toContain('@import url("components/font-exo-2.css") layer(components);');
    expect(css('main.css')).toContain('@import url("components/style-modern.css") layer(components);');
  });

  it('credits the font in English and Croatian', () => {
    expect(stringsEn['rules.credits']).toContain('Exo 2');
    expect(stringsHr['rules.credits']).toContain('Exo 2');
  });
});
