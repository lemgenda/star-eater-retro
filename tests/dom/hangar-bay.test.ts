/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Profile, ProfileUpdate } from '../../shared/accounts-contract.ts';
import { TestShip } from '../../js/modules/app/test-ship.ts';
import { AccountsError } from '../../js/modules/accounts/api-transport.ts';
import { noComponents } from '../../js/modules/endless/components.ts';
import { defaultProfile } from '../../js/modules/profile/hangar-profile.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { HangarDoor } from '../../js/modules/ui/hangar-door.ts';
import { FuturisticOutfit } from '../../js/modules/ui/hangar-futuristic.ts';
import { HangarBay, type HangarBayOptions } from '../../js/modules/ui/hangar-bay.ts';
import { placeBubble } from '../../js/modules/ui/hangar-bubble.ts';
import { HANGAR_PARTS } from '../../js/modules/ui/hangar-cards.ts';
import { FILM, hangarShip } from '../../js/modules/ui/hangar-ships.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS } from '../../shared/ship-designs.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { profile } from '../helpers/fake-backend.ts';
import { config } from '../helpers/world.ts';

const SUMMER = new Date('2026-07-01T12:00:00Z');
const CHRISTMAS = new Date('2026-12-24T12:00:00Z');

/** jsdom has no films: this one plays at its rate on the fake clock and seeks at once. */
interface Film {
  playing: boolean;
  time: number;
  at: number;
}
const films = new WeakMap<HTMLMediaElement, Film>();
let ready: number = HTMLMediaElement.HAVE_ENOUGH_DATA;

function film(video: HTMLMediaElement): Film {
  let state = films.get(video);
  if (state === undefined) {
    state = { playing: false, time: 0, at: performance.now() };
    films.set(video, state);
  }
  const now = performance.now();
  if (state.playing) state.time = (state.time + ((now - state.at) / 1000) * video.playbackRate) % FILM.seconds;
  state.at = now;
  return state;
}

function installFilms(): void {
  const proto = HTMLMediaElement.prototype;
  vi.spyOn(proto, 'play').mockImplementation(function (this: HTMLMediaElement) {
    film(this).playing = true;
    return Promise.resolve();
  });
  vi.spyOn(proto, 'pause').mockImplementation(function (this: HTMLMediaElement) {
    film(this).playing = false;
  });
  vi.spyOn(proto, 'readyState', 'get').mockImplementation(() => ready);
  vi.spyOn(proto, 'currentTime', 'get').mockImplementation(function (this: HTMLMediaElement) {
    return film(this).time;
  });
  vi.spyOn(proto, 'currentTime', 'set').mockImplementation(function (this: HTMLMediaElement, time: number) {
    film(this).time = time;
    this.dispatchEvent(new Event('seeked'));
  });
}

const click = (id: string): void => { byId(id, HTMLButtonElement).click(); };
const shown = (id: string): boolean => !byId(id, HTMLElement).hidden;
const text = (id: string): string => byId(id, HTMLElement).textContent;
const list = (weapon: string): HTMLSelectElement => byId(`bay-effect-${weapon}`, HTMLSelectElement);
const pick = (weapon: string, effect: string): void => {
  list(weapon).value = effect;
  list(weapon).dispatchEvent(new Event('change'));
};
const video = (): HTMLVideoElement => {
  const found = byId('bay-film', HTMLElement).querySelector('video:last-child');
  if (!(found instanceof HTMLVideoElement)) throw new Error('The hangar shows no ship');
  return found;
};

function open(over: Partial<Profile> = {}, options: Partial<HangarBayOptions> = {}) {
  let current = profile({ futuristicDesign: 'thunder', ...over });
  const save = vi.fn((update: ProfileUpdate) => {
    current = Object.assign({}, current, update);
    return Promise.resolve();
  });
  const sound = vi.fn();
  const bay = new HangarBay({
    config: config(), progress: defaultProfile, levels: noComponents, testing: () => false, testShip: new TestShip(() => false), profile: () => current, save, click: sound, calm: () => false, ...options,
  });
  bay.dialog.showModal();
  bay.show('futuristic', FuturisticOutfit);
  return { bay, save, sound };
}

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  installFilms();
  setLocale('en');
  ready = HTMLMediaElement.HAVE_ENOUGH_DATA;
  vi.useFakeTimers({ now: SUMMER, toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the note on a card', () => {
  const note = (part: string): string => {
    click(`bay-part-${part}`);
    vi.advanceTimersByTime(5000);
    return byId('bay-card-counts', HTMLElement).textContent;
  };

  it('says why the values of a part stand still', () => {
    open();
    expect(note('lasers')).toContain('pick up the Alien Laser');
    expect(note('lasers')).not.toContain('{level}');
    expect(note('hull')).toContain('Survival only');
    expect(note('engines')).toBe('Campaign, Survival and Santa Adventure count together. Practice runs and test ships do not.');
    expect(note('blasters')).toBe('Campaign, Survival and Santa Adventure count together. Practice runs and test ships do not.');
  });

  it('drops the hint about the Alien Laser once it is found', () => {
    open({}, { progress: () => ({ ...defaultProfile(), alienLaser: true }) });
    expect(note('lasers')).toContain('Survival only');
  });

  it('warns that a test option of the staff stops the counting', () => {
    open({}, { testing: () => true });
    expect(note('blasters')).toContain('Nothing is counted now');
  });
});

