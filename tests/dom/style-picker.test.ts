/**
 * @vitest-environment jsdom
 *
 * The style choice in Settings (prompt pack Stage 8): locked styles are
 * disabled and say how to unlock them, the current style is checked, and
 * picking one reports it.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { stylesFor, type Tier } from '../../shared/accounts-contract.ts';
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { StylePicker } from '../../js/modules/ui/style-picker.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';

const radio = (style: VisualStyleId): HTMLInputElement => byId(`set-style-${style}`, HTMLInputElement);
const lock = (style: VisualStyleId): HTMLElement | null => document.getElementById(`set-style-${style}-lock`);

function picker(tier: Tier, current: VisualStyleId, chosen: VisualStyleId[] = []): StylePicker {
  const p = new StylePicker({ current: () => current, allowed: () => stylesFor(tier), choose: (s) => chosen.push(s) });
  p.render();
  return p;
}

describe('StylePicker', () => {
  beforeEach(() => {
    loadIndexHtml();
  });

  it('lists the styles in order as one radio group inside a labelled fieldset', () => {
    const group = [...byId('set-style', HTMLFieldSetElement).querySelectorAll('input')];
    expect(group.map((r) => r.value)).toEqual(['retro', 'modern', 'futuristic']);
    expect(new Set(group.map((r) => r.name)).size).toBe(1);
    expect(byId('set-style', HTMLFieldSetElement).querySelector('legend')?.textContent).toBe('Style');
  });

  it('shows a Tourist only Retro, with the unlock condition of each locked style', () => {
    picker('tourist', 'retro');
    expect([radio('retro').disabled, radio('modern').disabled, radio('futuristic').disabled]).toEqual([false, true, true]);
    expect(radio('retro').checked).toBe(true);
    expect(lock('modern')?.hidden).toBe(false);
    expect(radio('modern').getAttribute('aria-describedby')).toBe('set-style-modern-lock');
    expect(lock('futuristic')?.textContent).toContain('Ace');
  });

  it('opens Modern to a Pilot and everything to an Ace, hiding their conditions', () => {
    picker('pilot', 'modern');
    expect(radio('modern').disabled).toBe(false);
    expect(radio('modern').checked).toBe(true);
    expect(lock('modern')?.hidden).toBe(true);
    expect(radio('futuristic').disabled).toBe(true);
    picker('ace', 'futuristic');
    expect(lock('futuristic')?.hidden).toBe(true);
    expect(radio('futuristic').checked).toBe(true);
  });

  it('reports the style the player picks', () => {
    const chosen: VisualStyleId[] = [];
    picker('ace', 'retro', chosen);
    radio('futuristic').checked = true;
    radio('futuristic').dispatchEvent(new Event('change', { bubbles: true }));
    expect(chosen).toEqual(['futuristic']);
  });
});
