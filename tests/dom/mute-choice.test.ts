/**
 * @vitest-environment jsdom
 */
import { beforeEach, expect, it, vi } from 'vitest';
import { byId } from '../../js/modules/ui/dom.ts';
import { listenToMuted, showMuted } from '../../js/modules/ui/mute-choice.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';

const box = (id: string): HTMLInputElement => byId(id, HTMLInputElement);

beforeEach(() => {
  loadIndexHtml();
});

it('shows what is saved on both questions', () => {
  showMuted(true);
  expect([box('turn-muted').checked, box('device-muted').checked]).toEqual([true, true]);
  const change = vi.fn();
  listenToMuted(change);
  expect(change).not.toHaveBeenCalled();
});

it.each(['turn-muted', 'device-muted'])('passes on a change of #%s', (id) => {
  showMuted(false);
  const change = vi.fn();
  listenToMuted(change);
  box(id).click();
  box(id).click();
  expect(change.mock.calls).toEqual([[true], [false]]);
});

it('keeps a choice made before the game had loaded', () => {
  showMuted(false);
  box('device-muted').click();
  const change = vi.fn();
  listenToMuted(change);
  expect(change).toHaveBeenCalledExactlyOnceWith(true);
});
