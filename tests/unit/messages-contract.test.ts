import { describe, expect, it } from 'vitest';
import { announcementMatches, messageText } from '../../shared/messages-contract.ts';

describe('announcementMatches', () => {
  it('matches everyone when neither roles nor ranks are set', () => {
    expect(announcementMatches(null, null, 'all', 'player', 'pilot')).toBe(true);
    expect(announcementMatches([], [], 'any', 'tester', 'ace')).toBe(true);
  });

  it('filters by role only or rank only', () => {
    expect(announcementMatches(['tester'], null, 'all', 'tester', 'pilot')).toBe(true);
    expect(announcementMatches(['tester'], null, 'all', 'player', 'pilot')).toBe(false);
    expect(announcementMatches(null, ['ace', 'elite'], 'all', 'player', 'ace')).toBe(true);
    expect(announcementMatches(null, ['ace', 'elite'], 'all', 'player', 'pilot')).toBe(false);
  });

  it('combines roles and ranks using all (AND) or any (OR)', () => {
    expect(announcementMatches(['tester'], ['ace'], 'all', 'tester', 'ace')).toBe(true);
    expect(announcementMatches(['tester'], ['ace'], 'all', 'tester', 'pilot')).toBe(false);
    expect(announcementMatches(['tester'], ['ace'], 'any', 'tester', 'pilot')).toBe(true);
    expect(announcementMatches(['tester'], ['ace'], 'any', 'player', 'ace')).toBe(true);
    expect(announcementMatches(['tester'], ['ace'], 'any', 'player', 'pilot')).toBe(false);
  });
});

describe('messageText', () => {
  it('returns Croatian when present and falls back to English otherwise', () => {
    const both = { titleEn: 'Hello', bodyEn: 'Body EN', titleHr: 'Bok', bodyHr: 'Tekst HR' };
    const enOnly = { titleEn: 'Hello', bodyEn: 'Body EN', titleHr: '', bodyHr: '' };
    expect(messageText(both, 'en')).toEqual({ title: 'Hello', body: 'Body EN' });
    expect(messageText(both, 'hr')).toEqual({ title: 'Bok', body: 'Tekst HR' });
    expect(messageText(enOnly, 'hr')).toEqual({ title: 'Hello', body: 'Body EN' });
  });
});
