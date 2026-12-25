import type { WeaponSliders } from '../../sandbox/weapon-numbers.ts';

const all = (step: number): WeaponSliders => ({
  projDmg: step, projRate: step, projRange: step, projSpeed: step,
  beamDmg: step, beamWidth: step, beamReach: step, beamSpeed: step,
  ionRadius: step, ionSpeed: step, ionPower: step, ionCool: step,
});

/** The upgrade sliders of the sandbox, all at one step. */
export const SLIDERS = { start: all(1), middle: all(5), best: all(10) } as const;
