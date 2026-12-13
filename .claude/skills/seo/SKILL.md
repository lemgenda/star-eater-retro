---
name: seo
description: >
  Enforces technical SEO and AI-search visibility rules for web pages created
  or modified by AI (HTML, Astro, Next.js, Hugo, WordPress themes, etc.). This
  skill should be used when generating, updating, or auditing any web page
  markup, content, or configuration to ensure optimal crawling, indexing, and
  AI retrieval.
---

# SEO Rules for AI-Built Websites

## Project Profile: Star Eater Retro

How this skill maps onto this repository. A "known gap" is a place where
the project does not yet meet a rule: close it when you touch that area,
and do not copy the gap into new pages.

- **Pages and intent.** `index.html` is the game (one URL; English and
  Croatian switch at run time through `setLocale`, which also sets
  `html[lang]`). `manual.html`, `src/docs/game-spec.html` and their `-hr`
  twins are static, crawlable documents and carry `hreflang` alternates.
  `legal.html` and `legal-hr.html` are `noindex` on purpose.
- **Hosting.** The same build is served from a subfolder on GitHub Pages
  and on the cPanel host (`docs/hosting-lemgenda.md`). Vite builds with
  `base: './'`, so every URL in the source is relative; an absolute URL a
  rule needs (canonical, `hreflang`, `og:image`, sitemap entries) must be
  produced at build time from a configured origin, never typed into a
  page (`.claude/rules/path-governance.md`).
- **Head.** Each page has a unique `<title>` and meta description, a
  `Content-Security-Policy` meta tag (keep it intact; `__CONNECT_SRC__` is
  filled at build time), Open Graph tags and the favicon set.
- **Content.** The game itself is a canvas; the indexable text is the
  manual and the specification. Facts in them must match `data/*.json`
  and `docs/game-design-spec.md` (`.claude/rules/documentation-sync.md`).
- **Status codes and redirects** belong to the hosts, not to this
  repository, except `deploy/` files for cPanel.

- **Build-time metadata.** `tooling/site-meta.ts` reads `VITE_SITE_URL`
  (the deploy workflows pass the `SITE_URL` repository variable). With it,
  the build makes `canonical`, `hreflang` (with `x-default` on the English
  page), `og:image` and `og:url` absolute and writes `sitemap.xml` of
  every page without `noindex`. Without it the links stay relative and no
  sitemap is built. `tests/unit/site-meta.test.ts` covers it.
- **Title.** The game page title is localised (`page.title` string key).

Limits against this skill, by design:

- `robots.txt` (Section 2) is not part of this build: both hosts serve
  the site from a subfolder, and crawlers read `robots.txt` only at a host
  root. The owner adds the `Sitemap:` line to the main site's
  `robots.txt` (`docs/hosting-lemgenda.md`).
- Structured data (Section 4) is schema.org microdata on the pages' own
  elements, not JSON-LD: the CSP allows `script-src 'self'` only and the
  W3C checker reports every inline script, data blocks included.
  `index.html` is a `VideoGame`; the manual and specification pages are
  `TechArticle`s. `tests/dom/structured-data.test.ts` covers them.

Apply these rules whenever you create or modify a web page. AI-built sites lack
a CMS or plugin that handles SEO basics in the background, so these rules must
be built in manually. If a rule does not make sense for a specific project, say
so and ask before skipping it.

## 0. Core Mental Model

Crawling, indexing, and ranking are three separate stages. Google discovers and
fetches pages (crawling), decides whether to store them (indexing), then orders
stored pages for a query (ranking). None of the three is guaranteed. A page can
be crawled but not indexed, indexed but never rank, or never discovered at all.
SEO work should improve the probability of each stage, not assume any stage will
happen automatically. Do not promise rankings or indexing as outcomes.

## 1. URLs

- Use lowercase letters, hyphens instead of underscores, and no `.html`
extension.
- Choose one trailing-slash format site-wide (`/services` or `/services/`) and
configure the framework and hosting to agree on it.
- Keep all internal links consistent: always `https`, same host (with or without
`www`, consistently), and never link to URLs that redirect.
- Define link formatting in one place (a shared component or helper), not
manually per page.

## 2. Indexation

