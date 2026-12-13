/**
 * Keeps the interface language and the account's language in step. The
 * profile language drives the interface: it applies on sign-in and on
 * every profile load or save. A language picked in Settings while signed
 * in is saved to the profile, so it follows the player to other devices.
 */
import type { Locale } from '../../../shared/locales.ts';

export interface LocaleSyncOptions {
  /** The language saved in Settings (null: follow the browser). */
  readonly current: () => Locale | null;
  /** Save and show a language that came from the account. */
  readonly apply: (locale: Locale) => void;
  /** Save a language picked in Settings to the account, if one is signed in. */
  readonly save: (locale: Locale) => void;
}

export interface LocaleSync {
  /** The account's language arrived: sign-in, profile load or profile save. */
  fromAccount(locale: Locale | null | undefined): void;
  /** The player changed Settings, from `previous` to `next`. */
  fromSettings(previous: Locale | null, next: Locale | null): void;
}

export function localeSync(options: LocaleSyncOptions): LocaleSync {
  return {
    fromAccount(locale) {
      if (locale === null || locale === undefined || locale === options.current()) return;
      options.apply(locale);
    },
    fromSettings(previous, next) {
      if (next === null || next === previous) return;
      options.save(next);
    },
  };
}
