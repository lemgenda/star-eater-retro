import { describe, expect, it } from 'vitest';
import type { GameConfig } from '../../js/modules/config/game-config.ts';
import { numbersOf, PublishedDifficulty, withNumbers } from '../../js/modules/config/published-difficulty.ts';
import { threatPoints } from '../../js/modules/endless/kill-points.ts';
import { groupThreat, levelBudget } from '../../js/modules/endless/threat-budget.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { advanceLevel } from '../../js/modules/progression/level-flow.ts';
import { startRun } from '../../js/modules/simulation/simulation.ts';
import type { World } from '../../js/modules/world/types.ts';
import { DIFFICULTY_KEYS, DIFFICULTY_LIMITS, difficultySettingsSchema } from '../../shared/difficulty-settings.ts';
import { difficultySettings } from '../helpers/difficulty-settings.ts';
import { FakeBackend } from '../helpers/fake-backend.ts';
import { config } from '../helpers/world.ts';

const own = { ...config().difficulty, active: true };
const active: GameConfig = { ...config(), difficulty: own };
const store = (): VersionedStorage => new VersionedStorage(new MemoryStore());
const survival = (): World => startRun(active, { seed: 4, mode: 'endless', assist: false });
const answering = (settings: unknown): FakeBackend => new FakeBackend().on('GET', '/difficulty', { settings });
const settled = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 0); });

describe('the published difficulty', () => {
  it('has the numbers of the file inside its limits, and puts new ones in their place', () => {
    expect(difficultySettingsSchema.safeParse(difficultySettings()).success).toBe(true);
    const numbers = { ...numbersOf(own), 'budget.limits.1': 80, 'reinforcements.extra.1': 0.5, 'threat.weights.hull': 1.4 };
    const changed = withNumbers(own, numbers);
    expect([changed.budget.limits, changed.reinforcements.extra[1], changed.threat.weights.hull]).toEqual([[8, 80], 0.5, 1.4]);
    expect(changed.threat.bosses).toEqual(own.threat.bosses);
    expect(numbersOf(changed)).toEqual(numbers);
    expect(own.budget.limits).toEqual([8, 60]);
  });

  it('reads settings from before pickups counted, which then do not count', () => {
    const { 'pilot.weights.pickups': pickups, ...numbers } = difficultySettings().numbers;
    expect(pickups).toBeGreaterThan(0);
    expect(difficultySettingsSchema.parse({ version: 1, numbers }).numbers['pilot.weights.pickups']).toBe(0);
  });

  it('reaches a run under way from its next level, never within one', async () => {
    const difficulty = new PublishedDifficulty({ own, transport: answering(difficultySettings({ 'budget.start': 20 })).api().transport, storage: store(), test: false });
    const world = survival();
    difficulty.attach(world);
    world.events.enqueue('level:cleared', { level: 76, bonus: 0, noHit: false });
    world.events.flush();
    await expect.poll(() => world.nextDifficulty?.budget.start).toBe(20);
    expect(world.config.difficulty.budget.start).toBe(own.budget.start);
    advanceLevel(world);
    expect(world.config.difficulty.budget.start).toBe(20);
    expect(world.nextDifficulty).toBeNull();
    expect(active.difficulty.budget.start).toBe(own.budget.start);
  });

  it('holds offline as last seen, and goes back to the file when the server has none', async () => {
    const storage = store();
    storage.write(STORAGE_KEYS.difficulty, { settings: difficultySettings({ 'budget.start': 9 }) });
    const offline = new PublishedDifficulty({ own, transport: new FakeBackend().fail('GET', '/difficulty', 'unavailable', 503).api().transport, storage, test: false });
    await offline.refresh();
    expect(offline.rules.budget.start).toBe(9);
    const none = new PublishedDifficulty({ own, transport: answering(null).api().transport, storage, test: false });
    await none.refresh();
    expect(none.rules).toBe(own);
  });

  it('asks the server nothing while the levels do not follow the player', async () => {
    const backend = answering(null);
    await new PublishedDifficulty({ own: { ...own, active: false }, transport: backend.api().transport, storage: store(), test: false }).refresh();
    expect(backend.sent('GET', '/difficulty')).toHaveLength(0);
  });

  it('plays settings under test only on the page of the test, switched on, and lets nothing published in', async () => {
    const storage = store();
    storage.write(STORAGE_KEYS.difficultyTest, difficultySettings({ 'budget.start': 12 }));
    const options = { own: { ...own, active: false }, transport: null, storage };
    expect(new PublishedDifficulty({ ...options, test: false }).tested).toBeNull();
    const difficulty = new PublishedDifficulty({ ...options, test: true });
    const { tested } = difficulty;
    if (tested === null) throw new Error('No settings under test');
    expect([tested.active, tested.budget.start]).toEqual([true, 12]);
    const world = startRun({ ...active, difficulty: tested }, { seed: 4, mode: 'endless', assist: false });
    difficulty.attach(world);
    world.events.enqueue('level:cleared', { level: 76, bonus: 0, noHit: false });
    world.events.flush();
    await settled();
    expect(world.nextDifficulty).toBeNull();
  });

  it('never lets an enemy pay more than the check of scores counts on, nor a level fail to plan', () => {
    const dearest = Math.max(...active.enemiesByIndex.map((e) => e.points));
    for (const end of ['min', 'max'] as const) {
      const numbers = { ...numbersOf(own), ...Object.fromEntries(DIFFICULTY_KEYS.filter((k) => end === 'max' || !k.includes('weights')).map((k) => [k, DIFFICULTY_LIMITS[k][end]])) };
      const changed: GameConfig = { ...active, difficulty: withNumbers(own, numbers) };
      for (const def of changed.enemiesByIndex) expect(threatPoints(changed, def)).toBeLessThanOrEqual(dearest);
      expect(levelBudget(changed, 1, 0.5)).toBeGreaterThan(0);
      expect(groupThreat(changed, changed.enemiesByIndex)).toBeGreaterThan(0);
      for (const level of [76, 90, 165, 300]) expect(startRun(changed, { seed: 2, mode: 'endless', assist: false, startLevel: level }).run.plan.level).toBe(level);
    }
  });
});
