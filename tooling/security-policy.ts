import type { Plugin } from 'vite';
import { loadEnv } from 'vite';

/**
 * Fills the CSP connect-src placeholder with the leaderboard origin at build
 * time. The dev server injects styles from JavaScript, so its pages are
 * served without the CSP meta (production builds always carry it).
 */
export function contentSecurityPolicy(mode: string, root: string): Plugin {
  const url = loadEnv(mode, root, 'VITE_')['VITE_LEADERBOARD_URL'] ?? '';
  const origin = url === '' ? '' : new URL(url).origin;
  return {
    name: 'star-eater-csp',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (ctx.server !== undefined) {
          return html.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
        }
        return html.replace(' __CONNECT_SRC__', origin === '' ? '' : ` ${origin}`);
      },
    },
  };
}
