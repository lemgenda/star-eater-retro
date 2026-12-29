/** Words the admin's panels share: what the server refuses, and the versions it keeps. */
import type { AccountsError } from '../js/modules/accounts/api-transport.ts';
import type { SavedVersion } from '../shared/version-list.ts';

const REFUSED: Partial<Record<AccountsError['code'], string>> = {
  unauthorized: 'Sign in to the game as an admin first, then try again.',
  mfaRequired: 'Open Staff tools in the game and enter your code first, then try again.',
  conflict: 'This version no longer fits the game.',
  offline: 'The server cannot be reached.',
};

/** Why the server refused; `own` has the sentences of one panel. */
export const refusal = ({ code }: AccountsError, own: Partial<Record<AccountsError['code'], string>>, otherwise: string): string =>
  own[code] ?? REFUSED[code] ?? otherwise;

/** `original` says what the version without changes is called. */
export const versionName = ({ id, original, restoredFrom }: SavedVersion, originalName: string): string =>
  `Version ${String(id)}${original ? `, ${originalName}` : ''}${restoredFrom === null ? '' : `, version ${String(restoredFrom)} again`}`;

const DATE = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short' });

/** When a version was saved, and by whom. */
export const savedBy = ({ createdAt, by }: SavedVersion): string => `${DATE.format(new Date(createdAt))}, ${by ?? 'a former admin'}`;
