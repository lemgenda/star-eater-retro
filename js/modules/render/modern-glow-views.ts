/**
 * The light of collectables and of black holes in Modern, as solid shapes for
 * `modern-effect-boxes.ts` (style contract, section 1: no gradients). The other
 * styles paint both on the canvas (`collectable-painter.ts`,
 * `arena-presenter.ts`), and so does Modern until its object layer is loaded.
 */
import { isHazardLive } from '../combat/spawn.ts';
import type { CollectableState, World } from '../world/types.ts';
import { COLLECTABLE_COLORS, collectableMotion, isBlinkedOut, phaseOf } from './collectable-painter.ts';
import type { EffectView } from './modern-effect-boxes.ts';
import type { DrawFrame } from './presenter.ts';

/** Two discs inside each other: diameter in item radii, and opacity at full glow. */
const HALO = [
  { width: 4.2, opacity: 0.12 },
  { width: 3.1, opacity: 0.2 },
] as const;

/** From the edge to the centre: share of the hazard's width, colour and opacity. */
const HOLE = [
  { share: 1, color: '#7b3fc4', opacity: 0.16 },
  { share: 0.76, color: '#5a2a9c', opacity: 0.34 },
  { share: 0.54, color: '#2b1257', opacity: 0.72 },
  { share: 0.34, color: '#000000', opacity: 0.95 },
] as const;

/** The halo of one collectable, and the target ring of an Azure Bomb. */
export function collectableGlow(item: Pick<CollectableState, 'id' | 'kind' | 'pos' | 'age' | 'fadeIn'>, radius: number, reducedMotion: boolean): EffectView[] {
  const color = COLLECTABLE_COLORS[item.kind];
  const m = collectableMotion(item.kind, item.age, phaseOf(item.id), reducedMotion);
  const at = { x: item.pos.x + m.dx, y: item.pos.y + m.dy };
  const fade = item.fadeIn > 0 ? 0.4 : 1;
  const views = HALO.map(({ width, opacity }): EffectView => ({ shape: 'disc', color, at, width: radius * width, scale: m.scale, opacity: opacity * m.glow * fade }));
  if (m.ring !== null) views.push({ shape: 'ring', color, at, width: 2 * radius * (1 + m.ring * 1.6), line: 2, opacity: fade * (1 - m.ring) * 0.8 });
  return views;
}

const holes = (world: World): EffectView[] =>
  world.hazards.flatMap((hz) => {
    const { shape } = hz;
    if (hz.kind !== 'blackHole' || shape.type !== 'circle' || !isHazardLive(hz)) return [];
    return HOLE.map(({ share, color, opacity }): EffectView => ({ shape: 'disc', color, at: shape, width: 2 * shape.r * share, opacity }));
  });

/** Everything that shines under the objects. A black hole lies lowest, so it hides no collectable. */
export function glowsUnder(f: DrawFrame, world: World): EffectView[] {
  const { kinds, blinkLast } = world.config.rules.collectables;
  return [
    ...holes(world),
    ...world.collectables.filter((c) => !c.dead && !isBlinkedOut(c, blinkLast, f.time)).flatMap((c) => collectableGlow(c, kinds[c.kind].radius, f.reducedMotion)),
  ];
}
