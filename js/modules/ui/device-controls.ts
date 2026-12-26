/**
 * Which controls this device can use, for the pages of the settings. A mouse
 * or trackpad as the main pointer means a computer with keys; anywhere else a
 * key pressed on a real keyboard shows that there is one. A pen alone does
 * not count: some phones have one.
 */
export interface DeviceControls {
  readonly keys: boolean;
  readonly touch: boolean;
}

export function watchDeviceControls(page: Window): DeviceControls {
  const fine = page.matchMedia('(pointer: fine)');
  const coarse = page.matchMedia('(any-pointer: coarse)');
  let typed = false;
  page.addEventListener('keydown', (event) => {
    // The keyboard on a touch screen names no key.
    if (event.code !== '') typed = true;
  }, { capture: true });
  return {
    get keys() {
      return fine.matches || typed || !coarse.matches;
    },
    get touch() {
      return coarse.matches;
    },
  };
}
