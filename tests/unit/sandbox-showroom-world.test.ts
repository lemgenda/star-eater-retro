import { describe, expect, it } from 'vitest';
import type { BossAttackId } from '../../js/modules/config/schemas.ts';
import { attacksOf, choicesOf, SHOWN_BOSSES, SHOWN_ENEMIES, ShowroomWorld, type Phase } from '../../sandbox/showroom-world.ts';

const STEP = 1 / 60;
const PHASES: readonly Phase[] = [1, 2, 3];

/** Runs a show and tells which attacks began; those of enemies a boss calls in are not its own. */
function attacksIn(show: ShowroomWorld, seconds: number): Set<string> {
  const seen = new Set<string>();
  show.world.events.on('boss:attack', ({ attack }) => { seen.add(attack); });
  show.world.events.on('enemy:attackStarted', ({ kind }) => { if (show.act.kind === 'enemy') seen.add(kind); });
  for (let left = seconds; left > 0; left -= STEP) show.step(STEP);
  return seen;
}

const bossCases = SHOWN_BOSSES.flatMap(({ id }) => PHASES.map((phase) => ({ id, phase })));

describe('the showroom of the sandbox', () => {
  it.each(bossCases)('shows $id in phase $phase with each of its attacks alone, and stays in it', ({ id, phase }) => {
    for (const attack of attacksOf(id, phase)) {
      const show = new ShowroomWorld({ kind: 'boss', id, phase, attack, enraged: false });
      show.attackNow();
      expect(attacksIn(show, 14)).toEqual(new Set<BossAttackId>([attack]));
      expect(show.world.bosses.map((boss) => boss.phase)).toEqual([phase]);
      expect(show.world.flow.phase).toBe('bossFight');
    }
  });

  it.each(SHOWN_ENEMIES.map(({ id }) => id))('shows %s moving and attacking', (id) => {
    for (const attack of choicesOf(id)) {
      const show = new ShowroomWorld({ kind: 'enemy', id, count: 2, attack });
      expect(attacksIn(show, 30)).toEqual(new Set([attack]));
      expect(new Set(show.world.enemies.map((enemy) => enemy.def.id))).toEqual(new Set([id]));
      expect(show.world.flow.phase).toBe('active');
    }
    const calm = new ShowroomWorld({ kind: 'enemy', id, count: 1, attack: 'none' });
    expect(attacksIn(calm, 12).size).toBe(0);
    expect(calm.world.enemies).toHaveLength(1);
  });

  it('plays the change to a later phase as the game does', () => {
    const show = new ShowroomWorld({ kind: 'boss', id: 'skullReaper', phase: 3, attack: null, enraged: false });
    const phases: number[] = [];
    show.world.events.on('boss:phase', ({ phase }) => { phases.push(phase); });
    attacksIn(show, 1);
    expect(phases).toEqual([3]);
  });

  it('never ends: the ship is hit, but keeps flying', () => {
    const show = new ShowroomWorld({ kind: 'boss', id: 'cosmicHorror', phase: 3, attack: null, enraged: true });
    show.path = 'still';
    let hits = 0;
    show.world.events.on('player:hit', () => { hits += 1; });
    attacksIn(show, 90);
    expect(hits).toBeGreaterThan(0);
    expect(show.world.flow.phase).toBe('bossFight');
    expect(show.world.player.lives).toBeGreaterThan(0);
  });
});
