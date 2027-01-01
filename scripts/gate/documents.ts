/**
 * The manual, the privacy notice and the other pages beside the game: errors, links and
 * accessibility.
 */
import { problems, watch } from './evidence.ts';
import { audit } from './page-checks.ts';
import type { Browser, Page } from 'playwright';

const DOCS = ['manual.html', 'manual-hr.html', 'legal.html', 'legal-hr.html', 'beta.html', 'beta-hr.html', 'offline.html', 'src/docs/game-spec.html', 'src/docs/game-spec-hr.html'];

/** Every same-site URL a page links to, by `<a>` or `<link>`, must answer. */
export async function checkLinks(page: Page, origin: string, label: string): Promise<void> {
  const urls = await page.$$eval('a[href], link[href]', (nodes) => nodes.map((node) => (node as HTMLAnchorElement | HTMLLinkElement).href));
  for (const url of new Set(urls.map((href) => href.split('#')[0] ?? href))) {
    if (!url.startsWith(origin)) continue;
    const response = await page.request.get(url);
    if (response.status() >= 400) problems.push(`${label}: broken link ${url} (${String(response.status())})`);
  }
}

export async function documents(browser: Browser, origin: string): Promise<void> {
  for (const path of DOCS) {
    const page = await browser.newPage();
    watch(page, path);
    await page.goto(origin + path, { waitUntil: 'networkidle' });
    await checkLinks(page, origin, path);
    await page.close();
    const axePage = await browser.newPage({ bypassCSP: true });
    await axePage.goto(origin + path, { waitUntil: 'networkidle' });
    await audit(axePage, path);
    await axePage.close();
  }
}