- `robots.txt` must exist, must not block content that should be indexed, and
must point to the sitemap with an absolute `Sitemap:` URL on the canonical host.
- Do not block AI **search** crawlers you want citations from. Current tokens
include `OAI-SearchBot` (ChatGPT search citations), `Claude-SearchBot` (Claude
search), and `PerplexityBot` (Perplexity search). Blocking training crawlers
such as `GPTBot` or `ClaudeBot` is a site-owner decision; it does not remove
pages from AI search results.
- Include only canonical, indexable pages that return HTTP `200` in the sitemap.
A sitemap is a discovery hint, not a guarantee of crawling or indexing.
- Keep test pages, drafts, working material, and thank-you pages out of the
index with a `noindex` directive. Do not rely on `robots.txt` to deindex pages.
If a URL is blocked in `robots.txt`, Google cannot crawl it and therefore cannot
see its `noindex` directive. To remove a page from the index, allow crawling and
serve `noindex`, or remove the URL.
- Every indexable page should have one self-referencing canonical tag, using an
absolute URL, pointing to the version that actually returns `200` and is linked
internally. Do not point a canonical at a URL blocked by `robots.txt` or marked
`noindex`. Do not use canonical tags as a substitute for fixing duplicate
content.

## 3. Status Codes

- Non-existent URLs must return a real HTTP `404`, not a `200` with a page that
only looks like a 404 (soft 404). Verify the actual status code, not just the
appearance.
- When a URL changes or a page moves, use a `301` redirect from the old URL to
the new one. Avoid redirect chains longer than one hop where possible.

## 4. Titles, Descriptions, and Structure

- Every page needs a unique `<title>` and meta description written for people,
not for character counters. Google truncates titles and descriptions by pixel
width, not by exact character count, and Google rewrites many titles and
descriptions in results. Recommended ranges (roughly 50–60 characters for
titles, 120–160 for descriptions) are practical guidance, not mandatory limits.
Do not sacrifice clarity to hit a character target.
- One `<h1>` per page as a project convention. WCAG does not require exactly one
`<h1>`; heading hierarchy and descriptive headings matter more than the exact
count.
- Use schema markup only where it accurately describes the visible content
(`Organization`, `LocalBusiness`, `MedicalBusiness`, `Service`, `Article`,
`Product`, `BreadcrumbList`, etc.). Validate on multiple pages of the same
template using the Rich Results Test or `validator.schema.org`.
- Do not add FAQPage or HowTo schema expecting a Google rich result. Google
deprecated FAQ rich results in May 2026 and HowTo rich results earlier. The
Schema.org types remain valid and may still be read by AI and other systems, but
they produce no Google search appearance. Structured data is not a ranking
factor on its own.
- When changing a template, check multiple pages that use it, not just one.

## 5. People-First Content, Originality, and Search Intent

- Write for an identifiable audience with a real problem. Content created
primarily to manipulate rankings is explicitly targeted by Google's systems.
- Provide original information, reporting, research, or analysis. If you draw on
other sources, add substantial value rather than copying or rewriting them.
- Cover the topic with enough depth to satisfy the search intent behind the
target query. Match the format to the intent (informational, commercial,
transactional, navigational) rather than forcing every page into the same
template.
- Demonstrate first-hand experience and expertise where relevant: clear
sourcing, author or site background, evidence of actual use, and accurate
details.
- Avoid mass-produced, thin, or purely AI-spun pages that add nothing beyond
what already exists in search results. Google's people-first guidance rewards
content that would be worth bookmarking, sharing, or citing.
- Topical relevance matters more than keyword density. Build coherent coverage
of a subject through interlinked pages instead of scattering thin pages across
unrelated keywords.

## 6. Images and Performance

- Compress images, use appropriate dimensions and a modern format where
possible, and route them through the framework’s image pipeline if one exists.
- Every content image needs a descriptive `alt` attribute that serves users, not
keyword stuffing.
- Avoid unnecessary scripts, libraries, animations, and fonts. Defer or remove
third-party scripts that are not essential.
- Before publishing, check PageSpeed Insights for LCP (target under 2.5 s), INP
(target under 200 ms), and CLS (target under 0.15).

## 7. AI Search Visibility

