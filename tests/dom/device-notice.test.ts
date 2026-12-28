/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { askOnUntestedDevice, isUntested } from '../../js/modules/ui/device-notice.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { logRecords } from '../setup.ts';

const APPLE = { vendor: 'Apple Computer, Inc.' };
const store = (): Storage => localStorage;
const dialog = (): HTMLDialogElement => byId('dlg-device', HTMLDialogElement);

beforeEach(() => {
  localStorage.clear();
  loadIndexHtml();
  installDialogs();
});

describe('the notice on a device the game was not tested on', () => {
  it.each([['Apple Computer, Inc.', true], ['Google Inc.', false], ['', false]])('for the vendor "%s": %s', (vendor, untested) => {
    expect(isUntested({ vendor })).toBe(untested);
    expect(askOnUntestedDevice({ vendor }, store) !== null).toBe(untested);
    expect(dialog().open).toBe(untested);
  });

  it('goes on with Continue and does not ask again', async () => {
    const answered = askOnUntestedDevice(APPLE, store);
    byId('device-go', HTMLButtonElement).click();
    await answered;
    expect(dialog().open).toBe(false);
    expect(localStorage.getItem(STORAGE_KEYS.untestedDevice)).toBe('{"v":1,"data":true}');
    expect(askOnUntestedDevice(APPLE, store)).toBeNull();
    expect(dialog().open).toBe(false);
  });

  it('offers the manual as the other answer, and stays for Escape', () => {
    expect(askOnUntestedDevice(APPLE, store)).not.toBeNull();
    expect(byId('device-manual', HTMLAnchorElement).getAttribute('href')).toBe('manual.html');
    const cancel = new Event('cancel', { cancelable: true });
    dialog().dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(localStorage.length).toBe(0);
  });

  it('asks and goes on where the storage is blocked, and logs it', async () => {
    const answered = askOnUntestedDevice(APPLE, () => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(answered).not.toBeNull();
    byId('device-go', HTMLButtonElement).click();
    await answered;
    expect(logRecords.map((record) => record.event)).toEqual(['device.storageUnavailable', 'device.storageUnavailable']);
  });
});
