/** Factories for projectiles, beams and hazards. */
import { logger } from '../core/logger.ts';
import { fromAngle, type Vec2 } from '../core/vec2.ts';
import { allocateId } from '../world/world.ts';
import type {
  BeamKind,
  BeamState,
  HazardKind,
  HazardShape,
  HazardState,
  ProjectileKind,
  ProjectileState,
  World,
} from '../world/types.ts';

export interface ProjectileSpec {
  kind: ProjectileKind;
  pos: Vec2;
  angle: number;
  speed: number;
  fromBoss: boolean;
  skin?: string;
  life?: number;
  turnRate?: number;
  split?: { after: number; count: number; speed: number };
}

const DEFAULT_LIFE = 8;

function projectileRadius(world: World, kind: ProjectileKind): number {
  const p = world.config.rules.projectiles;
  return {
    burst: p.burstRadius,
    meteor: p.meteorRadius,
    bigMeteor: p.bigMeteorRadius,
    skull: p.skullRadius,
    missile: p.missileRadius,
  }[kind];
}

export function spawnProjectile(world: World, spec: ProjectileSpec): ProjectileState | null {
  const cap = world.config.rules.director.enemyProjectileCap;
  if (world.projectiles.length >= cap) {
    logger.warning('projectile.capReached', { cap, tick: world.tick });
    world.events.enqueue('design:warning', { message: `Enemy projectile cap ${cap} reached` });
    return null;
  }
  const proj: ProjectileState = {
    id: allocateId(world),
    kind: spec.kind,
    radius: projectileRadius(world, spec.kind),
    fromBoss: spec.fromBoss,
    skin: spec.skin ?? null,
    pos: { ...spec.pos },
    prev: { ...spec.pos },
    vel: fromAngle(spec.angle, spec.speed),
    life: spec.life ?? DEFAULT_LIFE,
    age: 0,
    turnRate: spec.turnRate ?? 0,
    splitAfter: spec.split?.after ?? 0,
    splitCount: spec.split?.count ?? 0,
    splitSpeed: spec.split?.speed ?? 0,
    dead: false,
  };
  world.projectiles.push(proj);
  return proj;
}

export interface BeamSpec {
  kind: BeamKind;
  owner: number;
  ownerIsBoss: boolean;
  skin?: string;
  origin: Vec2;
  angle: number;
  length: number;
  width: number;
  hitWidth: number;
  telegraph: number;
  active: number;
  trackRate?: number;
  sweep?: number;
  spin?: number;
}

export function spawnBeam(world: World, spec: BeamSpec): BeamState {
  const beam: BeamState = {
    id: allocateId(world),
    kind: spec.kind,
    owner: spec.owner,
    ownerIsBoss: spec.ownerIsBoss,
    skin: spec.skin ?? null,
    origin: { ...spec.origin },
    prevOrigin: { ...spec.origin },
    angle: spec.angle,
    prevAngle: spec.angle,
    baseAngle: spec.angle,
    length: spec.length,
    width: spec.width,
    hitWidth: spec.hitWidth,
    telegraph: spec.telegraph,
    active: spec.active,
    age: 0,
    prevAge: 0,
    trackRate: spec.trackRate ?? 0,
    sweep: spec.sweep ?? 0,
    spin: spec.spin ?? 0,
    dead: false,
  };
  world.beams.push(beam);
  return beam;
}

export interface HazardSpec {
  kind: HazardKind;
  owner: number;
  shape: HazardShape;
  telegraph: number;
  active: number;
  speed?: number;
  pull?: number;
  track?: number;
}

export function spawnHazard(world: World, spec: HazardSpec): HazardState {
  const hazard: HazardState = {
    id: allocateId(world),
    kind: spec.kind,
    owner: spec.owner,
    shape: { ...spec.shape },
    prevShape: { ...spec.shape },
    telegraph: spec.telegraph,
    active: spec.active,
    age: 0,
    prevAge: 0,
    speed: spec.speed ?? 0,
    pull: spec.pull ?? 0,
    track: spec.track ?? 0,
    dead: false,
  };
  world.hazards.push(hazard);
  return hazard;
}

export const beamEnd = (beam: BeamState): Vec2 => ({
  x: beam.origin.x + Math.cos(beam.angle) * beam.length,
  y: beam.origin.y + Math.sin(beam.angle) * beam.length,
});

export const isHazardLive = (h: HazardState): boolean => h.age >= h.telegraph && h.age < h.telegraph + h.active;

export const isBeamLive = (b: BeamState): boolean => b.age >= b.telegraph && b.age < b.telegraph + b.active;
