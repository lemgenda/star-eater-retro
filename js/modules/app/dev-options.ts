/**
 * Testing aids read from the page URL, honoured only by the dev server
 * (`import.meta.env.DEV`); production builds ignore them.
 * `?invincible` gives the player a permanent shield.
 */
export interface DevOptions {
  readonly invincible: boolean;
}

export function readDevOptions(search: string, dev: boolean): DevOptions {
  if (!dev) return { invincible: false };
  return { invincible: new URLSearchParams(search).has('invincible') };
}
