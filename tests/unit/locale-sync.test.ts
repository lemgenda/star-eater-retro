import { describe, expect, it } from 'vitest';
import type { Locale } from '../../shared/locales.ts';
import { localeSync } from '../../js/modules/app/locale-sync.ts';

function harness(current: Locale | null): { applied: Locale[]; saved: Locale[]; sync: ReturnType<typeof localeSync> } {
  const applied: Locale[] = [];
  const saved: Locale[] = [];
  let setting = current;
  const sync = localeSync({
    current: () => setting,
    apply: (locale) => {
      setting = locale;
      applied.push(locale);
    },
    save: (locale) => saved.push(locale),
  });
  return { applied, saved, sync };
}

describe('localeSync', () => {
  it('shows the account language when it differs from the device setting', () => {
    const h = harness('en');
    h.sync.fromAccount('hr');
    h.sync.fromAccount('hr');
    expect(h.applied).toEqual(['hr']);
    expect(h.saved).toEqual([]);
  });

  it('ignores a missing account language and one that already applies', () => {
    const h = harness('hr');
    h.sync.fromAccount(undefined);
    h.sync.fromAccount(null);
    h.sync.fromAccount('hr');
    expect(h.applied).toEqual([]);
  });

  it('sets the language even when the device followed the browser', () => {
    const h = harness(null);
    h.sync.fromAccount('en');
    expect(h.applied).toEqual(['en']);
  });

  it('saves a language picked in Settings, and nothing else', () => {
    const h = harness('en');
    h.sync.fromSettings('en', 'hr');
    h.sync.fromSettings('hr', 'hr');
    h.sync.fromSettings('hr', null);
    expect(h.saved).toEqual(['hr']);
    expect(h.applied).toEqual([]);
  });
});
