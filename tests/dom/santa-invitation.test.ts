/**
 * @vitest-environment jsdom
 *
 * The invitation to Santa Adventure and its HUD (docs/events/santa-season-2026.md).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SantaStatus } from '../../shared/santa-contract.ts';
import { AccountsError } from '../../js/modules/accounts/api-transport.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { Hud } from '../../js/modules/ui/hud.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { SantaInvitation } from '../../js/modules/ui/santa-invitation.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { newWorld } from '../helpers/world.ts';

const standing = (over: Partial<SantaStatus> = {}): SantaStatus => ({
  lives: 3, presents: 0, skill: 9, started: false, livesResetAt: Date.parse('2026-12-27T00:00:00+01:00'), endsAt: Date.parse('2027-01-16T00:00:00+01:00'), board: [], ...over,
});
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const text = (id: string): string => byId(id, HTMLElement).textContent;
const button = (id: string): HTMLButtonElement => byId(id, HTMLButtonElement);

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

function setup(status: () => Promise<SantaStatus> = () => Promise.resolve(standing())) {
  const intro = byId('dlg-intro', HTMLDialogElement);
  const may = { play: true };
  const modals = new ModalController();
  const view = new SantaInvitation({ modals, intro, invited: () => may.play, status: vi.fn(status) });
  intro.showModal();
  return { view, intro, may };
}

describe('the invitation', () => {
  it('opens by itself once, and again from its button', () => {
    const { view } = setup();
    view.sync();
    expect(view.dialog.open).toBe(true);
    view.dialog.close('cancel');
    view.sync();
    expect(view.dialog.open).toBe(false);
    button('intro-santa').click();
    expect(view.dialog.open).toBe(true);
  });

  it('stays away from everyone who is not invited, and waits for other dialogs', () => {
    const { view, may } = setup();
    may.play = false;
    view.sync();
    expect(view.dialog.open).toBe(false);
    expect(button('intro-santa').hidden).toBe(true);
    may.play = true;
    byId('dlg-import', HTMLDialogElement).showModal();
    view.sync();
    expect(view.dialog.open).toBe(false);
    expect(button('intro-santa').hidden).toBe(false);
  });

  it('closes when the player signs out', () => {
    const { view, may } = setup();
    view.sync();
    may.play = false;
    view.sync();
    expect(view.dialog.open).toBe(false);
  });

  it('shows the day and the high scores, and starts in the chosen style', async () => {
    const { view, intro } = setup(() => Promise.resolve(standing({ presents: 12, started: true, board: [{ rank: 1, name: 'Vesna', presents: 31, level: 9 }] })));
    view.sync();
    expect(button('santa-futuristic').disabled).toBe(true);
    await settle();
    expect(text('santa-message')).toBe('Your run waits where you left it.');
    expect(text('santa-facts')).toContain('level 9 of 10');
    expect(text('santa-facts')).toContain('1/15/27');
    expect(text('santa-board')).toContain('Vesna');
    expect(button('santa-futuristic').disabled).toBe(false);
    view.dialog.close('santa-modern');
    await settle();
    expect(intro.returnValue).toBe('santa-modern');
  });

  it('cannot start without lives', async () => {
    const { view } = setup(() => Promise.resolve(standing({ lives: 0 })));
    view.sync();
    await settle();
    expect(text('santa-message')).toContain('No lives are left today');
    expect(button('santa-modern').disabled).toBe(true);
  });

  it('says when the server cannot be reached', async () => {
    const { view } = setup(() => Promise.reject(new AccountsError('offline')));
    view.open('santa.notStarted');
    expect(text('santa-message')).toBe('The run could not be started.');
    await settle();
    expect(text('santa-message')).toContain('could not be reached');
    expect(button('santa-modern').disabled).toBe(true);
  });
});

describe('the HUD of a Santa Adventure run', () => {
  it('shows lives beside shield and hull, counts Presents, and has no ammo to run out of', () => {
    const hud = new Hud();
    const world = newWorld({ mode: 'endless' });
    world.run.arsenal.capacity = 100;
    const label = (): string | undefined => document.querySelector('[data-hud="score"] > .hud-label')?.textContent;
    hud.update(world);
    expect(byId('hud-lives-item', HTMLElement).hidden).toBe(true);
    expect(byId('hud-ammo-item', HTMLElement).hidden).toBe(false);
    world.run.santa = { skill: 5, presentRarity: 2, nickTokenRarity: null };
    world.player.lives = 1;
    hud.update(world);
    expect(byId('hud-lives-item', HTMLElement).hidden).toBe(false);
    expect(byId('hud-lives-item', HTMLElement).dataset['warn']).toBe('true');
    expect(byId('hud-hull-item', HTMLElement).hidden).toBe(false);
    expect(byId('hud-ammo-item', HTMLElement).hidden).toBe(true);
    expect(label()).toBe('Presents');
    world.run.santa = null;
    hud.update(world);
    expect(label()).toBe('Score');
  });
});
