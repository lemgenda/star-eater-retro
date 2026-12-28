/**
 * "Keep the game muted" on the two questions before the game: the request to
 * turn the device and the notice on an untested one. The boot script shows what is
 * saved; once the game has loaded, a change is the player's `muted` setting.
 */
import { byId } from './dom.ts';

const boxes = (): HTMLInputElement[] => ['turn-muted', 'device-muted'].map((id) => byId(id, HTMLInputElement));

/** Both boxes show the setting. `defaultChecked` keeps it, to tell what the player changes before the game listens. */
export function showMuted(muted: boolean): void {
  for (const box of boxes()) {
    box.defaultChecked = muted;
    box.checked = muted;
  }
}

/** From now on a change is a setting, with one the player made before. */
export function listenToMuted(change: (muted: boolean) => void): void {
  for (const box of boxes()) {
    box.addEventListener('change', () => {
      change(box.checked);
    });
  }
  const early = boxes().find((box) => box.checked !== box.defaultChecked);
  if (early !== undefined) change(early.checked);
}
