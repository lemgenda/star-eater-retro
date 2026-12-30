import { describe, expect, it } from 'vitest';
import { usesForRank } from '../../js/modules/mastery/mastery-curve.ts';
import { ionPulseStats } from '../../js/modules/powerups/power-stats.ts';
import { beamStats, blasterStats, wingBeamStats } from '../../js/modules/weapons/weapon-stats.ts';
import type { World } from '../../js/modules/world/types.ts';
import { beamNumbers, beamTrackRanks, blasterNumbers, pulseNumbers } from '../../sandbox/weapon-numbers.ts';
import { SLIDERS } from '../helpers/sandbox.ts';
import { config, newWorld } from '../helpers/world.ts';

/** A Survival world with every counter far beyond its last milestone, or untouched. */
function survival(uses: number): World {
  const world = newWorld({ mode: 'endless' });
  Object.assign(world.run.mastery.counters, { blasterShots: uses, beamEnergy: uses, ionPulses: uses });
  return world;
}

describe('weapon numbers of the sandbox', () => {
  it.each([['start', 0], ['best', 1e9]] as const)('are those of the game at the %s step', (step, uses) => {
    const world = survival(uses);
    const sliders = SLIDERS[step];
    const shot = blasterStats(world);
    expect(blasterNumbers(sliders)).toMatchObject({ speed: shot.bulletSpeed, range: shot.range, damage: shot.damage, interval: shot.fireInterval });
    const { width, range, reachSpeed, damagePerSecond } = uses === 0 ? beamStats(world) : wingBeamStats(world);
    expect(beamNumbers(sliders)).toEqual({ width, range, reachSpeed, damagePerSecond, dual: uses > 0 });
    const pulse = ionPulseStats(world);
    const shown = pulseNumbers(sliders, false);
    expect(shown.damage).toBe(pulse.damage);
    expect(shown.push).toBeCloseTo(pulse.push);
    expect(shown.radius / shown.speed).toBeCloseTo(pulse.expandTime);
  });

  it('puts a middle step where its rank begins', () => {
    const { arsenal } = config();
    const uses = usesForRank(arsenal.noseBeam.stats.width, SLIDERS.middle.beamWidth, arsenal.masteryRanks, arsenal.masteryRankExponent);
    expect(beamNumbers(SLIDERS.middle).width).toBeCloseTo(beamStats(survival(uses)).width);
  });

  it.each([
    [1, { energyUse: 1, cooldown: 1, overheatChance: 1, duration: 1 }],
    [5, { energyUse: 8, cooldown: 6, overheatChance: 7, duration: 6 }],
    [10, { energyUse: 10, cooldown: 10, overheatChance: 10, duration: 10 }],
  ])('ranks every part of the beam by the energy that damage step %i takes', (beamDmg, ranks) => {
    expect(beamTrackRanks({ ...SLIDERS.start, beamDmg, beamWidth: 3 })).toEqual({ damagePerSecond: beamDmg, width: 3, range: 1, reachSpeed: 1, ...ranks });
  });

  it('adds the barrels at the ranks of the game', () => {
    const at = (projDmg: number) => blasterNumbers({ ...SLIDERS.start, projDmg });
    expect([at(2).wings, at(3).wings, at(9).thirdNose, at(10).thirdNose]).toEqual([false, true, false, true]);
  });
});
