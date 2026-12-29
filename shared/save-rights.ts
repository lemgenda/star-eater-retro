import type { Right } from './accounts-contract.ts';
import { isManualSlot, type SaveSlot } from './progress-contract.ts';

/** The right a player needs to write a save into `slot`; the game asks before, the server decides. */
export const rightOfSlot = (slot: SaveSlot): Right => {
  if (isManualSlot(slot)) return 'saveTokens';
  return slot === 'auto-campaign' ? 'campaignAutosave' : 'endlessAutosave';
};
