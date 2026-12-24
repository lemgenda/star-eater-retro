/**
 * Waves of an Endless level (spec 13.2): the next wave comes when every enemy
 * of the last one is destroyed and the pause after it is over. During the
 * pause supplies appear, each kind only while it helps.
 */
import { spawnCollectable } from '../collectables/collectable-effects.ts';
import { stillHelps } from '../collectables/spawn-rules.ts';
import { queuePopulation } from '../enemies/director.ts';
import { endlessPopulation } from '../progression/level-planner.ts';
import { safePoint } from '../world/arena.ts';
import type { System, World } from '../world/types.ts';

function dropSupplies(world: World): void {
  const rules = world.config.rules;
  const keepouts = [{ pos: world.player.pos, radius: rules.spawnSafety.goldStar }];
  for (const kind of world.config.endless.missions.recharge.supplies) {
    // A supply is a gift of the pause: the spawn table's clocks run on.
    if (stillHelps(world, kind)) spawnCollectable(world, kind, safePoint(rules, world.rng, keepouts), { resetsClock: false });
  }
}

function startWave(world: World, size: number): void {
  world.run.plan = { ...world.run.plan, population: endlessPopulation(world.config, world.rng, size) };
  queuePopulation(world);
  world.events.enqueue('wave:started', { wave: world.run.progress + 1 });
}

const waveBeaten = (world: World): boolean => world.director.queue.length === 0 && world.enemies.every((e) => e.dead);

export const waveSystem: System = {
  id: 'waves',
  update(world, dt) {
    const run = world.run;
    const mission = run.plan.mission;
    if (mission?.id !== 'waves' || world.flow.phase !== 'active') return;
    const { seconds, supplyEvery } = world.config.endless.missions.recharge;
    if (run.recharge > 0) {
      const before = Math.ceil(run.recharge / supplyEvery);
      run.recharge = Math.max(0, run.recharge - dt);
      if (run.recharge <= 0) startWave(world, mission.size);
      else if (Math.ceil(run.recharge / supplyEvery) < before) dropSupplies(world);
      return;
    }
    if (!waveBeaten(world)) return;
    run.progress += 1;
    if (run.progress >= mission.goal) return;
    run.recharge = seconds;
    dropSupplies(world);
    world.events.enqueue('wave:cleared', { wave: run.progress, goal: mission.goal, seconds });
  },
};
