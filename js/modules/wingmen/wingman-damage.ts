/** What hits a wingman: the same fire that hits the player, through shield and hull. */
import { shapeHits } from '../combat/shape-hits.ts';
import { resolveDamage, isDestroyed } from '../combat/health-pool.ts';
import { hitProjectile } from '../combat/projectile-hit.ts';
import { beamEnd, isBeamLive, isHazardLive } from '../combat/spawn.ts';
import { distPointSegment, distance } from '../core/vec2.ts';
import { hitDamage, projectileDamageKind } from '../endless/endless-damage.ts';
import { isEnemyHarmful } from '../enemies/enemy-system.ts';
import type { ProjectileState, WingmanState, World } from '../world/types.ts';

function hurt(world: World, w: WingmanState, amount: number, scale = 1): void {
  if (w.dead) return;
  const { shieldLost, hullLost } = resolveDamage(w.health, amount, { shieldActive: true, absorption: 0, repair: 0, armour: 0, scale });
  w.tally.lost += (shieldLost + hullLost) / (w.health.shieldMax + w.health.hullMax);
  if (!isDestroyed(w.health)) return;
  w.dead = true;
  world.events.enqueue('wingman:destroyed', { role: w.role, pos: { ...w.pos } });
}

/** Whether the shot would have passed through the player's shield. */
function boundForPlayer(world: World, shot: ProjectileState): boolean {
  const { pos } = world.player;
  const end = { x: shot.pos.x + shot.vel.x * shot.life, y: shot.pos.y + shot.vel.y * shot.life };
  return distPointSegment(pos, shot.pos, end) <= world.config.rules.powerups.shield.radius + shot.radius;
}

export function takeHits(world: World, w: WingmanState, dt: number): void {
  const bare = world.config.rules.player.hurtRadius;
  // With a shield up the bubble catches the shots, so a Sentinel really covers the player.
  const radius = w.health.shield > 0 ? world.config.rules.powerups.shield.radius : bare;
  for (const shot of world.projectiles) {
    if (shot.dead || distPointSegment(w.pos, shot.prev, shot.pos) > radius + shot.radius) continue;
    if (boundForPlayer(world, shot)) w.tally.blocked += 1;
    hitProjectile(world, shot);
    hurt(world, w, hitDamage(world, projectileDamageKind(shot), 0));
  }
  w.health.contactGrace = Math.max(0, w.health.contactGrace - dt);
  if (w.health.contactGrace === 0) {
    const rammed = world.enemies.some((e) => isEnemyHarmful(world, e) && distance(e.pos, w.pos) <= bare + e.def.size * 0.4);
    const boss = world.bosses.some((b) => !b.dead && b.move.fade <= 0 && distance(b.pos, w.pos) <= bare + b.def.size * 0.4);
    if (rammed || boss) {
      w.health.contactGrace = world.config.endless.damage.contactGrace;
      hurt(world, w, hitDamage(world, boss ? 'bossContact' : 'contact', 0));
    }
  }
  const burning = world.beams.some((b) => !b.dead && isBeamLive(b) && distPointSegment(w.pos, b.origin, beamEnd(b)) <= b.hitWidth / 2 + bare) ||
    world.hazards.some((h) => !h.dead && h.kind !== 'blackHole' && isHazardLive(h) && shapeHits(h.shape, w.pos.x, w.pos.y, bare));
  if (burning) hurt(world, w, hitDamage(world, 'beam', dt), dt);
}
