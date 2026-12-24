import { describe, expect, it } from 'vitest';
import { RIGHTS, TIERS, can } from '../../shared/accounts-contract.ts';
import { endlessOpen } from '../../js/modules/endless/endless-access.ts';

const rightsOf = (tier: (typeof TIERS)[number]) => RIGHTS.filter((right) => can(tier, right));

describe('Endless on the start screen', () => {
  it('is open to an admin before the campaign is won, and to nobody else', () => {
    const open = TIERS.filter((tier) => endlessOpen({ endlessUnlocked: false }, rightsOf(tier)));
    expect(open).toEqual(['admin']);
  });

  it('is open to every player who unlocked it', () => {
    expect(endlessOpen({ endlessUnlocked: true }, [])).toBe(true);
  });
});
