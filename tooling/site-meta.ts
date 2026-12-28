/**
 * Search metadata for the built pages (seo skill, sections 2, 4 and 7).
 *
 * - `<link rel="alternate">`, `<link rel="canonical">` and the microdata
 *   `<link itemprop="url">` name pages, not assets: they are marked `vite-ignore` so Vite does not copy the raw
 *   source page into `assets/` and point the link at that copy.
 * - With `VITE_SITE_URL` set (the public URL of the site folder, ending in
 *   a slash), those links and `og:image` become absolute, as `hreflang`,
 *   canonical and Open Graph require, pages with Open Graph tags gain
 *   `og:url`, and `sitemap.xml` lists every page
 *   that is not `noindex`. Without it the links stay relative and no
 *   sitemap is written: a sitemap needs absolute URLs.
 *
 * A site at the root of its host also gets `robots.txt` with the address of the
 * sitemap; crawlers read that file nowhere else.
 */
import type { Plugin } from 'vite';

const PAGE_LINK = /<link\b(?=[^>]*\b(?:rel="(?:alternate|canonical)"|itemprop="url"))[^>]*>/g;
const HREF = /\bhref="([^"]*)"/;
const OG_IMAGE = /(<meta\b(?=[^>]*\bproperty="og:image")[^>]*\bcontent=")([^"]*)(")/g;
const OG_TYPE = /<meta\b[^>]*\bproperty="og:type"[^>]*>/;

/** The site URL from the build environment, checked and ending in a slash. */
export function siteUrl(value: string | undefined): URL | null {
  if (value === undefined || value === '') return null;
  const url = new URL(value);
  if (url.protocol !== 'https:') throw new Error(`VITE_SITE_URL must be an https URL, not ${value}`);
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}

const absolute = (href: string, page: URL): string => new URL(href, page).href;

/** Vite drops `vite-ignore` and leaves its leading space behind. */
export const tidy = (html: string): string => html.replace(/<link {2,}/g, '<link ');

export function absolutise(html: string, page: URL): string {
  return html
    .replace(PAGE_LINK, (tag) => tag.replace(HREF, (_m, href: string) => `href="${absolute(href, page)}"`))
    .replace(OG_IMAGE, (_m, open: string, content: string, close: string) => `${open}${absolute(content, page)}${close}`)
    .replace(OG_TYPE, (tag) => `${tag}\n    <meta property="og:url" content="${absolute('./', page)}">`);
}

/** A sitemap of the given page URLs, sorted so builds are reproducible. */
export function sitemapXml(urls: readonly string[]): string {
  const entries = [...urls]
    .sort()
    .map((url) => `  <url><loc>${url}</loc></url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

/** What crawlers may read (all of it) and where the sitemap is; null for a site in a folder. */
export function robotsTxt(site: URL): string | null {
  return site.pathname === '/' ? `User-agent: *\nAllow: /\nSitemap: ${site.href}sitemap.xml\n` : null;
}

export function siteMeta(site: URL | null): Plugin[] {
  const pageLinks: Plugin = {
    name: 'star-eater-page-links',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace(PAGE_LINK, (tag) => tag.replace(/^<link\b/, '<link vite-ignore')),
    },
  };
  // Runs after Vite has written the pages, so asset URLs are final.
  const finalPages: Plugin = {
    name: 'star-eater-final-pages',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const indexable: string[] = [];
      for (const file of Object.values(bundle)) {
        if (file.type !== 'asset' || !file.fileName.endsWith('.html') || typeof file.source !== 'string') continue;
        file.source = tidy(file.source);
        if (site === null) continue;
        const page = new URL(file.fileName, site);
        file.source = absolutise(file.source, page);
        if (!file.source.includes('name="robots" content="noindex"')) {
          indexable.push(file.fileName === 'index.html' ? site.href : page.href);
        }
      }
      if (site === null) return;
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(indexable) });
      const robots = robotsTxt(site);
      if (robots !== null) this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots });
    },
  };
  return [pageLinks, finalPages];
}
