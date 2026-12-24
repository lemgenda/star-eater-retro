/**
 * Where the threat sits inside each prepared Futuristic projectile image.
 * The art shows a body with a flame trail in a 256-pixel frame, so the body,
 * not the frame, is laid over the hit circle: what looks solid is what hits,
 * and hitboxes keep coming from gameplay data only.
 */
import type { ProjectileKind } from '../world/types.ts';
import type { SpriteCache } from './sprite-cache.ts';

/** Edge of every source frame, in source pixels. */
const FRAME = 256;

export interface ProjectileArt {
  /** Logical sprite id in the asset registry. */
  readonly sprite: string;
  /** Centre and radius of the solid body, in source pixels. */
  readonly body: { readonly x: number; readonly y: number; readonly r: number };
  /** Columns of the frame to draw, in source pixels. */
  readonly columns: readonly [from: number, to: number];
}

/**
 * Kinds with prepared art. An enemy `burst` has none: its four colour files
 * need an owner decision (docs/assets/asset-gaps.md), so it keeps the tinted
 * base sprite.
 */
export const FUTURISTIC_PROJECTILE_ART: Readonly<Partial<Record<ProjectileKind, ProjectileArt>>> = {
  // The outer columns hold two small rocks that would look like extra, harmless shots.
  meteor: { sprite: 'projectile-meteor', body: { x: 130, y: 203, r: 38 }, columns: [92, 170] },
  bigMeteor: { sprite: 'projectile-big-meteor', body: { x: 136, y: 172, r: 60 }, columns: [0, FRAME] },
  skull: { sprite: 'projectile-skull', body: { x: 130, y: 198, r: 48 }, columns: [0, FRAME] },
  missile: { sprite: 'projectile-missile', body: { x: 129, y: 190, r: 44 }, columns: [0, FRAME] },
};

/** Draws `art` with its body on the hit circle at `at`, nose along `heading`; false while its image is missing. */
export function drawProjectileArt(
  ctx: CanvasRenderingContext2D,
  sprites: Pick<SpriteCache, 'get'>,
  art: ProjectileArt,
  shot: { readonly x: number; readonly y: number; readonly radius: number; readonly heading: number; readonly color: string },
): boolean {
  const scale = shot.radius / art.body.r;
  const image = sprites.get(art.sprite, shot.color, FRAME * scale);
  if (image === null) return false;
  const [from, to] = art.columns;
  const source = image.width / FRAME;
  ctx.save();
  ctx.translate(shot.x, shot.y);
  // The source art flies toward the bottom of its frame (+y).
  ctx.rotate(shot.heading - Math.PI / 2);
  ctx.drawImage(
    image,
    from * source, 0, (to - from) * source, image.height,
    (from - art.body.x) * scale, -art.body.y * scale, (to - from) * scale, FRAME * scale,
  );
  ctx.restore();
  return true;
}