describe('the ships of the hangar', () => {
  it('has a film, a still, an emblem and a mark inside the film for every part', () => {
    for (const design of CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS) {
      const ship = hangarShip(design);
      expect(ship.film).toContain(design);
      for (const part of HANGAR_PARTS) {
        const [x, y, frame] = ship.marks[part];
        expect(x > 0 && x < FILM.width && y > 0 && y < FILM.height && frame < FILM.seconds * FILM.framesPerSecond).toBe(true);
      }
    }
  });
});

describe('the Futuristic hangar', () => {
  it('opens on the saved ship, turning, with nothing to save', () => {
    open({ weaponEffects: { blaster: 'alien', beam: 'plasma', ion: 'ice' } });
    expect(text('bay-ship-name')).toBe('Thunder');
    expect(['blaster', 'beam', 'ion'].map((weapon) => list(weapon).value)).toEqual(['alien', 'plasma', 'ice']);
    expect(film(video()).playing).toBe(true);
    expect(byId('bay-select', HTMLButtonElement).disabled).toBe(true);
    expect(text('bay-in-use')).toBe('In use');
  });

  it('goes round the ships in both directions with a click, and offers Santa in season only', () => {
    const { sound } = open();
    click('bay-next');
    expect(text('bay-ship-name')).toBe('Starfighter');
    click('bay-previous');
    click('bay-previous');
    expect(text('bay-ship-name')).toBe('Striker');
    expect(sound).toHaveBeenCalledTimes(3);
    vi.setSystemTime(CHRISTMAS);
    click('bay-next');
    click('bay-next');
    expect(text('bay-ship-name')).toBe('Santa\u2019s Sled');
    vi.advanceTimersByTime(500);
    expect(byId('bay-film', HTMLElement).children).toHaveLength(1);
  });

  it('runs the ship to the frame of a part, stops there and shows its cards', () => {
    open();
    vi.advanceTimersByTime(1000);
    click('bay-part-lasers');
    expect(shown('bay-bubble')).toBe(false);
    expect(video().playbackRate).toBeGreaterThan(2);
    vi.advanceTimersByTime(1000);
    expect(shown('bay-bubble') && shown('bay-mark')).toBe(true);
    expect(film(video())).toMatchObject({ playing: false, time: (hangarShip('thunder').marks.lasers[2] + 0.5) / FILM.framesPerSecond });
    expect(byId('bay-part-lasers', HTMLElement).getAttribute('aria-pressed')).toBe('true');
    expect([text('bay-card-part'), text('bay-card-count')]).toEqual(['Lasers', '1 / 11']);
    click('bay-card-previous');
    expect(text('bay-card-count')).toBe('11 / 11');
    click('bay-card-next');
    expect(text('bay-card-count')).toBe('1 / 11');
  });

  it('keeps the part open on the next ship', () => {
    open();
    click('bay-part-hull');
    vi.advanceTimersByTime(1000);
    click('bay-next');
    vi.advanceTimersByTime(1000);
    expect(shown('bay-bubble')).toBe(true);
    expect(text('bay-card-part')).toBe('Hull');
  });

  it('turns on when the part is pressed again, and Escape closes the cards before the window', () => {
    const { bay } = open();
    click('bay-part-hull');
    vi.advanceTimersByTime(1000);
    click('bay-part-hull');
    expect(shown('bay-bubble')).toBe(false);
    expect(film(video()).playing).toBe(true);
    click('bay-part-ion');
    const first = new Event('cancel', { cancelable: true });
    bay.dialog.dispatchEvent(first);
    expect(first.defaultPrevented).toBe(true);
    const second = new Event('cancel', { cancelable: true });
    bay.dialog.dispatchEvent(second);
    expect(second.defaultPrevented).toBe(false);
  });

  it('forgets a run to a part that the player left', () => {
    open();
    vi.advanceTimersByTime(500);
    click('bay-part-lasers');
    click('bay-part-lasers');
    vi.advanceTimersByTime(4000);
    expect(shown('bay-bubble')).toBe(false);
    expect(film(video()).playing).toBe(true);
  });

  it('holds the ship on request, and starts held with Reduce motion', () => {
    open();
    click('bay-hold');
    expect(film(video()).playing).toBe(false);
    expect(byId('bay-hold', HTMLElement).getAttribute('aria-label')).toBe('Move the ship');
    click('bay-hold');
    expect(film(video()).playing).toBe(true);
    byId('dlg-bay', HTMLDialogElement).close();
    loadIndexHtml();
    open({}, { calm: () => true });
    expect(film(video()).playing).toBe(false);
    click('bay-part-lasers');
    expect(shown('bay-bubble')).toBe(true);
    expect(film(video()).playing).toBe(false);
  });

  it('shows the information even when the film never loads', () => {
    ready = HTMLMediaElement.HAVE_NOTHING;
    open();
    click('bay-part-shield');
    expect(shown('bay-bubble')).toBe(false);
    vi.advanceTimersByTime(1600);
    expect(shown('bay-bubble')).toBe(true);
  });

  it('saves the ship and the effects together, and only on the button', async () => {
    const { save } = open();
    click('bay-next');
    pick('beam', 'alien');
    expect(save).not.toHaveBeenCalled();
    expect(byId('bay-select', HTMLButtonElement).disabled).toBe(false);
    click('bay-select');
    await vi.waitFor(() => { expect(text('bay-message')).toBe('Ship saved.'); });
    expect(save).toHaveBeenCalledWith({ futuristicDesign: 'starfighter', weaponEffects: { blaster: 'bullet', beam: 'alien', ion: 'void' } });
    expect(text('bay-select')).toBe('Selected');
  });

  it('locks the weapons of Santa and saves the ship alone', async () => {
    vi.setSystemTime(CHRISTMAS);
    const { save } = open();
    click('bay-next');
    expect(['blaster', 'beam', 'ion'].every((weapon) => list(weapon).disabled)).toBe(true);
    click('bay-select');
    await vi.waitFor(() => { expect(save).toHaveBeenCalledWith({ futuristicDesign: 'santa' }); });
  });

  it('lets a tester set the level of the ship, and the open card follows', () => {
    const testShip = new TestShip(() => true);
    open({}, { testShip });
    const press = (id: string): void => { byId(id, HTMLButtonElement).click(); };
    expect(shown('test-ship')).toBe(true);
    press('bay-part-hull');
    vi.advanceTimersByTime(5000);
    press('test-ship-less');
    expect(byId('test-ship-level', HTMLElement).textContent).toBe('Off');
    for (let i = 0; i < 5; i++) press('test-ship-more');
    expect([testShip.level, byId('test-ship-level', HTMLElement).textContent]).toEqual([5, 'Level 5']);
    expect(byId('bay-card-rows', HTMLElement).textContent).toContain('5 / 10');
    press('test-ship-own');
    expect(byId('test-ship-own', HTMLElement).getAttribute('aria-pressed')).toBe('true');
    expect(byId('bay-card-rows', HTMLElement).textContent).toContain('0 / 10');
  });

  it('hides the test ship from everybody else', () => {
    open();
    expect(shown('test-ship')).toBe(false);
  });

  it('puts the standard ship back when the season is over', () => {
    open({ futuristicDesign: 'santa' });
    expect(text('bay-ship-name')).toBe('Hunter');
  });

  it('says why a save failed and keeps the choice', async () => {
    open({}, { save: () => Promise.reject(new AccountsError('unavailable')) });
    click('bay-next');
    click('bay-select');
    await vi.waitFor(() => { expect(text('bay-message')).not.toBe(''); });
    expect(byId('bay-message', HTMLElement).classList.contains('visually-hidden')).toBe(false);
    expect(byId('bay-select', HTMLButtonElement).disabled).toBe(false);
    expect(text('bay-ship-name')).toBe('Starfighter');
  });

  it('drops an unsaved choice when the window closes', () => {
    const { bay } = open();
    click('bay-next');
    click('bay-close');
    expect(bay.dialog.open).toBe(false);
    expect(byId('bay-film', HTMLElement).children).toHaveLength(0);
    bay.dialog.showModal();
    bay.show('futuristic', FuturisticOutfit);
    expect(text('bay-ship-name')).toBe('Thunder');
  });
});

