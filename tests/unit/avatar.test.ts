import { describe, expect, it } from 'vitest';
import { AVATAR_SIZE, avatarOf } from '../../js/modules/accounts/avatar.ts';

describe('avatarOf', () => {
  it('draws the same avatar for the same seed', () => {
    expect(avatarOf(1234)).toEqual(avatarOf(1234));
    expect(avatarOf(1234)).not.toEqual(avatarOf(1235));
  });

  it('is an 8x8 mirrored grid with an empty top and bottom row', () => {
    for (const seed of [0, 1, 99, 0xffff_ffff]) {
      const { cells } = avatarOf(seed);
      expect(cells).toHaveLength(AVATAR_SIZE);
      for (const row of cells) {
        expect(row).toHaveLength(AVATAR_SIZE);
        expect(row).toEqual(row.toReversed());
      }
      expect(cells[0]?.some(Boolean)).toBe(false);
      expect(cells[AVATAR_SIZE - 1]?.some(Boolean)).toBe(false);
    }
  });
});
