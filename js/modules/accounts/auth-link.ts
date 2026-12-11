/**
 * Email links open the game with `#auth=<purpose>:<secret>` (the secret
 * stays in the fragment, so it never reaches a server log). The page reads
 * it once and removes it from the address bar and history.
 */
export const AUTH_LINK_PURPOSES = ['setup', 'login', 'reset', 'email-change'] as const;
export type AuthLinkPurpose = (typeof AUTH_LINK_PURPOSES)[number];

export interface AuthLink {
  readonly purpose: AuthLinkPurpose;
  readonly token: string;
}

const PATTERN = /^#auth=([a-z-]+):([A-Za-z0-9_-]{43})$/;

const isPurpose = (value: string | undefined): value is AuthLinkPurpose =>
  AUTH_LINK_PURPOSES.some((p) => p === value);

export function parseAuthLink(hash: string): AuthLink | null {
  const match = PATTERN.exec(hash);
  const purpose = match?.[1];
  const token = match?.[2];
  if (token === undefined || !isPurpose(purpose)) return null;
  return { purpose, token };
}

/** Read the link from the address bar and remove it. */
export function takeAuthLink(location: Location, history: History): AuthLink | null {
  const link = parseAuthLink(location.hash);
  if (link !== null) history.replaceState(null, '', `${location.pathname}${location.search}`);
  return link;
}