describe('the place of the bubble', () => {
  const size = (el: HTMLElement, sizes: Record<string, number>): HTMLElement => {
    for (const [name, value] of Object.entries(sizes)) Object.defineProperty(el, name, { value, configurable: true });
    return el;
  };
  const place = (width: number, height: number, at: readonly [number, number] | null, arrowTop = 200) => {
    const frame = size(document.createElement('div'), { clientWidth: width, clientHeight: height, offsetLeft: 0, offsetTop: 0 });
    const bubble = size(document.createElement('div'), { offsetWidth: 180, offsetHeight: 160 });
    const arrow = size(document.createElement('button'), { offsetLeft: -20, offsetTop: arrowTop, offsetWidth: 40 });
    bubble.style.position = 'absolute';
    const mark = document.createElement('span');
    placeBubble({ frame, bubble, mark, arrow }, at);
    const px = (el: HTMLElement, name: string): number => Number.parseFloat(el.style.getPropertyValue(name));
    return { left: px(frame, '--film-left'), x: px(bubble, '--bubble-x'), y: px(bubble, '--bubble-y'), mark: px(mark, '--mark-x'), line: px(mark, '--line') };
  };

  it('keeps to the side of the window nearer to the part, past the arrow, with a line to the part', () => {
    expect(place(960, 540, [300, 500])).toEqual({ left: 0, mark: 300, x: 24, y: 376, line: 191 });
    expect(place(960, 540, [700, 20])).toMatchObject({ mark: 700, x: 756, y: 4 });
  });

  it('stays above arrows in the lower corners', () => {
    expect(place(960, 540, [300, 500], 460)).toMatchObject({ x: 4, y: 296 });
  });

  it('moves a film that is wider than its window away from the bubble, and never covers the part', () => {
    expect(place(700, 540, null).left).toBe(-130);
    expect(place(700, 540, [300, 200])).toMatchObject({ left: 0, mark: 300, x: 24 });
    expect(place(860, 540, [200, 200])).toMatchObject({ left: -100, mark: 100, x: 656 });
  });

  it('shifts the test ship bar clear of the open bubble on a narrow sideways phone and restores it when closed', () => {
    const frame = size(document.createElement('div'), { clientWidth: 451, clientHeight: 315, offsetLeft: 0, offsetTop: 0 });
    const bubble = size(document.createElement('div'), { offsetWidth: 164, offsetHeight: 230 });
    const arrow = size(document.createElement('button'), { offsetLeft: 8, offsetTop: 240, offsetWidth: 30 });
    const bar = size(document.createElement('div'), { offsetWidth: 250, offsetHeight: 48, offsetTop: 6 });
    bubble.style.position = 'absolute';
    const mark = document.createElement('span');

    // At x=700, placing the bubble on the right would cover the mark, so placeBubble picks the left edge (4..168): bar shifts right.
    placeBubble({ frame, bubble, mark, arrow, bar }, [700, 200]);
    expect(bar.style.transform).toBe('none');
    expect(Number.parseFloat(bar.style.left)).toBeGreaterThanOrEqual(Number.parseFloat(bubble.style.getPropertyValue('--bubble-x')) + bubble.offsetWidth + 4);

    // Part at x=600 puts the bubble on the right edge (283..447) clear of the mark at x=227: bar shifts left.
    placeBubble({ frame, bubble, mark, arrow, bar }, [600, 200]);
    expect(bar.style.transform).toBe('none');
    expect(Number.parseFloat(bar.style.left) + bar.offsetWidth).toBeLessThanOrEqual(Number.parseFloat(bubble.style.getPropertyValue('--bubble-x')) - 4);

    // Closing the bubble restores the centered bar.
    placeBubble({ frame, bubble, mark, arrow, bar }, null);
    expect(bar.style.left).toBe('');
    expect(bar.style.transform).toBe('');
  });
});

