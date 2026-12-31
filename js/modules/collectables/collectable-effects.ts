/** The shared collectable factory and `collect`; effects live in pickup-effects.ts. */
import type { CollectableKind } from '../config/schemas.ts';
import type { Vec2 } from '../core/vec2.ts';
import { componentOf, isMaxed } from '../endless/components.ts';
import { addScore, paid, registerComboPickup } from '../progression/scoring.ts';
import { clampToArena } from '../world/arena.ts';
import { allocateId } from '../world/world.ts';
import { PICKUP_EFFECTS } from './pickup-effects.ts';
import { markAppeared } from './spawn-clock.ts';
import type { CollectableState, World } from '../world/types.ts';

export function spawnCollectable(
  world: World,
  kind: CollectableKind,
  pos: Vec2,
  options: { life?: number; fadeIn?: number; resetsClock?: boolean } = {},
): CollectableState {
  const def = world.config.rules.collectables.kinds[kind];
  const clamped = clampToArena(world.config.rules, pos, def.radius).pos;
  const item: CollectableState = {
    id: allocateId(world),
    kind,
    pos: clamped,
    life: options.life ?? def.life,
    age: 0,
    fadeIn: options.fadeIn ?? 0,
    dead: false,
  };
  world.collectables.push(item);
  // A guaranteed drop (a boss's reward) leaves the spawn table clock alone.
  if (options.resetsClock !== false) markAppeared(world.run.spawnTable, kind);
  world.events.enqueue('collectable:spawned', { id: item.id, kind });
  return item;
}

/** An Endless component pickup whose component is already at its maximum has no effect: it is refused (spec 20.3). */
function refuses(world: World, kind: CollectableKind): boolean {
  if (world.run.mode !== 'endless') return false;
  const part = componentOf(world.config.endless, kind);
  return part !== undefined && isMaxed(world, part);
}

export const countOf = (world: World, kind: CollectableKind): number =>
  world.collectables.reduce((n, c) => n + (c.kind === kind && !c.dead ? 1 : 0), 0);

/** For the score of the player: an item the ship could use was picked up or left to vanish. */
export function judgePickup(world: World, kind: CollectableKind, outcome: 'picked' | 'missed'): void {
  if (refuses(world, kind) || PICKUP_EFFECTS[kind].useful?.(world) === false) return;
  world.run.pilot.log[outcome] += 1;
}

/** Apply the pickup effect and scoring; marks the item dead. `swept` marks a clear's sweep. */
export function collect(world: World, item: CollectableState, swept = false): void {
  if (item.dead) return;
  item.dead = true;
  // What a clear sweeps in was not flown for.
  if (!swept) judgePickup(world, item.kind, 'picked');
  if (refuses(world, item.kind)) {
    world.events.enqueue('collectable:refused', { kind: item.kind, pos: { ...item.pos } });
    return;
  }
  const effect = PICKUP_EFFECTS[item.kind];
  const base = effect.apply(world, item);
  const score = item.kind === 'present' ? base : paid(world, base);
  // Endless Mode has no star combo (design Section 5.4).
  const comboBonus = effect.combo && world.run.mode === 'campaign' ? registerComboPickup(world) : 0;
  addScore(world, score + comboBonus);
  world.events.enqueue('collectable:collected', {
    kind: item.kind,
    score: score + comboBonus,
    combo: world.run.combo,
    pos: { ...item.pos },
    swept,
  });
}
