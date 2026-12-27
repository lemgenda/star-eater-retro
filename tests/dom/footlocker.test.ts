/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TOKEN_MAX } from '../../shared/progress-contract.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { Footlocker } from '../../js/modules/ui/footlocker.ts';
import { HoloPages } from '../../js/modules/ui/holo/holo-pages.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';

const row = (token: string): HTMLElement => {
  const found = byId('profile-locker', HTMLElement).querySelector<HTMLElement>(`[data-token="${token}"]`);
  if (found === null) throw new Error(`no row for ${token}`);
  return found;
};
const count = (token: string): string => row(token).querySelector('.locker-count')?.textContent ?? '';

let draw: ReturnType<typeof vi.fn<(root: ParentNode) => void>>;
let locker: Footlocker;

beforeEach(() => {
  loadIndexHtml();
  setLocale('en');
  draw = vi.fn<(root: ParentNode) => void>();
  locker = new Footlocker({ draw });
});

describe('Footlocker', () => {
  it('shows how many of each token the account holds, and greys what it has none of', () => {
    locker.show({ save: 2, load: 0, nickname: 1, pilot: 1 });
    expect(['save', 'load', 'nickname', 'pilot'].map(count)).toEqual([`2 of ${String(TOKEN_MAX.save)}`, `0 of ${String(TOKEN_MAX.load)}`, '1 of 1', '1 of 1']);
    expect(row('load').classList.contains('is-none')).toBe(true);
    expect(row('save').classList.contains('is-none')).toBe(false);
    expect(draw).toHaveBeenCalledWith(byId('profile-locker', HTMLElement));
  });

  it('counts in Croatian', () => {
    setLocale('hr');
    locker.show({ save: 5, load: 0, nickname: 0, pilot: 0 });
    expect(count('save')).toBe('5 od 5');
  });

  it('offers a token only while there is one, and leads to where it is used', () => {
    new HoloPages(byId('dlg-profile', HTMLDialogElement));
    locker.show({ save: 1, load: 1, nickname: 1, pilot: 1 });
    byId('profile-tab-locker', HTMLButtonElement).click();
    expect(byId('profile-locker', HTMLElement).hidden).toBe(false);
    row('nickname').querySelector('button')?.click();
    expect(byId('profile-page', HTMLElement).hidden).toBe(false);
    expect(byId('profile-tab-pilot', HTMLButtonElement).getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement?.id).toBe('profile-nickname');
    locker.count('pilot', 0);
    expect(row('pilot').querySelector('button')?.hidden).toBe(true);
    expect(row('save').querySelector('button')).toBeNull();
  });

  it('stays away while the server does not tell the tokens', () => {
    locker.show(null);
    expect(byId('profile-tab-locker', HTMLButtonElement).hidden).toBe(true);
    locker.show({ save: 0, load: 0, nickname: 0, pilot: 0 });
    expect(byId('profile-tab-locker', HTMLButtonElement).hidden).toBe(false);
  });
});
