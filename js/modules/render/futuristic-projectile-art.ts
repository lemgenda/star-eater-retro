/**
 * The prepared Futuristic projectile sheets: six square frames each, two of
 * flight and four of the hit. The art shows a body with a trail, so the body,
 * not the frame, is laid over the hit circle: what looks solid is what hits,
 * and hitboxes keep coming from gameplay data only.
 */
import type { ProjectileState } from '../world/types.ts';
import type { SpriteCache } from './sprite-cache.ts';

/** Edge of every source frame, in source pixels. */
const FRAME = 256;
/** Flight frames shown per second. */
const FLIGHT_RATE = 8;

/** The solid body of the projectile in one flight frame, in source pixels. */
interface FlightFrame {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  /** This frame flies toward its top instead of its bottom. */
  readonly noseUp?: true;
}

export interface ProjectileArt {
  /** Id of the sheet in the asset registry. */
  readonly sprite: string;
  readonly flight: readonly [FlightFrame, FlightFrame];
  /** Horizontal centre of each hit frame: some sit off centre. */
  readonly hit: readonly [number, number, number, number];
}

const SHEETS = {
  'projectile-meteor': { flight: [{ x: 128, y: 172, r: 48 }, { x: 129, y: 174, r: 48 }], hit: [0.48, 0.53, 0.5, 0.5] },
  'projectile-big-meteor': { flight: [{ x: 130, y: 168, r: 50 }, { x: 128, y: 170, r: 52 }], hit: [0.49, 0.5, 0.5, 0.5] },
  'projectile-skull': { flight: [{ x: 129, y: 192, r: 44 }, { x: 130, y: 188, r: 44 }], hit: [0.5, 0.5, 0.5, 0.5] },
  'projectile-missile': { flight: [{ x: 128, y: 188, r: 44 }, { x: 128, y: 190, r: 44 }], hit: [0.47, 0.5, 0.46, 0.5] },
  'shot-blue': { flight: [{ x: 127, y: 128, r: 24 }, { x: 126, y: 165, r: 30 }], hit: [0.49, 0.44, 0.41, 0.51] },
  'shot-pink': { flight: [{ x: 127, y: 142, r: 22 }, { x: 127, y: 172, r: 28 }], hit: [0.5, 0.47, 0.42, 0.5] },
  // The long ray of the first frame trails its star, so nothing solid leads the hit circle.
  'shot-silver': { flight: [{ x: 127, y: 98, r: 20, noseUp: true }, { x: 128, y: 165, r: 26 }], hit: [0.5, 0.5, 0.49, 0.5] },
  'shot-teal': { flight: [{ x: 127, y: 150, r: 24 }, { x: 127, y: 160, r: 32 }], hit: [0.5, 0.49, 0.47, 0.5] },
} as const satisfies Readonly<Record<string, Omit<ProjectileArt, 'sprite'>>>;

const isSheet = (id: string): id is keyof typeof SHEETS => Object.hasOwn(SHEETS, id);

const BOSS_SHEETS = {
  burst: null,
  meteor: 'projectile-meteor',
  bigMeteor: 'projectile-big-meteor',
  skull: 'projectile-skull',
  missile: 'projectile-missile',
} as const satisfies Readonly<Record<ProjectileState['kind'], keyof typeof SHEETS | null>>;

/** An enemy's shot has the colour of its ship (`enemy-shooter-blue`), a boss projectile the art of its kind. */
export function projectileArt(shot: Pick<ProjectileState, 'kind' | 'skin'>): ProjectileArt | undefined {
  const id = shot.skin === null ? BOSS_SHEETS[shot.kind] : `shot-${shot.skin.slice(shot.skin.lastIndexOf('-') + 1)}`;
  return id !== null && isSheet(id) ? { sprite: id, ...SHEETS[id] } : undefined;
}

/** Turn that points art drawn toward the bottom of its frame along `heading`. */
export const artTurn = (heading: number): number => heading - Math.PI / 2;

/** Drawn edge of a hit frame, at the scale of the last flight frame so that the hit continues the shot. */
export const hitSize = (art: ProjectileArt, radius: number): number => (FRAME * radius) / art.flight[1].r;

/** Draws the flight frame for `shot.age` with its body on the hit circle; false while the sheet is missing. */
export function drawProjectileArt(
  ctx: CanvasRenderingContext2D,
  sprites: Pick<SpriteCache, 'image'>,
  art: ProjectileArt,
  shot: { readonly x: number; readonly y: number; readonly radius: number; readonly heading: number; readonly age: number },
  reducedMotion: boolean,
): boolean {
  const sheet = sprites.image(art.sprite);
  if (sheet === null) return false;
  const index = reducedMotion || Math.floor(shot.age * FLIGHT_RATE) % 2 === 0 ? 0 : 1;
  const body = art.flight[index];
  const scale = shot.radius / body.r;
  const cell = sheet.naturalHeight;
  ctx.save();
  ctx.translate(shot.x, shot.y);
  ctx.rotate(artTurn(shot.heading) + (body.noseUp === true ? Math.PI : 0));
  ctx.drawImage(sheet, index * cell, 0, cell, cell, -body.x * scale, -body.y * scale, FRAME * scale, FRAME * scale);
  ctx.restore();
  return true;
}