- **Server-render critical content.** Googlebot renders JavaScript through a
deferred headless Chromium pass, so JavaScript-heavy pages can still be indexed
by Google. However, most non-Google AI crawlers do not execute JavaScript, and
relying on client-side rendering increases the risk that AI systems see
incomplete content. Prices, hours, location, contact details, and other key
facts should be present in the initial HTML response.
- Give each service its own page with the service name in the URL, `<title>`,
and `<h1>` (e.g., `/offset-printing`).
- Write key facts as standalone paragraphs: the first sentence under a
subheading should state who, what, where, and how much, so it makes sense when
extracted out of context.
- Use subheadings as questions or clear assertions that match real user queries.
- Google states that no special files, AI text files, markup, or Markdown are
required to appear in Google Search, including its generative AI features.
`llms.txt` is ignored by Google Search: it neither helps nor harms Google
visibility. Do not present `llms.txt`, GEO-specific schema, or content
"chunking" hacks as Google ranking or citation levers. If a client asks for
`llms.txt`, it can be shipped as low-cost optionality for non-Google AI systems,
with an explicit note that Google ignores it.
- Google’s AI features retrieve pages through core Search ranking and retrieval
systems. The practical work is the same as good SEO: crawlable, indexable,
people-first, extractable content with clear structure.
- Do not block `OAI-SearchBot` if you want citations in ChatGPT search. `GPTBot`
is OpenAI’s training crawler and is independent of `OAI-SearchBot`; blocking
`GPTBot` does not remove a site from ChatGPT search results, and allowing
`GPTBot` does not guarantee citations.

## 8. Pre-Publish Checklist

On the live site (not just in preview), verify:

- [ ] `robots.txt` and `sitemap.xml` are reachable and correct.
- [ ] Several non-existent URLs return a real `404`.
- [ ] `noindex` pages are absent from the sitemap, and `noindex` pages are not
blocked in `robots.txt`.
- [ ] Canonical tags are self-referencing, absolute, and point to URLs that
return `200` without redirects.
- [ ] Key content is visible in the raw HTML (`view-source`) without JavaScript.
- [ ] `<title>`, meta description, `<h1>`, and `alt` texts are present and
descriptive.
- [ ] When a page moves, every old URL has a `301` to the new one.
- [ ] The `robots.txt` on the live site is the latest version (open and read it,
do not just check that it exists).
- [ ] Sitemap is submitted to Google Search Console and Bing Webmaster Tools.
- [ ] Core Web Vitals targets are met (LCP under 2.5 s, INP under 200 ms, CLS
under 0.15).
- [ ] No FAQPage or HowTo schema is being added in the expectation of a Google
rich result.

## 9. Post-Publish: Google, Bing, and IndexNow

- Submit the site to Google Search Console and Bing Webmaster Tools. Bing can be
added by importing from Search Console.
- Submit `sitemap.xml` manually in both tools, in addition to the `Sitemap:`
line in `robots.txt`. In Bing Webmaster Tools, also use URL Submission for
important new or changed URLs.
- A site without a CMS has no plugin that sends IndexNow automatically (Rank
Math, Yoast), so Bing sees changes only when it next crawls. After significant
changes, submit URLs through URL Submission in Bing Webmaster Tools.
- If the site changes frequently or has a deployment pipeline, set up IndexNow:
  1. Generate an IndexNow key (8–128 characters, letters, numbers, and hyphens).
  2. Serve the key as a UTF-8 `.txt` file at the site root, e.g.
`https://example.com/<key>.txt`, containing only the key.
  3. After each deploy, send a POST request to
`https://api.indexnow.org/indexnow` with the host, key, key location, and the
list of changed URLs.
  4. Verify the key file is reachable and the API response is `200` or `202`.
- IndexNow notifies Bing and some other search engines; Google does not use
IndexNow. Do not present IndexNow as a Google indexing or ranking mechanism.
- Bing is one source ChatGPT and Copilot use. `OAI-SearchBot` crawls for ChatGPT
search citations; `GPTBot` collects training data. They are separate robots.txt
tokens with separate purposes.

At the end, briefly report what was verified and what could not be verified.

---
Revised against Google Search Central documentation on JavaScript SEO, crawling
and indexing, people-first content, and AI optimization; Bing Webmaster Tools
and IndexNow documentation; and current SEO practice as of November 2026.
Original source: Siniša Gavrilović, `seo-pravila-za-ai.md` (version 1.1, October
2026).
