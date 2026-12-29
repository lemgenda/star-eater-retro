/**
 * What the AI model sees when it flies a wingman of Survival: the shapes of
 * `world-view.ts`, with the wingman in the place of the ship. The player and
 * the other wingmen are rows of their own kind, and never fall out of view.
 */
import type { WingmanState, World } from '../world/types.ts';
import { inPlay } from '../world/in-play.ts';
import { type AgentObservation, CROWD, Field, LEVELS, lookAround, LOOT, share, STATUS, statusOf, type StatusKey } from './world-view.ts';

/** Columns 4 and 5 of a friend. */
const FRIEND = [-1, -1] as const;

/** Shield and hull together, 0 to 1. */
const health = ({ shield, shieldMax, hull, hullMax }: WingmanState['health']): number => share(shield + hull, shieldMax + hullMax);

/** The state of the run, with the values of the ship itself told of the wingman. */
function wingmanStatus(world: World, w: WingmanState): number[] {
  const all = world.config.wingmen.roles[w.role].allWeapons && !w.retreating;
  const yes = (value: boolean): number => (value ? 1 : 0);
  const own: Partial<Record<StatusKey, number>> = {
    shieldReady: yes(!w.retreating),
    shieldActive: yes(w.health.shield > 0),
    ionReady: yes(all && w.ionCooldown === 0),
    starPower: 0,
    gun: yes(!w.retreating),
    beamReady: yes(all && w.overheated === 0 && w.energy > 0 && w.laser === null),
    beamFiring: yes(w.laser !== null),
    beamEnergy: w.energy,
    inPlay: yes(inPlay(world) && w.leaving === 0),
    warped: 0,
    combo: 0,
    lives: world.player.health === null ? 1 : share(world.player.health.hull, world.player.health.hullMax),
  };
  const run = statusOf(world);
  return STATUS.map((key, i) => own[key] ?? run[i] ?? 0);
}

export function extractWingmanObservation(world: World, w: WingmanState): AgentObservation {
  const { rules, wingmen } = world.config;
  const halfW = Math.max(1, rules.arena.width / 2);
  const halfH = Math.max(1, rules.arena.height / 2);
  const ego = [
    (w.pos.x - halfW) / halfW,
    (w.pos.y - halfH) / halfH,
    w.vel.x / halfW,
    w.vel.y / halfH,
    Math.cos(w.facing),
    Math.sin(w.facing),
    share(w.health.hull, w.health.hullMax),
    share(w.health.shield, w.health.shieldMax),
    Math.min(1, w.shotCooldown),
    w.retreating ? 1 : 0,
    Math.min(1, w.health.contactGrace),
    1,
    world.run.level / LEVELS,
    share(wingmen.roles[w.role].seconds - w.left, wingmen.roles[w.role].seconds),
    (world.enemies.length + world.bosses.length) / CROWD,
    world.collectables.length / LOOT,
  ];
  const field = new Field(w.pos, halfW, halfH);
  const { player } = world;
  field.friend(player.pos, player.vel, FRIEND, 1 + (player.health === null ? 1 : share(player.health.hull, player.health.hullMax)), player.health === null ? 0 : share(player.health.shield, player.health.shieldMax));
  for (const other of world.wingmen) if (other !== w && !other.dead) field.friend(other.pos, other.vel, FRIEND, health(other.health), 0);
  lookAround(world, field, w.pos, halfW);
  return { ego, ...field.nearest(), status: wingmanStatus(world, w) };
}
