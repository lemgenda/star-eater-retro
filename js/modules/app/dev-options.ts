/**
 * Testing aids read from the page URL, honoured only by the dev server
 * (`import.meta.env.DEV`); production builds ignore them.
 * `?invincible` gives the player a permanent shield and starts at level
 * 14, one level before the first boss; `?level=N` starts the campaign at
 * level N (1 to 75) instead, for reaching any boss or ending quickly.
 * Either makes the run a practice run: never ranked or saved.
 * `?cutscenes=off` leaves out the scenes, whatever the settings say.
 */
export interface DevOptions {
  readonly invincible: boolean;
  readonly startLevel: number | null;
  readonly cutScenes: boolean;
}

const MAX_LEVEL = 75;
/** Where `?invincible` starts without `?level`: one level before the first boss. */
export const INVINCIBLE_START_LEVEL = 14;

function readLevel(params: URLSearchParams): number | null {
  const level = Number(params.get('level') ?? '');
  return Number.isInteger(level) && level >= 1 && level <= MAX_LEVEL ? level : null;
}

export function readDevOptions(search: string, dev: boolean): DevOptions {
  if (!dev) return { invincible: false, startLevel: null, cutScenes: true };
  const params = new URLSearchParams(search);
  const invincible = params.has('invincible');
  return { invincible, startLevel: readLevel(params) ?? (invincible ? INVINCIBLE_START_LEVEL : null), cutScenes: params.get('cutscenes') !== 'off' };
}
