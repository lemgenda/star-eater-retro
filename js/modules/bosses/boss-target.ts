/**
 * The target mark on a pair of mini bosses (spec 11.6): only the marked one
 * takes damage. The mark is drawn anew every few seconds, so it may stay, and
 * the next one is known a moment before.
 */
import type { BossState, System, World } from '../world/types.ts';

const living = (world: World): BossState[] => world.bosses.filter((b) => !b.dead && b.hp > 0);

/** Whether damage reaches this boss now. */
export const isTarget = (world: World, boss: BossState): boolean => world.target === null || world.target.boss === boss.id;

/** The boss a bomb hits. */
export const bombTarget = (world: World): BossState | undefined => living(world).find((b) => isTarget(world, b));

/** Mark one of a pair; a single boss needs no mark. */
export function markTarget(world: World): void {
  const marked = living(world).filter((b) => b.skill !== null);
  world.target = marked.length < 2 ? null : { boss: world.rng.pick(marked).id, next: null, timer: world.config.miniBosses.target.every };
}

export const bossTargetSystem: System = {
  id: 'boss-target',
  update(world, dt) {
    const target = world.target;
    if (target === null || world.flow.phase !== 'bossFight') return;
    const bosses = living(world);
    const [only] = bosses;
    if (only === undefined) return;
    if (bosses.length === 1) {
      world.target = { boss: only.id, next: null, timer: Infinity };
      return;
    }
    const { every, warning } = world.config.miniBosses.target;
    target.timer -= dt;
    if (target.timer <= warning) target.next ??= world.rng.pick(bosses).id;
    if (target.timer > 0) return;
    target.boss = target.next ?? target.boss;
    target.next = null;
    target.timer += every;
    world.events.enqueue('boss:targeted', { id: target.boss });
  },
};
