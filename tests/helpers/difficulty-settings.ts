/** Difficulty settings for tests: the game's own numbers, with changes. */
import { numbersOf } from '../../js/modules/config/published-difficulty.ts';
import type { DifficultyNumbers, DifficultySettings } from '../../shared/difficulty-settings.ts';
import { config } from './world.ts';

export const difficultySettings = (changes: Partial<DifficultyNumbers> = {}): DifficultySettings => ({
  version: 1,
  numbers: { ...numbersOf(config().difficulty), ...changes },
});
