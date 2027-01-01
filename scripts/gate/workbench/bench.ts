/**
 * The workbench page under test and the hands that work it.
 */
import { showControl } from '../../sandbox-parts.ts';
import { problems, productionShipFixtures, SHOTS } from '../evidence.ts';
import { join } from 'node:path';
import type { Page } from 'playwright';

export const label = 'sandbox/starship-sandbox.html';

// Exercise live circle/rectangle/band occlusion and telegraph/expired pass-through
// against the real canvas frame loop. The sandbox exposes only this focused
// collision trace so the browser gate can assert the segment actually drawn.
export interface BeamPreviewDebug {
  ship: { x: number; y: number; angle: number; vx: number; vy: number; beamOn: boolean; beamTimer: number };
  segments: { from: { x: number; y: number }; to: { x: number; y: number }; blocker: string | null }[];
  drones: { x: number; y: number; vx: number; vy: number; hp: number; maxHp: number; r: number; cd: number; beam: boolean }[];
}

export const expectedDesigns = ['comet', 'hunter', 'shadow', 'striker', 'thunder', 'santa', 'starfighter', 'battlestar', 'scout', 'interceptor', 'white', 'black', 'blue', 'cherry'];
export const expectedAliases: Record<string, string> = { white: 'hunter', black: 'shadow', blue: 'comet', cherry: 'striker' };
// Each fixed Futuristic chassis owns its own orientation and mapper settings.
export const expected: Record<string, string> = { comet: 'down', hunter: 'down', shadow: 'down', striker: 'down', thunder: 'down' };

export interface Workbench {
  readonly page: Page;
  readonly origin: string;
  readonly check: (condition: boolean, message: string) => void;
  /** Saves a picture at the size of an upright phone. */
  readonly captureMobile: (filename: string) => Promise<void>;
  readonly waitForActiveSheets: (preset: string) => Promise<void>;
  readonly hidden: (id: string) => Promise<boolean>;
  readonly choose: (id: string, value: string) => Promise<void>;
  readonly setRange: (id: string, value: string) => Promise<void>;
  readonly setUpgrade: (id: string, value: string) => Promise<void>;
  readonly centerSandboxShip: () => Promise<void>;
  /** The ship must have the layers the game gave it at the same rank. */
  readonly compareProductionFixture: (style: 'retro' | 'modern' | 'futuristic', rank: number) => Promise<void>;
  readonly resetSandboxPresentation: () => Promise<void>;
  /** Stands the ship still in the middle, with its beam off. */
  readonly previewDebug: () => Promise<void>;
}

