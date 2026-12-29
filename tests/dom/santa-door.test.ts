/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '../../shared/accounts-contract.ts';
import { SANTA_2026 } from '../../shared/santa-season-2026.ts';
import type { GameSession } from '../../js/modules/app/game-session.ts';
import { SantaDoor } from '../../js/modules/app/santa-door.ts';
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { stringsEn } from '../../js/modules/ui/strings-en.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { FakeBackend, me } from '../helpers/fake-backend.ts';
import { newWorld } from '../helpers/world.ts';

const RUN = '11111111-1111-4111-8111-111111111111';
const season = { skill: 5, presentRarity: 2, nickTokenRarity: 7 };
const VISIT = { ticket: { runId: RUN, seed: 9, mode: 'endless', issuedAt: 0, expiresAt: 9e12 }, season, lives: 2, presents: 4, save: null };
const player = { name: 'Comet', options: newWorld().options };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: SANTA_2026.startsAt + 1000 });
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});
afterEach(() => {
  vi.useRealTimers();
});

function setup(account: Me | null = me(), offline = false) {
  const backend = new FakeBackend().on('POST', '/santa/runs', VISIT).on('PUT', '/santa/runs', { season, newLives: null });
  const borrowed: (VisualStyleId | null)[] = [];
  const session = { startSanta: vi.fn(), setSantaSeason: vi.fn(), addSantaLives: vi.fn(() => true) };
  const leave = vi.fn(() => true);
  const intro = byId('dlg-intro', HTMLDialogElement);
  const door = new SantaDoor({
    transport: offline ? null : backend.api().transport,
    account: () => account,
    modals: new ModalController(),
    intro,
    session: () => session as unknown as GameSession,
    styles: {
      borrow: (style) => {
        borrowed.push(style);
        return Promise.resolve();
      },
    },
    leave,
  });
  intro.showModal();
  return { backend, borrowed, session, leave, door };
}
const message = (): string => byId('santa-message', HTMLElement).textContent;

describe('the door to Santa Adventure', () => {
  it('invites signed-in players while the event lasts', () => {
    expect(setup().door.invited).toBe(true);
    expect(setup(null).door.invited).toBe(false);
    expect(setup(me(), true).door.invited).toBe(false);
    vi.setSystemTime(SANTA_2026.endsAt);
    expect(setup().door.invited).toBe(false);
  });

  it('lends the ship and the style for the run, and takes them back once', async () => {
    const { door, borrowed, session } = setup();
    expect(door.flying).toBe(false);
    expect(await door.start('santa-futuristic', player)).toBe(true);
    expect(door.flying).toBe(true);
    expect(session.startSanta).toHaveBeenCalledWith(expect.objectContaining({ name: 'Comet', entry: { ...season, lives: 2, presents: 4 }, snapshot: null }));
    door.left();
    door.left();
    expect(door.flying).toBe(false);
    expect(borrowed).toEqual(['futuristic', null]);
  });

  it('lends nothing when the server refuses, and says so', async () => {
    const { door, backend, borrowed, session } = setup();
    backend.fail('POST', '/santa/runs', 'forbidden', 403);
    expect(await door.start('santa-modern', player)).toBe(false);
    expect([door.flying, borrowed.length]).toEqual([false, 0]);
    expect(session.startSanta).not.toHaveBeenCalled();
    door.refused();
    expect(message()).toBe(stringsEn['santa.notStarted']);
  });

  it('starts nothing without a server', async () => {
    const { door } = setup(me(), true);
    expect(await door.start('santa-modern', player)).toBe(false);
    expect(await door.settle()).toBe(true);
  });

  it('follows only runs of the event', async () => {
    const { door, backend } = setup();
    await door.start('santa-modern', player);
    const world = newWorld();
    door.attach(world);
    world.events.emit('game:over', { score: 0, level: 1, canContinue: false });
    await door.settle();
    expect(backend.sent('PUT', '/santa/runs')).toHaveLength(0);
  });

  it('leaves the run and keeps the reason on show, even when the server is gone next', async () => {
    const { door, backend, leave } = setup();
    await door.start('santa-modern', player);
    backend.fail('PUT', '/santa/runs', 'conflict', 409);
    const world = newWorld({ mode: 'endless', startLevel: 76 });
    world.run.santa = { ...season, moment: 0 } as unknown as typeof world.run.santa;
    door.attach(world);
    world.events.emit('player:lifeGained', { lives: 3 });
    await vi.waitFor(() => {
      expect(message()).toBe(`${stringsEn['santa.elsewhere']} ${stringsEn['santa.offline']}`);
    });
    expect(leave).toHaveBeenCalledOnce();
  });
});
