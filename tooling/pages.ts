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
  beta: 'beta.html',
  betaHr: 'beta-hr.html',
  // In both languages at once: without a connection nothing can choose one.
  offline: 'offline.html',
} as const;

/** The service worker, an entry of the build beside the pages (tooling/site-output.ts names it). */
export const SERVICE_WORKER = { serviceWorker: 'js/service-worker.ts' } as const;

/**
 * Tools for staff, built with the site and linked from Staff tools. They are in
 * English only and marked `noindex`; the W3C gate checks them like every page.
 */
export const TOOL_PAGES = {
  sandbox: 'sandbox/starship-sandbox.html',
  showroom: 'sandbox/showroom.html',
  sounds: 'sandbox/sounds.html',
  difficulty: 'sandbox/difficulty.html',
  gameStage: 'sandbox/game-stage.html',
} as const;
