/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { byId } from '../../js/modules/ui/dom.ts';
import { movedInOrder, PartEditor } from '../../sandbox/part-editor.ts';
import { DEFAULT_PART_LAYOUT, SHIP_PARTS } from '../../shared/ship-part-layout.ts';

const changed = vi.fn();
let editor: PartEditor;

const slide = (id: string, value: string): void => {
  const input = byId(id, HTMLInputElement);
  input.value = value;
  input.dispatchEvent(new Event('input'));
};
const press = (id: string): void => { byId(id, HTMLButtonElement).click(); };
const heading = (): string | null | undefined => document.querySelector('.part-ship')?.textContent;

beforeEach(() => {
  changed.mockClear();
  document.body.innerHTML = '<div id="host"></div>';
  editor = new PartEditor(byId('host', HTMLElement), changed);
});

describe('the part editor of the sandbox', () => {
  it('moves one part of the ship on show and leaves the other ships alone', () => {
    editor.show('comet');
    slide('part-engine-y', '0.15');
    expect(editor.current.offsets).toEqual({ ...DEFAULT_PART_LAYOUT.offsets, engine: { x: 0, y: 0.15 } });
    expect(heading()).toBe('Parts of Comet (changed)');
    expect(changed).toHaveBeenCalledOnce();
    editor.show('hunter');
    expect(editor.current).toBe(DEFAULT_PART_LAYOUT);
    expect(byId('part-engine-y', HTMLInputElement).value).toBe('0');
    expect(heading()).toBe('Parts of Hunter');
  });

  it('changes the order one place at a time, stops at both ends and keeps the focus', () => {
    byId('part-hull-front', HTMLButtonElement).focus();
    press('part-hull-front');
    expect(editor.current.order).toEqual(['engine', 'beamWeapon', 'projectileWeapon', 'hull', 'ionCore']);
    expect(document.activeElement?.id).toBe('part-hull-front');
    press('part-hull-front');
    expect(byId('part-hull-front', HTMLButtonElement).disabled).toBe(true);
    expect(byId('part-engine-back', HTMLButtonElement).disabled).toBe(true);
    expect(movedInOrder(DEFAULT_PART_LAYOUT, 'engine', -1)).toBe(DEFAULT_PART_LAYOUT);
  });

  it('names every button and slider', () => {
    for (const button of document.querySelectorAll('.part-order button')) expect(button.getAttribute('aria-label')).toMatch(/further to the (?:back|front)$/u);
    for (const input of document.querySelectorAll('input')) expect(input.labels?.length).toBe(1);
  });

  it('takes layouts from a file and goes back to the art as it comes', () => {
    editor.apply({ retro: { ...DEFAULT_PART_LAYOUT, order: SHIP_PARTS.toReversed() } });
    expect(editor.layouts.retro.order[0]).toBe('ionCore');
    expect(editor.layouts.modern).toBe(DEFAULT_PART_LAYOUT);
    press('resetPartsBtn');
    expect(editor.current).toBe(DEFAULT_PART_LAYOUT);
  });
});