describe('the hangar button', () => {
  const door = (signedIn: boolean) => {
    return new HangarDoor({
      config: config(), modals: new ModalController(), progress: defaultProfile, levels: noComponents, testShip: new TestShip(() => false), profile: () => (signedIn ? profile({}) : null),
      save: () => Promise.resolve(), click: vi.fn(), calm: () => false, testing: () => false,
    });
  };

  it.each(['futuristic', 'modern', 'retro'])('opens the window of %s', async (style) => {
    vi.useRealTimers();
    document.body.dataset['style'] = style;
    const opened = door(true);
    const closed = opened.open();
    await opened.open();
    const bay = byId('dlg-bay', HTMLDialogElement);
    await vi.waitFor(() => { expect(bay.open).toBe(true); });
    bay.close();
    await closed;
  });

  it.each(['modern', 'futuristic'])('opens the list of values in %s without an account', async (style) => {
    vi.useRealTimers();
    document.body.dataset['style'] = style;
    const opened = door(false);
    const closed = opened.open();
    const modal = byId('dlg-hangar', HTMLDialogElement);
    expect(modal.open).toBe(true);
    await vi.waitFor(() => { expect(byId('hangar-tables', HTMLElement).children.length).toBeGreaterThan(0); });
    modal.close();
    await closed;
  });
});
