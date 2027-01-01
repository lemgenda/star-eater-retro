/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import { askOnUntestedDevice, isUntested } from '../../js/modules/ui/device-notice.ts';

describe('the notice on a device the game was not tested on', () => {
  it('recognizes Safari engine browsers', () => {
    expect(isUntested({ vendor: 'Apple Computer, Inc.' })).toBe(true);
    expect(isUntested({ vendor: 'Google Inc.' })).toBe(false);
  });

  it('never opens the blocking notice on iPhone, iPad, or Safari', () => {
    expect(askOnUntestedDevice({ vendor: 'Apple Computer, Inc.' }, () => localStorage)).toBeNull();
    expect(askOnUntestedDevice({ vendor: 'Google Inc.' }, () => localStorage)).toBeNull();
  });
});
