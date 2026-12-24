/** Vibration tells a lost life, damage, a low hull and a ready Ion Pulse apart. */
import { expect, it } from 'vitest';
import { connectHaptics } from '../../js/modules/app/haptics.ts';
import { newWorld } from '../helpers/world.ts';

it('vibrates for the moments a player must feel, and stops with the run', () => {
  const world = newWorld({ mode: 'endless', startLevel: 76 });
  if (world.player.health === null) throw new Error('Endless has a hull');
  world.player.health.hullMax = 100;
  const felt: number[][] = [];
  const off = connectHaptics(world.events, world, (pattern) => felt.push(pattern));
  world.events.emit('player:damaged', { amount: 10, shield: 0, hull: 60, source: 'projectile' });
  world.events.emit('player:damaged', { amount: 10, shield: 0, hull: 20, source: 'projectile' });
  world.events.emit('player:damaged', { amount: 5, shield: 0, hull: 15, source: 'projectile' });
  world.events.emit('player:hit', { livesLeft: 0, source: 'projectile', hullDestroyed: true });
  expect(felt).toEqual([[25], [40, 60, 40], [25], [90, 50, 90]]);

  felt.length = 0;
  // Ready at the start of a run is no news; ready after a wait is.
  world.events.emit('powerup:changed', { id: 'ionPulse', status: 'ready' });
  world.events.emit('powerup:changed', { id: 'shield', status: 'ready' });
  world.events.emit('powerup:changed', { id: 'ionPulse', status: 'cooldown' });
  world.events.emit('powerup:changed', { id: 'ionPulse', status: 'ready' });
  expect(felt).toEqual([[15]]);

  off();
  world.events.emit('player:hit', { livesLeft: 0, source: 'projectile', hullDestroyed: true });
  expect(felt).toHaveLength(1);
});
