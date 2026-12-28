import { describe, expect, it } from 'vitest';
import { THREAT_SHARES } from '../../js/modules/config/difficulty-schema.ts';
import { buildConfig, bundledRawConfig, enemyDef } from '../../js/modules/config/game-config.ts';
import { attackDamage, bossThreat, enemyThreat } from '../../js/modules/endless/threat.ts';
import { config } from '../helpers/world.ts';

const total = (id: Parameters<typeof enemyDef>[1]): number => enemyThreat(config(), enemyDef(config(), id)).total;

describe('threat of enemies and bosses', () => {
  it('keeps every share between 0 and 1', () => {
    const threats = [
      ...config().enemiesByIndex.map((e) => enemyThreat(config(), e)),
      ...config().bossOrder.map((b) => bossThreat(config(), b)),
    ];
    for (const { shares } of threats) {
      for (const id of THREAT_SHARES) {
        expect(shares[id]).toBeGreaterThanOrEqual(0);
        expect(shares[id]).toBeLessThanOrEqual(1);
      }
    }
  });

  it.each(['rammer', 'shooter', 'beamShooter', 'destroyer'] as const)('rises from teal to pink for a %s', (kind) => {
    const row = [total(`${kind}.teal`), total(`${kind}.silver`), total(`${kind}.blue`), total(`${kind}.pink`)];
    expect(row).toEqual([...row].sort((a, b) => a - b));
    expect(new Set(row).size).toBe(4);
  });

  it('counts a pink rammer as more dangerous than a teal destroyer', () => {
    expect(total('rammer.pink')).toBeGreaterThan(total('destroyer.teal'));
  });

  it('puts every boss above every enemy, with the Cosmic Horror on top', () => {
    const enemies = config().enemiesByIndex.map((e) => enemyThreat(config(), e).total);
    const bosses = config().bossOrder.map((b) => bossThreat(config(), b).total);
    expect(Math.min(...bosses)).toBeGreaterThan(Math.max(...enemies));
    expect(Math.max(...bosses)).toBe(bosses.at(-1));
  });

  it('reads the damage of an attack from its cycle', () => {
    // Five shots of 10 in 0.4 s windup and 1.8 s cooldown.
    expect(attackDamage(config(), enemyDef(config(), 'shooter.pink').attack)).toBeCloseTo(50 / 2.2);
  });

  it('follows the weights and the factor of the kind', () => {
    const raw = structuredClone(bundledRawConfig()) as { difficulty: { threat: { weights: Record<string, number>; kinds: Record<string, number> } } } & ReturnType<typeof bundledRawConfig>;
    raw.difficulty.threat.weights = { hull: 0, damage: 0, pace: 0, cunning: 1, powers: 0 };
    raw.difficulty.threat.kinds['ram'] = 2;
    const changed = buildConfig(raw);
    expect(enemyThreat(changed, enemyDef(changed, 'rammer.pink')).total).toBeCloseTo(2);
    expect(enemyThreat(changed, enemyDef(changed, 'rammer.teal')).total).toBe(0);
  });

  it('refuses a share above 1 and an unknown boss', () => {
    const raw = structuredClone(bundledRawConfig()) as { difficulty: { threat: { aim: Record<string, number>; bosses: Record<string, unknown> } } } & ReturnType<typeof bundledRawConfig>;
    raw.difficulty.threat.aim['lead'] = 1.5;
    raw.difficulty.threat.bosses['nobody'] = raw.difficulty.threat.bosses['theMachine'];
    expect(() => buildConfig(raw)).toThrow(/difficulty\.json/u);
  });
});
