/**
 * @vitest-environment jsdom
 *
 * The admin test run options stand in Staff tools, inside the part that
 * opens with the second factor, and are stored with the settings.
 */
import { expect, it } from 'vitest';
import { defaultSettings, type Settings } from '../../js/modules/persistence/settings.ts';
import { wireAdminTestRun } from '../../js/modules/ui/admin-test-run.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';

it('shows the stored options and stores each change', () => {
  loadIndexHtml();
  let settings: Settings = { ...defaultSettings(), adminPlay: { indestructible: false, warp: true, killerRam: false } };
  wireAdminTestRun({
    get: () => settings,
    change: (next) => {
      settings = next;
    },
  });
  const box = byId('set-admin', HTMLFieldSetElement);
  expect(box.closest('#staff-tools')?.hasAttribute('hidden')).toBe(true);
  expect(box.hasAttribute('data-admin')).toBe(true);
  expect(byId('set-admin-warp', HTMLInputElement).checked).toBe(true);
  byId('set-admin-ram', HTMLInputElement).click();
  expect(settings.adminPlay).toEqual({ indestructible: false, warp: true, killerRam: true });
});
