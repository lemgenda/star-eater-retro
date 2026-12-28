/**
 * Where the API sits in the URL (accounts decision 1): at the root of its
 * own host (workers.dev), or under an `api` segment of the game's site, at its
 * root (`/api/v1/...`) or in a folder (`/merry-fucking-xmas/api/v1/...`).
 */
const API_BASE = /^(.*?\/api)(?=\/)/;

export interface ApiPath {
  /** The prefix up to and including `/api`, or '' at the host root. */
  readonly base: string;
  /** The route path the router matches, starting with `/v1`. */
  readonly path: string;
}

export function splitApiPath(pathname: string): ApiPath {
  const base = API_BASE.exec(pathname)?.[1];
  return base === undefined ? { base: '', path: pathname } : { base, path: pathname.slice(base.length) };
}
