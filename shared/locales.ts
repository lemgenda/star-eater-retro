/**
 * The interface languages, shared by the game, its settings and the
 * accounts Worker (email templates). Free of schema code so the boot
 * script can import it.
 */
export const LOCALES = ['en', 'hr'] as const;
export type Locale = (typeof LOCALES)[number];

export const isLocale = (value: string): value is Locale => (LOCALES as readonly string[]).includes(value);
