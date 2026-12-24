/**
 * The admin test run options in Staff tools: Indestructible, Warp and Killer
 * Ram. Staff tools show them once the second factor is entered; the options
 * count only for accounts with the `devTools` right, from the next run.
 */
import type { Settings } from '../persistence/settings.ts';
import { byId } from './dom.ts';

export interface AdminTestRunOptions {
  get(): Settings;
  change(next: Settings): void;
}

export function wireAdminTestRun(options: AdminTestRunOptions): void {
  const indestructible = byId('set-admin-indestructible', HTMLInputElement);
  const warp = byId('set-admin-warp', HTMLInputElement);
  const killerRam = byId('set-admin-ram', HTMLInputElement);
  const stored = options.get().adminPlay;
  indestructible.checked = stored.indestructible;
  warp.checked = stored.warp;
  killerRam.checked = stored.killerRam;
  byId('set-admin', HTMLFieldSetElement).addEventListener('change', () => {
    options.change({
      ...options.get(),
      adminPlay: { indestructible: indestructible.checked, warp: warp.checked, killerRam: killerRam.checked },
    });
  });
}
