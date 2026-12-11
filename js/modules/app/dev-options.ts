/**
 * Testing aids read from the page URL, honoured only by the dev server
 * (`import.meta.env.DEV`); production builds ignore them.
 * `?invincible` gives the player a permanent shield; `?level=N` starts the
 * campaign at level N (1 to 75), for reaching bosses and endings quickly.
 * Either makes the run a practice run: never ranked or saved.
 */
export interface DevOptions {
  readonly invincible: boolean;
  readonly startLevel: number | null;
}

const MAX_LEVEL = 75;

function readLevel(params: URLSearchParams): number | null {
  const level = Number(params.get('level') ?? '');
  return Number.isInteger(level) && level >= 1 && level <= MAX_LEVEL ? level : null;
}

export function readDevOptions(search: string, dev: boolean): DevOptions {
  if (!dev) return { invincible: false, startLevel: null };
  const params = new URLSearchParams(search);
  return { invincible: params.has('invincible'), startLevel: readLevel(params) };
}
