/**
 * @vitest-environment jsdom
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PAGES } from '../../tooling/pages.ts';

// Structured data is schema.org microdata on the page's own elements (seo
// skill, section 4): the CSP allows no inline script, JSON-LD included.

function parse(page: string): Document {
  return new DOMParser().parseFromString(readFileSync(join(process.cwd(), page), 'utf8'), 'text/html');
}

/** The value a microdata parser reads for one property of the root item. */
function prop(doc: Document, name: string): string[] {
  return [...doc.querySelectorAll(`[itemprop="${name}"]`)].map((el) => {
    if (el instanceof HTMLMetaElement) return el.content;
    if (el instanceof HTMLLinkElement) return el.getAttribute('href') ?? '';
    if (el instanceof HTMLTimeElement) return el.dateTime;
    return el.textContent.trim();
  });
}

const isNoindex = (doc: Document): boolean => doc.querySelector('meta[name="robots"][content~="noindex"]') !== null;

describe('structured data', () => {
  it('describes the game page as a free browser VideoGame in both languages', () => {
    const doc = parse(PAGES.main);
    expect(doc.documentElement.getAttribute('itemtype')).toBe('https://schema.org/VideoGame');
    expect(prop(doc, 'name')).toEqual([doc.querySelector('meta[property="og:title"]')?.getAttribute('content')]);
    expect(prop(doc, 'description')[0]?.length).toBeGreaterThan(40);
    expect(prop(doc, 'url')).toEqual([doc.querySelector('link[rel="canonical"]')?.getAttribute('href')]);
    expect(prop(doc, 'image')).toEqual([doc.querySelector('meta[property="og:image"]')?.getAttribute('content')]);
    expect(prop(doc, 'inLanguage')).toEqual(['en', 'hr']);
    expect(prop(doc, 'isAccessibleForFree')).toEqual(['true']);
  });

  const docs = Object.values(PAGES).filter((page) => page !== PAGES.main && !isNoindex(parse(page)));

  it.each(docs)('%s is a TechArticle with its headline, language and date', (page) => {
    const doc = parse(page);
    expect(doc.documentElement.getAttribute('itemtype')).toBe('https://schema.org/TechArticle');
    expect(prop(doc, 'headline')).toEqual([doc.querySelector('h1')?.textContent.trim()]);
    expect(prop(doc, 'inLanguage')).toEqual([doc.documentElement.lang]);
    expect(prop(doc, 'dateModified')[0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('checks four indexable document pages', () => {
    expect(docs).toHaveLength(4);
  });
});
