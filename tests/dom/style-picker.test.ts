/**
 * @vitest-environment jsdom
 *
 * The style choice in the profile: locked styles are disabled, a line says
 * how to unlock the last one, the current style is selected, and picking one
 * reports it.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { stylesFor, type Tier } from '../../shared/accounts-contract.ts';
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { StylePicker } from '../../js/modules/ui/style-picker.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';

const select = (): HTMLSelectElement => byId('profile-style', HTMLSelectElement);
const open = (): string[] => [...select().options].filter((option) => !option.disabled).map((option) => option.value);
const lock = (): HTMLElement => byId('profile-style-lock', HTMLElement);

function picker(tier: Tier, current: VisualStyleId, chosen: VisualStyleId[] = []): void {
  new StylePicker({ current: () => current, allowed: () => stylesFor(tier), choose: (s) => chosen.push(s) }).render();
}

describe('StylePicker', () => {
  beforeEach(() => {
    loadIndexHtml();
  });

  it('lists the styles in order, with a name for screen readers', () => {
    expect([...select().options].map((option) => option.value)).toEqual(['retro', 'modern', 'futuristic']);
    expect(select().labels[0]?.textContent).toBe('Style');
    expect(document.querySelector('#dlg-settings #profile-style')).toBeNull();
  });

  it('opens only Retro without an account', () => {
    picker('tourist', 'retro');
    expect(open()).toEqual(['retro']);
    expect(select().value).toBe('retro');
  });

  it('opens Modern to a Pilot and says how Futuristic unlocks', () => {
    picker('pilot', 'modern');
    expect(open()).toEqual(['retro', 'modern']);
    expect(select().value).toBe('modern');
    expect(lock().hidden).toBe(false);
    expect(lock().textContent).toContain('Ace');
    expect(select().getAttribute('aria-describedby')).toBe(lock().id);
  });

  it('opens everything to an Ace', () => {
    picker('ace', 'futuristic');
    expect(open()).toEqual(['retro', 'modern', 'futuristic']);
    expect(lock().hidden).toBe(true);
  });

  it('reports the style the player picks', () => {
    const chosen: VisualStyleId[] = [];
    picker('ace', 'retro', chosen);
    select().value = 'futuristic';
    select().dispatchEvent(new Event('change', { bubbles: true }));
    expect(chosen).toEqual(['futuristic']);
  });
});
