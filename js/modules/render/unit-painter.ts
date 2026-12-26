/** How an enemy or a boss lies on the canvas: its picture, and which way it is turned. */
import type { EnemyState, World } from '../world/types.ts';
import { PIXEL_ART_STYLES, pixelGridOf, type VisualStyleId } from '../../../shared/visual-styles.ts';
import { dot } from './presenter.ts';
import type { SpriteCache } from './sprite-cache.ts';

interface UnitPicture {
  readonly sprite: string;
  readonly color: string;
  readonly size: number;
}

/** Paint a unit round the origin of `ctx`: on a pixel grid one bitmap pixel fills one cell. A dot stands in until its picture is there. */
export function paintUnit(ctx: CanvasRenderingContext2D, sprites: Pick<SpriteCache, 'get' | 'style'>, unit: UnitPicture): void {
  const image = sprites.get(unit.sprite, unit.color, unit.size);
  if (image === null) {
    dot(ctx, { x: 0, y: 0 }, unit.size / 2, unit.color);
    return;
  }
  const grid = pixelGridOf(sprites.style);
  const drawn = grid === null ? unit.size : image.width * grid;
  ctx.drawImage(image, -drawn / 2, -drawn / 2, drawn, drawn);
}

/** Which way an enemy of Retro and Modern points: along its flight, or for one that only has a beam along that beam, which leaves its barrel. */
export function enemyTurn(e: EnemyState, world: Pick<World, 'beams'>): number {
  if (e.attack.beamId === null || e.def.attack.kind !== 'beam') return e.heading;
  return world.beams.find((beam) => beam.id === e.attack.beamId)?.angle ?? e.heading;
}

/** The bosses of Futuristic are ships seen from above, which lean into their flight; the figures of the other styles stand upright. */
export const bossesTurn = (style: VisualStyleId): boolean => style !== 'modern' && !PIXEL_ART_STYLES.includes(style);
