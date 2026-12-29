import { describe, expect, it } from 'vitest';
import { isSkipKey } from '../../js/modules/scenes/film-rules.ts';

const press = (key: string, held: Partial<Record<'ctrlKey' | 'metaKey' | 'altKey', boolean>> = {}): boolean =>
  isSkipKey({ key, ctrlKey: false, metaKey: false, altKey: false, ...held });

describe('keys that skip a film', () => {
  it('are all keys but modifiers and shortcuts', () => {
    expect(['Enter', ' ', 'a', 'Escape'].map((key) => press(key))).toEqual([true, true, true, true]);
    expect(['Shift', 'Control', 'AltGraph'].map((key) => press(key))).toEqual([false, false, false]);
    expect([press('r', { ctrlKey: true }), press('r', { metaKey: true }), press('Tab', { altKey: true })]).toEqual([false, false, false]);
  });
});
