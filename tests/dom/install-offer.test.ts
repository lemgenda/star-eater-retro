/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InstallSource, type InstallDevice } from '../../js/modules/app/install-source.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { INSTALL_REST_MS, InstallOffer } from '../../js/modules/ui/install-offer.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';

const ANDROID: InstallDevice = { touch: true, installed: false, browser: { vendor: 'Google Inc.' } };
const IPHONE: InstallDevice = { touch: true, installed: false, browser: { vendor: 'Apple Computer, Inc.' } };

let now = 1000;
const dialog = (): HTMLDialogElement => byId('dlg-install', HTMLDialogElement);
const click = (id: string): void => {
  byId(id, HTMLButtonElement).click();
};

function setUp(device: InstallDevice): { offer: InstallOffer; source: InstallSource; browserOffers: (outcome: string) => Event } {
  const target = new EventTarget();
  const source = new InstallSource(target as Window, device);
  const offer = new InstallOffer({ source, modals: new ModalController(), storage: new VersionedStorage(new MemoryStore()), intro: byId('dlg-intro', HTMLDialogElement), now: () => now });
  return {
    offer,
    source,
    browserOffers: (outcome) => {
      const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: vi.fn(() => Promise.resolve({ outcome })) });
      target.dispatchEvent(event);
      return event;
    },
  };
}

beforeEach(() => {
  now = 1000;
  loadIndexHtml();
  installDialogs();
  byId('dlg-intro', HTMLDialogElement).showModal();
});

describe('the offer to install the game', () => {
  it('comes after a finished run, not on the first look', async () => {
    const { offer, browserOffers } = setUp(ANDROID);
    expect(browserOffers('accepted').defaultPrevented).toBe(true);
    await offer.offer();
    expect(dialog().open).toBe(false);
    offer.runEnded();
    await offer.offer();
    expect(dialog().open).toBe(true);
    expect(byId('install-go', HTMLButtonElement).hidden).toBe(false);
    expect(byId('install-steps', HTMLElement).hidden).toBe(true);
  });

  it('stays away inside the app, whatever the browser offers', async () => {
    for (const device of [ANDROID, IPHONE]) {
      const { offer, source, browserOffers } = setUp({ ...device, installed: true });
      browserOffers('accepted');
      offer.runEnded();
      await offer.offer();
      expect(source.way).toBeNull();
      expect(dialog().open).toBe(false);
    }
  });

  it('waits until the other window is closed', async () => {
    const { offer, browserOffers } = setUp(ANDROID);
    browserOffers('accepted');
    offer.runEnded();
    const santa = byId('dlg-santa', HTMLDialogElement);
    santa.showModal();
    const offered = offer.offer();
    await Promise.resolve();
    expect(dialog().open).toBe(false);
    santa.close();
    await offered;
    expect(dialog().open).toBe(true);
  });

  it('opens the window of the browser, and is gone once the game is installed', async () => {
    const { source, browserOffers } = setUp(ANDROID);
    const event = browserOffers('accepted');
    click('set-install-open');
    dialog().close('install');
    await vi.waitFor(() => {
      expect(event).toHaveProperty('prompt.mock.calls.length', 1);
    });
    expect(source.way).toBeNull();
    expect(byId('set-install', HTMLElement).hidden).toBe(true);
  });

  it('rests for 30 days after "Not now"', async () => {
    const { offer } = setUp(IPHONE);
    offer.runEnded();
    await offer.offer();
    expect(byId('install-steps', HTMLElement).hidden).toBe(false);
    expect(byId('install-go', HTMLButtonElement).hidden).toBe(true);
    dialog().close('later');
    await Promise.resolve();
    await Promise.resolve();
    now += INSTALL_REST_MS - 1;
    await offer.offer();
    expect(dialog().open).toBe(false);
    now += 1;
    await offer.offer();
    expect(dialog().open).toBe(true);
  });

  it.each<[string, InstallDevice]>([
    ['a computer', { touch: false, installed: false, browser: { vendor: 'Google Inc.' } }],
    ['a phone whose browser cannot install it', ANDROID],
    ['the installed game on an iPhone', { ...IPHONE, browser: { ...IPHONE.browser, standalone: true } }],
  ])('never comes on %s', async (_name, device) => {
    const { offer, browserOffers, source } = setUp(device);
    if (!device.touch) browserOffers('accepted');
    offer.runEnded();
    await offer.offer();
    expect([source.way, dialog().open, byId('set-install', HTMLElement).hidden]).toEqual([null, false, true]);
  });
});
