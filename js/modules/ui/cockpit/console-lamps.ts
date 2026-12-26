/**
 * The warning lamps of the start screen (owner, 2026-12-26). Amber on Survival:
 * a guest needs an account for it. Red with a short text: the server does not
 * answer, so a player knows why signing in and scores do not work.
 */
import { byId } from '../dom.ts';
import { t } from '../i18n.ts';
import type { StringKey } from '../strings-en.ts';

export interface LampState {
  /** Accounts exist here and nobody is signed in. */
  readonly guest: boolean;
  readonly offline: boolean;
}

function survivalLamp({ guest, offline }: LampState): readonly [lamp: string, label: StringKey] {
  if (!guest) return ['', 'mode.survival'];
  return offline ? ['red', 'mode.survivalOffline'] : ['amber', 'mode.survivalGuest'];
}

export function showLamps(state: LampState): void {
  const button = byId('intro-endless', HTMLButtonElement);
  const [lamp, key] = survivalLamp(state);
  if (lamp === '') delete button.dataset['lamp'];
  else button.dataset['lamp'] = lamp;
  const label = button.querySelector<HTMLElement>('.button-label');
  if (label !== null && label.dataset['i18n'] !== key) {
    // The key stays on the node: a language change translates it like any other.
    label.dataset['i18n'] = key;
    label.textContent = t(key);
  }
  byId('cockpit-offline', HTMLElement).hidden = !state.offline;
  byId('start-offline', HTMLElement).hidden = !state.offline;
}
