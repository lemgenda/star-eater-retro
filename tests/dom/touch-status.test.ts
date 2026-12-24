/**
 * @vitest-environment jsdom
 *
 * The touch buttons carry the state of what they fire, and the touch settings
 * reach the page.
 */
import { beforeEach, expect, it } from 'vitest';
import { defaultSettings } from '../../js/modules/persistence/settings.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { applyTouchLayout } from '../../js/modules/ui/touch-layout.ts';
import { TouchStatus } from '../../js/modules/ui/touch-status.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';
import { newWorld } from '../helpers/world.ts';

const button = (id: string): HTMLButtonElement => byId(id, HTMLButtonElement);
const charge = (id: string): string => button(id).style.getPropertyValue('--charge');

beforeEach(() => {
  loadIndexHtml();
  setLocale('en');
});

it('shows charge and state on the power buttons, also to screen readers', () => {
  const world = newWorld();
  const status = new TouchStatus();
  world.powers.shield.status = 'ready';
  world.powers.ionPulse.status = 'locked';
  status.update(world);
  expect([button('touch-shield').dataset['status'], charge('touch-shield')]).toEqual(['ready', '1.00']);
  expect(button('touch-shield').getAttribute('aria-label')).toBe('Activate shield: ready');
  expect([button('touch-ion').dataset['status'], charge('touch-ion')]).toEqual(['locked', '0.00']);
});

it('offers the gun once the ship has it, with the bullets left', () => {
  const world = newWorld();
  const status = new TouchStatus();
  world.run.arsenal.blaster = false;
  status.update(world);
  expect(button('touch-fire').hidden).toBe(true);
  world.run.arsenal.blaster = true;
  world.run.arsenal.capacity = 40;
  world.run.arsenal.bullets = 10;
  status.update(world);
  expect([button('touch-fire').hidden, charge('touch-fire')]).toEqual([false, '0.25']);
  expect(button('touch-fire').getAttribute('aria-label')).toBe('Fire StarBlaster: 10 / 40');
  world.run.arsenal.bullets = 0;
  status.update(world);
  expect(button('touch-fire').dataset['status']).toBe('locked');
});

it('applies size, visibility and hand', () => {
  const root = document.documentElement;
  applyTouchLayout(root, { ...defaultSettings(), touchSize: 1.2, touchOpacity: 0.5, leftHanded: true });
  expect([root.style.getPropertyValue('--touch-scale'), root.style.getPropertyValue('--touch-opacity'), root.dataset['hand']]).toEqual(['1.2', '0.5', 'left']);
  applyTouchLayout(root, defaultSettings());
  expect(root.dataset['hand']).toBe('right');
});