export function openBench(page: Page, origin: string): Workbench {
  const captureMobile = async (filename: string): Promise<void> => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => { window.scrollTo(0, 0); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(SHOTS, filename) });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.waitForTimeout(250);
  };
  const waitForActiveSheets = async (preset: string): Promise<void> => {
    await page.waitForFunction<boolean, string>(
      (expectedPreset) => {
        const selected = (document.querySelector<HTMLSelectElement>('#chassisPreset'))?.value;
        return selected === expectedPreset && document.querySelectorAll('#file-list .mini-btn.active[data-slot="top"]').length === 1;
      },
      preset,
      { timeout: 30000 },
    );
  };
  const hidden = async (id: string): Promise<boolean> => Boolean(await page.locator(`#${id}`).evaluate((el) => (el as HTMLElement).hidden));
  const choose = async (id: string, value: string): Promise<void> => {
    await showControl(page, id);
    await page.locator(`#${id}`).selectOption(value);
  };
  const setRange = async (id: string, value: string): Promise<void> => { await page.locator(`#${id}`).evaluate((el, next) => { const input = el as HTMLInputElement; input.value = next; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); }, value); };
  const check = (condition: boolean, message: string): void => { if (!condition) problems.push(`${label}: ${message}`); };
  const setUpgrade = async (id: string, value: string): Promise<void> => {
    await showControl(page, `upgrade-${id}`);
    await page.locator(`input[data-k="${id}"]`).evaluate((el, next) => {
      const input = el as HTMLInputElement;
      input.value = next;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  };
  const centerSandboxShip = async (): Promise<void> => page.evaluate(() => {
    const debug = (window as unknown as {
      __sandboxBeamPreviewDebug?: { ship: { x: number; y: number; vx: number; vy: number; angle: number; angVel: number; bank: number } };
    }).__sandboxBeamPreviewDebug;
    const arena = document.getElementById('arena');
    if (debug === undefined || arena === null) throw new Error('Sandbox ship-centering fixture is unavailable');
    debug.ship.x = arena.clientWidth / 2;
    debug.ship.y = arena.clientHeight / 2;
    debug.ship.vx = 0;
    debug.ship.vy = 0;
    debug.ship.angle = -Math.PI / 2;
    debug.ship.angVel = 0;
    debug.ship.bank = 0;
  });
  const compareProductionFixture = async (style: 'retro' | 'modern' | 'futuristic', rank: number): Promise<void> => {
    const fixture = productionShipFixtures.get(style + '|' + String(rank));
    if (fixture === undefined) {
      problems.push(label + ': missing production ship fixture for ' + style + ' rank ' + String(rank));
      return;
    }
    const c = fixture.controls;
    await setUpgrade('hull', String(c.hull));
    await setUpgrade('shield', String(c.shield));
    await setUpgrade('engine', String(c.engine));
    await setUpgrade('projDmg', String(c.projDmg));
    await setUpgrade('projRate', String(c.projRate));
    await setUpgrade('projRange', String(c.projRange));
    await setUpgrade('projSpeed', String(c.projSpeed));
    await setUpgrade('beamDmg', String(c.beamDmg));
    await setUpgrade('beamWidth', String(c.beamWidth));
    await setUpgrade('beamReach', String(c.beamReach));
    await setUpgrade('beamSpeed', String(c.beamSpeed));
    await setUpgrade('ionPower', String(c.ionPower));
    // Match the live production fixture's active presentation flags as well
    // as its progression ranks: thrusting, shield raised, blaster firing and
    // beam firing. The sandbox owns these transient demo states separately.
    await page.evaluate(() => {
      const ship = (window as unknown as { __sandboxBeamPreviewDebug?: { ship: { shieldOn: boolean; beamOn: boolean; beamClosing: boolean; fireTimer: number } } }).__sandboxBeamPreviewDebug?.ship;
      if (ship === undefined) throw new Error('Sandbox live ship fixture is unavailable');
      ship.shieldOn = true;
      ship.beamOn = true;
      ship.beamClosing = false;
      ship.fireTimer = 1;
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true }));
    });
    await page.waitForTimeout(150);
    const sandboxSignature = await page.evaluate(() => {
      const layers = (window as unknown as { __sandboxShipPresentation?: { id: string; variation: number; visible: boolean; animation: string; modules: { id: string; variation: number }[] }[] }).__sandboxShipPresentation ?? [];
      return layers.filter((layer) => layer.id !== 'decal').map((layer) => [layer.id, layer.variation, layer.visible, layer.animation, layer.modules.map((module) => module.id + ':' + String(module.variation)).join(',')].join(':')).join('|');
    });
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', bubbles: true })));
    if (sandboxSignature !== fixture.signature) problems.push(label + ': ' + style + ' sandbox ship layers differ from production at mastery rank ' + String(rank) + '\\n  production: ' + fixture.signature + '\\n  sandbox:    ' + sandboxSignature);
  };
  const resetSandboxPresentation = async (): Promise<void> => {
    await page.evaluate(() => {
      const ship = (window as unknown as { __sandboxBeamPreviewDebug?: { ship: { beamOn: boolean; beamClosing: boolean; beamSweep: number; beamTimer: number; fireTimer: number } } }).__sandboxBeamPreviewDebug?.ship;
      if (ship !== undefined) {
        ship.beamOn = false;
        ship.beamClosing = false;
        ship.beamSweep = 0;
        ship.beamTimer = 0;
        ship.fireTimer = 0;
      }
    });
  };
  const previewDebug = (): Promise<void> => page.evaluate(() => {
    const debug = (window as unknown as { __sandboxBeamPreviewDebug: BeamPreviewDebug }).__sandboxBeamPreviewDebug;
    const arena = document.getElementById('arena');
    if (arena === null) throw new Error('Sandbox arena is unavailable');
    debug.ship.x = arena.clientWidth / 2;
    debug.ship.y = arena.clientHeight / 2;
    debug.ship.angle = -Math.PI / 2;
    debug.ship.vx = 0;
    debug.ship.vy = 0;
    debug.ship.beamOn = false;
    debug.ship.beamTimer = 0;
  });
  return { page, origin, captureMobile, waitForActiveSheets, hidden, choose, setRange, check, setUpgrade, centerSandboxShip, compareProductionFixture, resetSandboxPresentation, previewDebug };
}
