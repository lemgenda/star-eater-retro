import { describe, expect, it } from 'vitest';
import type { Me } from '../../shared/accounts-contract.ts';
import { introNameState } from '../../js/modules/ui/intro-name.ts';

const ME: Me = { nickname: 'LemGenda', role: 'player', tier: 'pilot', rights: ['playCampaign'], locale: 'hr', givenRank: null, testerNotice: false, testShips: false, uploads: null };

describe('introNameState', () => {
  it('locks the field to the nickname of a signed-in player', () => {
    expect(introNameState(ME, 'Guest')).toEqual({ value: 'LemGenda', locked: true });
  });

  it('lets a guest type, starting from the saved name', () => {
    expect(introNameState(null, 'Guest')).toEqual({ value: 'Guest', locked: false });
  });

  it('lets a player without a nickname yet type a name', () => {
    expect(introNameState({ ...ME, nickname: '' }, 'Guest')).toEqual({ value: 'Guest', locked: false });
  });
});
