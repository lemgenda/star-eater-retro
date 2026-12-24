/**
 * Whether the start screen offers Endless: progress has unlocked it, or the
 * account may use every mode (the `devTools` right of admins). The right opens
 * the mode only; it never writes the unlock into the saved progress.
 */
import type { Right } from '../../../shared/accounts-contract.ts';
import type { MetaProgress } from '../persistence/meta-progress.ts';

export const endlessOpen = (meta: Pick<MetaProgress, 'endlessUnlocked'>, rights: readonly Right[]): boolean =>
  meta.endlessUnlocked || rights.includes('devTools');
