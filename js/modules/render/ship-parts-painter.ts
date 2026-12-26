/**
 * The ship painted part by part: what every style shows until its picture or
 * sheet is loaded. The game and the sandbox share it.
 */
import { needsOutline } from '../../../shared/ship-colours.ts';
import { arrangedLayers, partOffset, type PartLayout } from '../../../shared/ship-part-layout.ts';
import type { ShipLayer, ShipLayerId } from './ship-layers.ts';
import { beamWeapon, engine, engineGlow, ionCore, projectileWeapon, retroHull } from './ship-module-painter.ts';
import type { MountTable } from './ship-mounts.ts';
import type { SpriteCache } from './sprite-cache.ts';

/** The outline colour of a dark custom hull, and where its silhouette is drawn (px). */
const OUTLINE = '#eaf8f8';
const OUTLINE_OFFSETS: readonly (readonly [number, number])[] = [
  [-2, 0],
  [2, 0],
  [0, -2],
  [0, 2],
];

/** The hull sprite; a custom hull too dark for the arena gets a light outline, the silhouette drawn offset behind it. */
function drawHull(ctx: CanvasRenderingContext2D, sprites: SpriteCache, size: number, color: string, variation: number): void {
  if (sprites.style === 'retro') {
    retroHull(ctx, size, color, variation);
    return;
  }
  const sprite = sprites.get('player-avatar', color, size);
  if (sprite === null) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, size / 3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const outline = needsOutline(color) ? sprites.get('player-avatar', OUTLINE, size) : null;
  if (outline !== null) for (const [dx, dy] of OUTLINE_OFFSETS) ctx.drawImage(outline, dx - size / 2, dy - size / 2, size, size);
  ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
}

/** Hull colour of a Futuristic ship until its sheet is loaded; it has no colours of its own. */
export const PREPARED_SHIP_HULL = '#e8edf2';

/** Every visible layer but the shield, back to front, in ship space: the nose lies on +x. */
export function drawShipParts(ctx: CanvasRenderingContext2D, sprites: SpriteCache, layers: readonly ShipLayer[], hull: string, mounts: MountTable, size: number, layout: PartLayout): void {
  const draw: Record<ShipLayerId, (layer: ShipLayer) => void> = {
    engineGlow: (layer) => { engineGlow(ctx, layer, mounts, size); },
    engine: (layer) => { engine(ctx, layer, mounts, size); },
    beamWeapon: (layer) => { beamWeapon(ctx, layer, mounts, size); },
    hull: (layer) => { drawHull(ctx, sprites, size, hull, layer.variation); },
    projectileWeapon: (layer) => { projectileWeapon(ctx, layer, mounts, size); },
    ionCore: (layer) => { ionCore(ctx, layer, size, sprites.style); },
    decal: (layer) => {
      const sprite = sprites.style === 'futuristic' && layer.tint !== null ? sprites.get('player-decal', layer.tint, size) : null;
      if (sprite !== null) ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    },
    // The shield is drawn around the ship, after every layer.
    shield: () => undefined,
  };
  for (const layer of arrangedLayers(layers, layout)) {
    if (!layer.visible) continue;
    const { x, y } = partOffset(layout, layer.id);
    ctx.save();
    ctx.translate(x * size, y * size);
    draw[layer.id](layer);
    ctx.restore();
  }
}
