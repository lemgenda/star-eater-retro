import { describe, expect, it } from 'vitest';
import { SOUND_IDS } from '../../js/modules/config/schemas.ts';
import { PATCHES } from '../../js/modules/audio/sfx/patches.ts';

describe('procedural sound design', () => {
  it('provides an original synthesis recipe for every registered sound event', () => {
    expect(Object.keys(PATCHES).sort()).toEqual([...SOUND_IDS].sort());
    for (const id of SOUND_IDS) {
      expect(PATCHES[id].length, id).toBeGreaterThan(0);
    }
  });

  it('uses layered and filtered recipes for the former recorded effects', () => {
    const formerlyRecorded = [
      'player-collect-star',
      'collectable-freeze',
      'player-powerup',
      'collectable-purple',
      'collectable-life',
      'collectable-bomb',
      'boss-hit',
      'player-hit',
      'player-die',
      'enemy-shoot',
      'enemy-laser',
      'enemy-die',
      'enemy-frozen',
      'power-up-shield',
      'power-up-ion-pulse',
      'power-up-radar',
      'boss-intro',
      'boss-laser-fire',
      'boss-meteor',
      'boss-spread-fire',
      'boss-summon',
      'boss-explode',
      'ui-game-over',
    ] as const;

    for (const id of formerlyRecorded) {
      expect(PATCHES[id].length, id).toBeGreaterThan(1);
      expect(PATCHES[id].some((patch) => patch.filter !== undefined), id).toBe(true);
    }
  });

  it('does not register the unused UI click recording as a game sound', () => {
    expect(SOUND_IDS).not.toContain('ui-click');
    expect('ui-click' in PATCHES).toBe(false);
  });
});
