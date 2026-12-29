/** What Modern shows of the fire in the page: shots as pictures, beams as lines (`modern-object-layer.ts`). */
import { drawnWeapons, fliesSanta, type ShipLook } from '../accounts/ship-look.ts';
import { beamSegments } from '../weapons/nose-beam.ts';
import type { World } from '../world/types.ts';
import { enemyBeamStrokes } from './beam-strokes.ts';
import { enemyFireColour, PROJECTILE_COLORS } from './enemy-fire-colours.ts';
import { BeamSweep } from './fire-presenter.ts';
import type { ObjectView } from './modern-object-view.ts';
import { GIFT_SIZE, SHOT_BODY } from './player-fire-art.ts';
import type { DrawFrame } from './presenter.ts';
import { iconPlace, projectileIcon } from './projectile-icons.ts';
import { playerBeamStrokes, type Stroke, WEAPON_COLOUR } from './ship-module-painter.ts';
import { blasterOf, wingmanColour, wingmanLasers } from './wingman-look.ts';

/** Enemy shots, then those of the player and the wingmen. */
export function shotViews(f: DrawFrame, world: World, look: ShipLook): ObjectView[] {
  const santa = fliesSanta(look, 'modern');
  const weapons = drawnWeapons(look, 'modern');
  const enemy = world.projectiles.filter((shot) => !shot.dead).map((shot): ObjectView => {
    const icon = projectileIcon(shot);
    const base = { key: `shot-${String(shot.id)}`, at: f.at(shot), depth: 'fire' as const };
    const color = enemyFireColour(PROJECTILE_COLORS[shot.kind], santa);
    if (icon === null) return { ...base, sprite: 'projectile-burst', color, size: shot.radius * 2.4, angle: 0 };
    // The skull has a colour of its own.
    return { ...base, sprite: icon, color: icon === 'shot-skull' ? null : color, ...iconPlace(icon, shot.radius, Math.atan2(shot.vel.y, shot.vel.x)) };
  });
  const own = world.playerShots.filter((shot) => !shot.dead).map((shot): ObjectView => {
    const base = { key: `own-${String(shot.id)}`, at: shot.pos, depth: 'fire' as const };
    const blaster = blasterOf(world, shot, weapons);
    if (blaster.effect === 'present') return { ...base, sprite: 'gift', color: null, size: GIFT_SIZE, angle: 0 };
    return {
      ...base, sprite: 'shot-player', color: blaster.colour ?? WEAPON_COLOUR.blaster,
      ...iconPlace('shot-player', SHOT_BODY, Math.atan2(shot.vel.y, shot.vel.x)),
    };
  });
  return [...enemy, ...own];
}

/** The beams of the enemies, which lie under every object. */
export const enemyBeams = (world: World, look: ShipLook): Stroke[] =>
  world.beams.flatMap((beam) => enemyBeamStrokes(beam, fliesSanta(look, 'modern')));

/** The beams of the player and the wingmen, which lie over the objects. */
export class PlayerBeams {
  readonly #sweep = new BeamSweep();

  strokes(f: DrawFrame, world: World, look: ShipLook): Stroke[] {
    const segments = beamSegments(world, f.reducedMotion);
    const looks = this.#sweep.looks(segments.length, drawnWeapons(look, 'modern').beams);
    return [
      ...segments.flatMap((segment, index) => playerBeamStrokes(segment, looks[index]?.colour ?? null)),
      ...wingmanLasers(world).flatMap(({ role, segment }) => playerBeamStrokes(segment, wingmanColour(role))),
    ];
  }
}
