/**
 * The site's pages: the Vite build inputs, and the pages the W3C and
 * html-validate gates check. Keys name the Rolldown entries.
 */
export const PAGES = {
  main: 'index.html',
  manual: 'manual.html',
  manualHr: 'manual-hr.html',
  spec: 'src/docs/game-spec.html',
  specHr: 'src/docs/game-spec-hr.html',
  legal: 'legal.html',
  legalHr: 'legal-hr.html',
} as const;
