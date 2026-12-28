/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { connectUiSounds } from '../../js/modules/audio/ui-sounds.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { loadIndexHtml, RecordingAudio } from '../helpers/dom-doubles.ts';

let audio: RecordingAudio;
let stop: () => void;

beforeEach(() => {
  loadIndexHtml();
  audio = new RecordingAudio();
  stop = connectUiSounds(audio);
});
afterEach(() => {
  stop();
});

const first = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
};
/** What a press on `selector` sounds like. */
function press(selector: string): string[] {
  audio.sounds.length = 0;
  first(selector).click();
  return [...audio.sounds];
}
const over = (element: Element, pointerType: string): void => {
  element.dispatchEvent(Object.assign(new Event('pointerover', { bubbles: true }), { pointerType }));
};

describe('sounds of the interface', () => {
  it('leaves no button, tab, switch or slider silent, apart from those that fly the ship', () => {
    for (const button of document.querySelectorAll<HTMLButtonElement>('button:not(:disabled, [aria-disabled="true"])')) {
      audio.sounds.length = 0;
      button.dispatchEvent(new Event('click', { bubbles: true }));
      const flies = button.closest('#touch-controls') !== null;
      expect(audio.sounds.length, button.outerHTML.slice(0, 120)).toBe(flies ? 0 : 1);
    }
    for (const input of document.querySelectorAll<HTMLInputElement>('select, input:is([type="checkbox"], [type="range"], [type="color"])')) {
      audio.sounds.length = 0;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      expect(audio.sounds, input.id).toEqual([input.type === 'range' ? 'ui-slide' : 'ui-switch']);
    }
  });

  it('tells buttons, tabs and the latches of the hangar apart', () => {
    expect(press('#btn-pause')).toEqual(['ui-click']);
    expect(press('#settings-tab-touch')).toEqual(['ui-tab']);
    expect(press('#dlg-hangar button:not([role="tab"], :disabled)')).toEqual(['ui-metal-click']);
  });

  it('says nothing for a button that is switched off or a press on the page itself', () => {
    first('#btn-pause').setAttribute('aria-disabled', 'true');
    expect(press('#btn-pause')).toEqual([]);
    expect(press('body')).toEqual([]);
  });

  it('whispers when the mouse comes to a button, once, and never for a finger', () => {
    const button = first('#btn-pause');
    over(button, 'touch');
    over(button, 'mouse');
    over(button, 'mouse');
    expect(audio.sounds).toEqual(['ui-hover']);
    over(document.body, 'mouse');
    over(button, 'mouse');
    expect(audio.sounds).toEqual(['ui-hover', 'ui-hover']);
  });

  it('hears every window open and close, whoever opens it, until it is disconnected', async () => {
    const dialog = byId('dlg-settings', HTMLDialogElement);
    dialog.setAttribute('open', '');
    await Promise.resolve();
    dialog.removeAttribute('open');
    await Promise.resolve();
    expect(audio.sounds).toEqual(['ui-open', 'ui-close']);
    stop();
    dialog.setAttribute('open', '');
    await Promise.resolve();
    expect(press('#btn-pause')).toEqual([]);
  });
});
