/** CORS for the configured origins only (guide 8.18). */
import { log } from './log.ts';

/**
 * Parse `ALLOWED_ORIGINS`. Browsers send a bare origin (scheme, host, port),
 * so an entry written with a path, such as a GitHub Pages project URL, is
 * reduced to its origin; entries that are not URLs are logged and skipped.
 */
export function allowedOrigins(value: string): readonly string[] {
  const origins: string[] = [];
  for (const entry of value.split(',').map((s) => s.trim())) {
    if (entry === '') continue;
    if (!URL.canParse(entry)) {
      log('warning', 'cors.invalidOrigin', { entry });
      continue;
    }
    const { origin } = new URL(entry);
    if (origin !== entry) log('info', 'cors.originNormalised', { entry, origin });
    origins.push(origin);
  }
  return origins;
}

export function corsHeaders(request: Request, allowed: readonly string[]): Record<string, string> | null {
  const origin = request.headers.get('origin');
  if (origin === null) return {};
  if (!allowed.includes(origin)) return null;
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'access-control-allow-headers': 'content-type',
    // Session cookies travel with requests from the allowed origins only.
    'access-control-allow-credentials': 'true',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}

/**
 * Whether the page that asks belongs to another site than the API. The game's
 * own host and its subdomains (`www`) are the same site.
 */
export function isCrossSite(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (origin === null || !URL.canParse(origin)) return false;
  const page = new URL(origin).hostname;
  const api = new URL(request.url).hostname;
  return page !== api && !page.endsWith(`.${api}`);
}

export function withHeaders(response: Response, headers: Record<string, string>): Response {
  const next = new Response(response.body, response);
  for (const [k, v] of Object.entries(headers)) next.headers.set(k, v);
  return next;
}
