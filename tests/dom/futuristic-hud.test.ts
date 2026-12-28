/**
 * @vitest-environment jsdom
 *
 * The values behind the Futuristic HUD: how full the round gauges are, the
 * rank of the player and the game mode.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { powerupSystem } from '../../js/modules/powerups/powerup-system.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { Hud } from '../../js/modules/ui/hud.ts';
import { pilotRank, type RankFacts } from '../../shared/pilot-rank.ts';
import { showPilotTag } from '../../js/modules/ui/pilot-tag.ts';
import { powerCharge } from '../../js/modules/ui/power-gauge.ts';
import { NO_INPUT, type InputSnapshot, type World } from '../../js/modules/world/types.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';
import { newWorld } from '../helpers/world.ts';

const DT = 0.05;

/** A running level with both powers unlocked and ready. */
function armed(): World {
  const world = newWorld();
  world.flow.phase = 'active';
  world.powers.shield.status = 'ready';
  world.powers.ionPulse.status = 'ready';
  return world;
}

const step = (world: World, input: Partial<InputSnapshot> = {}): void => {
  world.input = { ...NO_INPUT, ...input };
  powerupSystem.update(world, DT);
};

function stepUntil(world: World, id: 'shield' | 'ionPulse', status: string): number[] {
  const seen: number[] = [];
  for (let i = 0; i < 2000 && world.powers[id].status !== status; i++) {
    seen.push(powerCharge(world, id));
    step(world);
  }
  expect(world.powers[id].status).toBe(status);
  return seen;
}

const falls = (values: number[]): boolean => values.every((v, i) => i === 0 || v < (values[i - 1] ?? 0));
const rises = (values: number[]): boolean => values.every((v, i) => i === 0 || v > (values[i - 1] ?? 1));

beforeEach(loadIndexHtml);

describe('power gauges', () => {
  it('are empty while locked and full when ready', () => {
    const world = armed();
    expect(powerCharge(world, 'shield')).toBe(1);
    world.powers.shield.status = 'locked';
    expect(powerCharge(world, 'shield')).toBe(0);
  });

  it('empty the Shield with its time and fill it again during the cooldown', () => {
    const world = armed();
    step(world, { shieldPressed: true });
    const active = stepUntil(world, 'shield', 'cooldown');
    expect(active[0]).toBeCloseTo(1);
    expect(falls(active)).toBe(true);
    expect(active.at(-1)).toBeLessThan(0.02);
    const cooling = stepUntil(world, 'shield', 'ready');
    expect(cooling[0]).toBeCloseTo(0);
    expect(rises(cooling)).toBe(true);
    expect(cooling.at(-1)).toBeGreaterThan(0.98);
  });

  it('empty the Ion Pulse at once and fill it during the cooldown', () => {
    const world = armed();
    step(world, { ionPressed: true });
    expect(stepUntil(world, 'ionPulse', 'cooldown').every((v) => v === 0)).toBe(true);
    const cooling = stepUntil(world, 'ionPulse', 'ready');
    expect(cooling[0]).toBeCloseTo(0);
    expect(rises(cooling)).toBe(true);
  });

  it('reach the page as the lit share of each ring', () => {
    const world = armed();
    step(world, { ionPressed: true });
    new Hud().update(world);
    const lit = (id: string): string => byId(id, HTMLElement).style.getPropertyValue('--charge');
    expect(lit('power-shield')).toBe('1.00');
    expect(lit('power-ionPulse')).toBe('0.00');
  });
});

describe('plates', () => {
  it('show the name on the plate of the rank', () => {
    showPilotTag('NOVA', { rank: 'elite', role: null });
    expect(byId('hud-pilot-item', HTMLElement).dataset['rank']).toBe('elite');
    expect(byId('hud-pilot', HTMLElement).textContent).toBe('NOVA');
    expect(byId('hud-pilot-role', HTMLElement).dataset['role']).toBeUndefined();
  });

  it('show the role beside the rank, and none after signing out', () => {
    showPilotTag('NOVA', { rank: 'ace', role: 'tester' });
    expect(byId('hud-pilot-role', HTMLElement).dataset['role']).toBe('tester');
    showPilotTag('NOVA', { rank: 'rookie', role: null });
    expect(byId('hud-pilot-role', HTMLElement).dataset['role']).toBeUndefined();
  });

  it('tell the mode icon which game mode is played', () => {
    const hud = new Hud();
    const mode = (): string | undefined => byId('hud-row', HTMLElement).dataset['mode'];
    hud.update(newWorld());
    expect(mode()).toBe('campaign');
    hud.update(newWorld({ mode: 'endless' }));
    expect(mode()).toBe('endless');
  });
});

describe('star gauges', () => {
  const gauge = (id: string) => {
    const item = byId(id, HTMLElement);
    return { hidden: item.hidden, seconds: item.querySelector('.power-seconds')?.textContent, charge: item.style.getPropertyValue('--charge') };
  };

  it('show only while the star works, with the seconds left', () => {
    const world = armed();
    const hud = new Hud();
    const { freeze, starPower } = world.config.rules.powerups;
    hud.update(world);
    expect(gauge('power-freeze').hidden).toBe(true);
    expect(gauge('power-starPower').hidden).toBe(true);

    world.freeze = freeze.duration;
    world.player.starPower = starPower.duration / 2;
    hud.update(world);
    expect(gauge('power-freeze')).toEqual({ hidden: false, seconds: String(freeze.duration), charge: '1.00' });
    expect(gauge('power-starPower')).toEqual({ hidden: false, seconds: String(starPower.duration / 2), charge: '0.50' });

    world.freeze = 0;
    world.player.starPower = 0;
    hud.update(world);
    expect(gauge('power-freeze').hidden).toBe(true);
    expect(gauge('power-starPower').hidden).toBe(true);
  });

  it('keep the freeze gauge while a boss is still slowed', () => {
    const world = armed();
    world.bossSlow = 0.4;
    new Hud().update(world);
    expect(gauge('power-freeze')).toMatchObject({ hidden: false, seconds: '1' });
  });
});

describe('ranks', () => {
  const joinedAt = Date.UTC(2025, 5, 15);
  const veteran: RankFacts = { registered: true, campaignCompleted: true, fullyUpgraded: true, joinedAt, given: null };
  const later = Date.UTC(2026, 5, 16);

  it('give way to the rank staff gave, but only with an account', () => {
    expect(pilotRank({ ...veteran, given: 'pilot' }, later)).toBe('pilot');
    expect(pilotRank({ ...veteran, campaignCompleted: false, given: 'elite' }, later)).toBe('elite');
    expect(pilotRank({ ...veteran, registered: false, given: 'elite' }, later)).toBe('rookie');
  });

  it('need each step before the next one', () => {
    expect(pilotRank({ ...veteran, registered: false }, later)).toBe('rookie');
    expect(pilotRank({ ...veteran, campaignCompleted: false }, later)).toBe('pilot');
    expect(pilotRank({ ...veteran, fullyUpgraded: false }, later)).toBe('ace');
    expect(pilotRank(veteran, later)).toBe('veteran');
  });

  it('make an Elite Ace a Veteran only after more than one year', () => {
    expect(pilotRank(veteran, Date.UTC(2026, 5, 15))).toBe('elite');
    expect(pilotRank(veteran, Date.UTC(2026, 5, 15) + 1)).toBe('veteran');
    expect(pilotRank({ ...veteran, joinedAt: null }, later)).toBe('elite');
  });
});
