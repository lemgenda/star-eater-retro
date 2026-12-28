/** Projectile, beam and hazard motion and lifetimes (spec Section 10). */
import { DEG, turnToward } from '../core/math.ts';
import { fromAngle } from '../core/vec2.ts';
import { insideArena } from '../world/arena.ts';
import type { BeamState, HazardState, ProjectileState, System, World } from '../world/types.ts';
import { spawnProjectile } from './spawn.ts';

const MISSILE_TURN_FALLBACK = 90 * DEG;

function updateProjectile(world: World, proj: ProjectileState, dt: number): void {
  proj.prev = { ...proj.pos };
  if (world.freeze > 0) return;
  proj.age += dt;
  proj.life -= dt;
  if (proj.kind === 'missile') {
    const speed = Math.hypot(proj.vel.x, proj.vel.y);
    const current = Math.atan2(proj.vel.y, proj.vel.x);
    const desired = Math.atan2(world.player.pos.y - proj.pos.y, world.player.pos.x - proj.pos.x);
    const rate = proj.turnRate > 0 ? proj.turnRate : MISSILE_TURN_FALLBACK;
    proj.vel = fromAngle(turnToward(current, desired, rate * dt), speed);
  }
  proj.pos = { x: proj.pos.x + proj.vel.x * dt, y: proj.pos.y + proj.vel.y * dt };
  if (proj.kind === 'bigMeteor' && proj.splitCount > 0 && proj.age >= proj.splitAfter) {
    world.events.enqueue('danger:struck', { kind: 'bigMeteor' });
    proj.dead = true;
    const base = Math.atan2(proj.vel.y, proj.vel.x);
    for (let i = 0; i < proj.splitCount; i++) {
      spawnProjectile(world, {
        kind: 'meteor',
        pos: proj.pos,
        angle: base + (i - (proj.splitCount - 1) / 2) * ((2 * Math.PI) / proj.splitCount),
        speed: proj.splitSpeed,
        fromBoss: true,
      });
    }
    return;
  }
  const explodesOnWalls = proj.kind === 'missile' || proj.kind === 'bigMeteor';
  const pad = explodesOnWalls ? -proj.radius : proj.radius * 2;
  if (proj.life <= 0 || !insideArena(world.config.rules, proj.pos, pad)) proj.dead = true;
}

function ownerPosition(world: World, beam: BeamState): { x: number; y: number } | null {
  if (beam.ownerIsBoss) {
    const boss = world.bosses.find((b) => b.id === beam.owner && !b.dead);
    return boss === undefined ? null : boss.pos;
  }
  const enemy = world.enemies.find((e) => e.id === beam.owner && !e.dead);
  return enemy === undefined ? null : enemy.pos;
}

function updateBeam(world: World, beam: BeamState, dt: number): void {
  beam.prevOrigin = { ...beam.origin };
  beam.prevAngle = beam.angle;
  beam.prevAge = beam.age;
  const owner = ownerPosition(world, beam);
  if (owner === null) {
    beam.dead = true;
    return;
  }
  beam.origin = { ...owner };
  const slow = beam.ownerIsBoss && world.bossSlow > 0 ? world.config.rules.powerups.freeze.bossSlow : 1;
  beam.age += dt * slow;
  const activeTime = beam.age - beam.telegraph;
  if (activeTime >= 0 && beam.prevAge < beam.telegraph) world.events.enqueue('danger:struck', { kind: beam.kind });
  // Boss tracking beams also aim during their telegraph, at the same turn
  // rate: a snap aim would put the ray on the ship the frame it goes live,
  // a hit no player can dodge (spec 15, F3: the ray must be outrun).
  const aiming = activeTime >= 0 || (beam.spin === 0 && beam.ownerIsBoss);
  if (aiming && beam.trackRate > 0) {
    const desired = Math.atan2(world.player.pos.y - beam.origin.y, world.player.pos.x - beam.origin.x);
    beam.angle = turnToward(beam.angle, desired, beam.trackRate * dt * slow);
  }
  if (activeTime >= 0) {
    if (beam.sweep > 0) beam.angle = beam.baseAngle + beam.sweep * Math.min(1, activeTime / beam.active);
    if (beam.spin !== 0) beam.angle += beam.spin * dt * slow;
  }
  // Keep the final partial active tick available to collision resolution.
  // The next update marks the beam dead once the whole prior tick was expired.
  if (beam.prevAge >= beam.telegraph + beam.active) beam.dead = true;
}

function updateHazard(world: World, hazard: HazardState, dt: number): void {
  hazard.prevShape = { ...hazard.shape };
  hazard.prevAge = hazard.age;
  const slow = world.bossSlow > 0 ? world.config.rules.powerups.freeze.bossSlow : 1;
  hazard.age += dt * slow;
  if (hazard.age >= hazard.telegraph && hazard.prevAge < hazard.telegraph) world.events.enqueue('danger:struck', { kind: hazard.kind });
  const sh = hazard.shape;
  if (hazard.kind === 'orbital' && sh.type === 'rect' && hazard.age < hazard.track) {
    sh.x = world.player.pos.x - sh.w / 2;
  }
  if (hazard.kind === 'sweep' && sh.type === 'band' && hazard.age >= hazard.telegraph) {
    sh.y += hazard.speed * dt * slow;
    // Keep the first off-screen tick available to collision resolution: the
    // sweep may have crossed the player before leaving the arena. Retire it
    // only after its previous and current shapes are both beyond the boundary.
    const wasOutside = hazard.prevShape.type === 'band' &&
      hazard.prevShape.y - hazard.prevShape.h > world.config.rules.arena.height;
    if (wasOutside && sh.y - sh.h > world.config.rules.arena.height) hazard.dead = true;
  }
  if (hazard.kind === 'blackHole' && sh.type === 'circle' && hazard.age >= hazard.telegraph) {
    const dx = sh.x - world.player.pos.x;
    const dy = sh.y - world.player.pos.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1 && dist < sh.r) {
      const strength = hazard.pull * (1 - dist / sh.r);
      world.player.pos = {
        x: world.player.pos.x + (dx / dist) * strength * dt * slow,
        y: world.player.pos.y + (dy / dist) * strength * dt * slow,
      };
    }
  }
  // Keep the final partial active tick available to collision resolution.
  if (hazard.prevAge >= hazard.telegraph + hazard.active) hazard.dead = true;
}

export const projectileSystem: System = {
  id: 'projectiles',
  update(world, dt) {
    // Snapshot before updating: projectiles spawned by a split start moving on the next tick.
    for (const proj of [...world.projectiles]) if (!proj.dead) updateProjectile(world, proj, dt);
    for (const beam of world.beams) if (!beam.dead) updateBeam(world, beam, dt);
    for (const hazard of world.hazards) if (!hazard.dead) updateHazard(world, hazard, dt);
  },
};
