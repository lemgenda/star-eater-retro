import { describe, expect, it } from 'vitest';
import { PAGES } from '../../tooling/pages.ts';
import { absolutise, robotsTxt, siteUrl, sitemapXml, tidy } from '../../tooling/site-meta.ts';

describe('siteUrl', () => {
  it('is null when unset and always ends in a slash', () => {
    expect(siteUrl(undefined)).toBeNull();
    expect(siteUrl('')).toBeNull();
    expect(siteUrl('https://example.org/game')?.href).toBe('https://example.org/game/');
    expect(siteUrl('https://example.org/game/')?.href).toBe('https://example.org/game/');
  });

  it('refuses a site that is not served over https', () => {
    expect(() => siteUrl('http://example.org/')).toThrow(/https/);
  });
});

describe('absolutise', () => {
  const site = new URL('https://example.org/game/');

  it('makes page links absolute against the page they are on', () => {
    const page = new URL('src/docs/game-spec-hr.html', site);
    const html = [
      '<link rel="alternate" hreflang="en" href="game-spec.html">',
      '<link rel="canonical" href="game-spec-hr.html">',
      '<link rel="stylesheet" href="../../css/docs.css">',
    ].join('\n');
    expect(absolutise(html, page)).toBe(
      [
        '<link rel="alternate" hreflang="en" href="https://example.org/game/src/docs/game-spec.html">',
        '<link rel="canonical" href="https://example.org/game/src/docs/game-spec-hr.html">',
        '<link rel="stylesheet" href="../../css/docs.css">',
      ].join('\n'),
    );
  });

  it('makes the microdata url absolute and leaves other microdata links alone', () => {
    const html = '<link itemprop="url" href="./">\n<link itemprop="image" href="./assets/icon.png">';
    expect(absolutise(html, new URL('index.html', site))).toBe(
      ['<link itemprop="url" href="https://example.org/game/">', '<link itemprop="image" href="./assets/icon.png">'].join('\n'),
    );
  });

  it('makes og:image absolute and adds og:url after og:type', () => {
    const html = '<meta property="og:type" content="website">\n<meta property="og:image" content="./assets/icon.png">';
    expect(absolutise(html, new URL('index.html', site))).toBe(
      [
        '<meta property="og:type" content="website">',
        '    <meta property="og:url" content="https://example.org/game/">',
        '<meta property="og:image" content="https://example.org/game/assets/icon.png">',
      ].join('\n'),
    );
  });
});

describe('sitemap and pages', () => {
  it('lists URLs in a stable order', () => {
    expect(sitemapXml(['https://e.org/b.html', 'https://e.org/a.html'])).toContain(
      '  <url><loc>https://e.org/a.html</loc></url>\n  <url><loc>https://e.org/b.html</loc></url>',
    );
  });

  it('writes robots.txt only for a site at the root of its host', () => {
    expect(robotsTxt(new URL('https://game.example.org/'))).toBe('User-agent: *\nAllow: /\nSitemap: https://game.example.org/sitemap.xml\n');
    expect(robotsTxt(new URL('https://example.org/game/'))).toBeNull();
  });

  it('removes the space Vite leaves where vite-ignore was', () => {
    expect(tidy('<link  rel="canonical" href="x">')).toBe('<link rel="canonical" href="x">');
  });

  it('pairs every English page with a Croatian one', () => {
    const files: string[] = Object.values(PAGES);
    // These two hold both languages.
    const both = ['index.html', 'offline.html'];
    for (const page of files.filter((f) => !both.includes(f) && !f.endsWith('-hr.html'))) {
      expect(files).toContain(page.replace(/\.html$/, '-hr.html'));
    }
  });
});
