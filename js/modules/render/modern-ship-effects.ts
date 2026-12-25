/**
 * What the player's ship of Modern wears apart from its own picture: shield
 * ring, brake jets, exhaust sparks and the light of Star Power, as solid
 * shapes for `modern-effect-boxes.ts`. `player-painter.ts` paints the same for
 * the other styles, and for Modern until this module is loaded.
 */
import type { ShipLook } from '../accounts/ship-look.ts';
import type { Vec2 } from '../core/vec2.ts';
import { starPowerBurns, starPowerStats } from '../powerups/power-stats.ts';
import type { World } from '../world/types.ts';
import { flameColor, type Exhaust } from './exhaust.ts';
import type { EffectView } from './modern-effect-boxes.ts';
import type { DrawFrame } from './presenter.ts';
import { shipLayers } from './ship-layers.ts';
import { isBlinking, SHIELD_RIM, shieldIntegrity, shieldWidth, warnOff } from './ship-module-painter.ts';

const JET_OUTER = '#64beff';
const JET_INNER = '#ffffff';
/** Where the brake jets start, in ship sizes from the centre: ahead and to each side. */
const JET_AT = { ahead: 0.38, side: 0.2 } as const;
/** Ship sizes a jet reaches at full brakes. */
const JET_REACH = 0.42;

/** The shield: a ring in the hull colour with a light rim, between two faint bands. */
export function shieldViews(at: Vec2, radius: number, hull: string, variation: number, integrity: number, dim: number, time: number): EffectView[] {
  if (integrity <= 0) return [];
  const pulse = Math.sin(time * 5);
  const width = shieldWidth(integrity, variation);
  const light = integrity * dim;
  const ring = (offset: number, line: number, color: string, opacity: number): EffectView =>
    ({ shape: 'ring', color, at, width: 2 * (radius + offset), line, opacity, scale: 1 + pulse * 0.02 });
  return [
    ring(width * 1.1, width * 1.2, hull, light * (0.22 + pulse * 0.06)),
    ring(-width * 1.1, width * 1.2, hull, light * (0.14 + pulse * 0.04)),
    ring(0, width, hull, light),
    ring(0, Math.max(1, width * 0.4), SHIELD_RIM, light),
  ];
}

/** Two jets ahead of the ship while it brakes. */
export function brakeViews(at: Vec2, facing: number, braking: number, size: number, time: number): EffectView[] {
  if (braking <= 0) return [];
  const flicker = 0.88 + 0.12 * Math.sin(time * 60);
  const reach = size * JET_REACH * (0.5 + 0.5 * Math.min(1, braking / 0.8)) * flicker;
  const ahead = { x: Math.cos(facing), y: Math.sin(facing) };
  return [-1, 1].flatMap((side) => [
    { color: JET_OUTER, length: reach, height: size * 0.12 },
    { color: JET_INNER, length: reach * 0.6, height: size * 0.06 },
  ].map(({ color, length, height }): EffectView => {
    const along = size * JET_AT.ahead + length / 2;
    const across = side * size * JET_AT.side;
    return {
      shape: 'jet',
      color,
      at: { x: at.x + ahead.x * along - ahead.y * across, y: at.y + ahead.y * along + ahead.x * across },
      width: length,
      height,
      angle: facing,
    };
  }));
}

/** The sparks behind the ship. */
export const sparkViews = (exhaust: Exhaust): EffectView[] =>
  exhaust.particles.map((spark) => {
    const heat = spark.life / spark.max;
    return { shape: 'disc', color: flameColor(heat), at: spark, width: 10, scale: (spark.size * (0.5 + 0.5 * heat)) / 6, opacity: Math.min(1, heat * 1.4) };
  });

/** Star Power: two discs of light, turning rays and three sparks in orbit. */
export function starPowerViews(at: Vec2, left: number, size: number, f: Pick<DrawFrame, 'time' | 'reducedMotion'>): EffectView[] {
  const time = f.reducedMotion ? 0 : f.time;
  const dim = warnOff(left, f.time) ? 0.45 : 1;
  const pulse = 1 + Math.sin(time * 7) * 0.1;
  const orbit = size * 0.96;
  return [
    { shape: 'rays', color: '#96d7ff', at, width: size * 3.25, angle: time * 1.6, scale: pulse, opacity: 0.5 * dim },
    { shape: 'disc', color: '#1e90ff', at, width: size * 2.17, scale: pulse, opacity: 0.4 * dim },
    { shape: 'disc', color: '#7fd4ff', at, width: size * 1.5, scale: pulse, opacity: 0.45 * dim },
    ...[0, 1, 2].map((i): EffectView => {
      const angle = (i * Math.PI * 2) / 3 - time * 4;
      return { shape: 'disc', color: '#ffffff', at: { x: at.x + Math.cos(angle) * orbit, y: at.y + Math.sin(angle) * orbit }, width: size / 8, opacity: dim };
    }),
  ];
}

/** The shapes under the ship and those over it. */
export function shipEffects(f: DrawFrame, world: World, look: ShipLook, exhaust: Exhaust): { readonly under: EffectView[]; readonly over: EffectView[] } {
  const pl = world.player;
  if (pl.lives <= 0) return { under: [], over: [] };
  const { player, powerups } = world.config.rules;
  const at = f.at(pl);
  const time = f.reducedMotion ? 0 : f.time;
  const under: EffectView[] = [];
  const over: EffectView[] = [];
  if (pl.starPower > 0) {
    under.push(...starPowerViews(at, pl.starPower, player.size, f));
    if (starPowerBurns(world)) under.push({ shape: 'ring', color: '#96d7ff', at, width: 2 * starPowerStats(world).auraRadius, line: 2, opacity: 0.8 });
  } else if (pl.glow > 0) {
    for (const width of [player.size * 1.5, player.size]) under.push({ shape: 'disc', color: '#ffffff', at, width, opacity: 0.2 });
  }
  under.push(...sparkViews(exhaust));
  if (!isBlinking(world, f.time)) over.push(...brakeViews(at, pl.facing, pl.braking, player.size, time));
  const shield = shipLayers(world, look, 'modern').find((layer) => layer.id === 'shield');
  if (shield?.visible === true) {
    const power = world.powers.shield;
    const dim = power.status === 'active' && warnOff(power.remaining, f.time) ? 0.4 : 1;
    over.push(...shieldViews(at, powerups.shield.radius, shield.tint ?? SHIELD_RIM, shield.variation, shieldIntegrity(pl), dim, time));
  }
  return { under, over };
}
