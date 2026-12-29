/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { byId } from '../../js/modules/ui/dom.ts';
import { ExactValues } from '../../sandbox/exact-values.ts';
import { FittingRows } from '../../sandbox/fitting-rows.ts';
import { FlightSettings } from '../../sandbox/flight-settings.ts';
import { Questions } from '../../sandbox/questions.ts';
import { Tabs } from '../../sandbox/tabs.ts';
import { TestSettings } from '../../sandbox/test-settings.ts';
import { gameSetup } from '../helpers/game-setup.ts';

const KEY = 'star-eater-sandbox-test-settings-v1';
const input = (id: string): HTMLInputElement => byId(id, HTMLInputElement);
function set(id: string, value: string | boolean): void {
  if (typeof value === 'boolean') input(id).checked = value;
  else if (id === 'hud' || id === 'style') byId(id, HTMLSelectElement).value = value;
  else input(id).value = value;
  for (const type of ['input', 'change']) byId(id, HTMLElement).dispatchEvent(new Event(type, { bubbles: true }));
}

describe('the tabs of the ship page', () => {
  const changed = vi.fn();
  const on = (): string[] => [...document.querySelectorAll<HTMLElement>('[role="tabpanel"]')].filter(({ hidden }) => !hidden).map(({ id }) => id);
  beforeEach(() => {
    changed.mockClear();
    document.body.innerHTML = `<div id="list" role="tablist">${['a', 'b', 'c'].map((id) => `<button type="button" role="tab" id="t-${id}" aria-controls="${id}" aria-selected="${String(id === 'a')}">${id}</button>`).join('')}</div>${['a', 'b', 'c'].map((id) => `<div id="${id}" role="tabpanel"></div>`).join('')}`;
  });

  it('show one panel, picked by a press', () => {
    new Tabs(byId('list', HTMLElement), changed);
    expect(on()).toEqual(['a']);
    byId('t-c', HTMLElement).click();
    expect(on()).toEqual(['c']);
    expect(changed).toHaveBeenCalledOnce();
  });

  it('move with the arrow keys, which then do not fly the ship', () => {
    const flies = vi.fn();
    document.body.addEventListener('keydown', flies);
    new Tabs(byId('list', HTMLElement), changed);
    const press = (key: string): void => { byId('list', HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); };
    press('ArrowLeft');
    expect(on()).toEqual(['c']);
    expect(document.activeElement?.id).toBe('t-c');
    press('Home');
    press('ArrowRight');
    expect(on()).toEqual(['b']);
    expect(flies).not.toHaveBeenCalled();
    press('w');
    expect(flies).toHaveBeenCalledOnce();
    document.body.removeEventListener('keydown', flies);
  });

  it('tell whether there is a tab beside the one on show, and open it', () => {
    const tabs = new Tabs(byId('list', HTMLElement), changed);
    expect(tabs.step(-1, true)).toBe(false);
    expect(tabs.step(1, false)).toBe(true);
    expect(on()).toEqual(['a']);
    expect(tabs.step(1, true)).toBe(true);
    expect(on()).toEqual(['b']);
  });
});

describe('the questions of the sandbox', () => {
  beforeEach(() => {
    document.body.replaceChildren();
    HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  });
  const close = (value: string): void => {
    const dialog = document.querySelector('dialog');
    if (dialog === null) throw new Error('no window');
    dialog.returnValue = value;
    dialog.dispatchEvent(new Event('close'));
  };

  it.each([['yes', true], ['no', false], ['', false]])('an answer of "%s" means %s', async (value, agreed) => {
    const answer = new Questions(document.body).ask('Reset?', 'All of it.');
    expect(document.querySelector('dialog h2')?.textContent).toBe('Reset?');
    close(value);
    expect(await answer).toBe(agreed);
  });

  it('offers only OK for something to know', async () => {
    const told = new Questions(document.body).tell('Not read', 'Broken file.');
    expect([...document.querySelectorAll('button')].filter(({ hidden }) => !hidden).map(({ textContent }) => textContent)).toEqual(['OK']);
    close('yes');
    await told;
  });
});

describe('rows that fit the settings', () => {
  it('are there only while all their needs are met', () => {
    document.body.innerHTML = `<div id="host"><select id="style"><option>2d</option><option>3d</option></select><input type="checkbox" id="drift">
      <div id="row" data-when="style=3d drift=on"></div><div id="either" data-when="style=2d|3d"></div></div>`;
    const rows = new FittingRows(byId('host', HTMLElement));
    const row = byId('row', HTMLElement);
    expect(row.hidden).toBe(true);
    set('style', '3d');
    expect(row.hidden).toBe(true);
    set('drift', true);
    expect(row.hidden).toBe(false);
    expect(byId('either', HTMLElement).hidden).toBe(false);
    input('drift').checked = false;
    rows.update();
    expect(row.hidden).toBe(true);
  });
});

describe('the settings of a test', () => {
  const open = (): TestSettings => {
    document.body.innerHTML = `<div id="test"><input type="range" id="hp" min="0" max="2000" value="600"><span id="val-hp">600</span>
      <input type="checkbox" id="shoots" checked><select id="hud"><option value="off">Off</option><option value="campaign">Campaign</option></select></div>`;
    return new TestSettings([byId('test', HTMLElement)], localStorage);
  };
  beforeEach(() => { localStorage.clear(); });

  it('are there again after the page is opened anew', () => {
    open();
    set('hp', '1500');
    set('shoots', false);
    set('hud', 'campaign');
    open();
    expect([input('hp').value, input('shoots').checked, byId('hud', HTMLSelectElement).value]).toEqual(['1500', false, 'campaign']);
    expect(byId('val-hp', HTMLElement).textContent).toBe('1500');
  });

  it('go back to what the page opens with', () => {
    const settings = open();
    set('hp', '1500');
    set('shoots', false);
    set('hud', 'campaign');
    settings.reset();
    expect([input('hp').value, input('shoots').checked, byId('hud', HTMLSelectElement).value]).toEqual(['600', true, 'off']);
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it.each(['{', '[1]', '{"hp":5}'])('are left out when %s was stored', (stored) => {
    localStorage.setItem(KEY, stored);
    open();
    expect(input('hp').value).toBe('600');
  });

  it('leave a list alone when its choice is gone', () => {
    localStorage.setItem(KEY, '{"hud":"old"}');
    open();
    expect(byId('hud', HTMLSelectElement).value).toBe('off');
  });
});

describe('the flight settings', () => {
  it('come back exactly as they were set', () => {
    document.body.innerHTML = `<input type="checkbox" id="zeroG">${['driftPct', 'turnSpd', 'spinPct', 'flightAcceleration', 'flightBrakeRatio', 'flightMaxSpeed'].map((id) => `<input type="range" id="${id}" min="0" max="5000" step="0.1"><span id="val-${id}"></span>`).join('')}`;
    const settings = new FlightSettings(new ExactValues());
    const wanted = { ...gameSetup().flight, zeroG: true, driftPct: 0.57891, acceleration: 1234 };
    settings.apply(wanted);
    expect(settings.read()).toEqual(wanted);
    set('driftPct', '20');
    expect(settings.read().driftPct).toBe(0.2);
  });
});
