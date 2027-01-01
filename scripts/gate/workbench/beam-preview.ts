/**
 * The beam stops at what stands in its way, and destroyed drones stay away.
 */
import { pressControl } from '../../sandbox-parts.ts';
import { SHOTS } from '../evidence.ts';
import type { BeamPreviewDebug, Workbench } from './bench.ts';
import { join } from 'node:path';

export async function beamPreview(bench: Workbench): Promise<void> {
  const { page, choose, check, setUpgrade, previewDebug } = bench;
  // Drone controls live inside a collapsed accordion; open it before using
  // the visible UI controls to isolate the shield-opacity test.
  // Use the starter single-nose beam for deterministic centre-line obstacle probes;
  // the sandbox's default rank-10 dual beams originate at the separated wing tips.
  await setUpgrade('beamDmg', '1');
  // The sandbox starts three hostile drones automatically. Remove them before
  // checking full-health shield opacity so their attacks cannot deplete the
  // shield while the browser gate samples the live canvas.
  await pressControl(page, 'clearDroneBtn');
  await pressControl(page, 'resetShipBtn');
  // A drone destroyed just before the clear must not come back after it: its
  // shots would lower the shield that the parity checks below expect full.
  const droneCount = (): Promise<number> => page.evaluate(() => (window as unknown as { __sandboxBeamPreviewDebug: { drones: unknown[] } }).__sandboxBeamPreviewDebug.drones.length);
  await pressControl(page, 'spawnDroneBtn');
  await page.evaluate(() => {
    for (const drone of (window as unknown as { __sandboxBeamPreviewDebug: { drones: { hp: number }[] } }).__sandboxBeamPreviewDebug.drones) drone.hp = 0;
  });
  await page.waitForFunction(() => (window as unknown as { __sandboxBeamPreviewDebug: { drones: unknown[] } }).__sandboxBeamPreviewDebug.drones.length === 0);
  await pressControl(page, 'clearDroneBtn');
  await page.waitForTimeout(1200);
  check((await droneCount()) === 0, 'clearing the drones must also cancel destroyed drones that are due to respawn.');
  await pressControl(page, 'resetShipBtn');
  const checkBeamPreview = async (type: 'circle' | 'rect' | 'band', state: 'live' | 'telegraph' | 'expired', gap: 'blocking' | 'aligned', expectedBlocker: string | null): Promise<void> => {
    await pressControl(page, 'clearObstaclesBtn');
    await choose('obstacleState', state);
    await choose('bandGapMode', gap);
    await previewDebug();
    await pressControl(page, type === 'circle' ? 'spawnCircleObstacleBtn' : type === 'rect' ? 'spawnRectObstacleBtn' : 'spawnBandObstacleBtn');
    if (type === 'circle' && state === 'live') {
      await page.evaluate(() => {
        const debug = (window as unknown as { __sandboxBeamPreviewDebug: BeamPreviewDebug }).__sandboxBeamPreviewDebug;
        debug.drones.push({
          x: debug.ship.x,
          y: debug.ship.y - 200,
          vx: 0,
          vy: 0,
          hp: 500,
          maxHp: 500,
          r: 12,
          cd: 99,
          beam: false,
        });
      });
    }
    await page.keyboard.press('Alt');
    await page.waitForFunction((expected) => {
      const debug = (window as unknown as { __sandboxBeamPreviewDebug?: BeamPreviewDebug }).__sandboxBeamPreviewDebug;
      return debug?.segments.some((segment) => segment.blocker === expected
        && (expected !== null || Math.hypot(segment.to.x - segment.from.x, segment.to.y - segment.from.y) > 140)) === true;
    }, expectedBlocker, { timeout: 5000 });
    const trace = await page.evaluate(() => {
      const debug = (window as unknown as { __sandboxBeamPreviewDebug: BeamPreviewDebug }).__sandboxBeamPreviewDebug;
      const segment = debug.segments.at(-1);
      return segment === undefined ? null : {
        blocker: segment.blocker,
        length: Math.hypot(segment.to.x - segment.from.x, segment.to.y - segment.from.y),
      };
    });
    check(trace !== null && trace.blocker === expectedBlocker, `${type} obstacle in ${state} state should resolve blocker ${String(expectedBlocker)}.`);
    if (type === 'circle' && state === 'live') await page.screenshot({ path: join(SHOTS, 'sandbox-beam-live-circle-occlusion.png') });
    if (trace !== null && expectedBlocker === null) check(trace.length > 140, `${type} ${state} obstacle should not truncate the beam.`);
    if (trace !== null && expectedBlocker !== null) check(trace.length < 150, `${type} live obstacle should truncate the beam before its target.`);
    if (type === 'circle' && state === 'live') {
      const behindHp = await page.evaluate(() => {
        const debug = (window as unknown as { __sandboxBeamPreviewDebug: BeamPreviewDebug }).__sandboxBeamPreviewDebug;
        return debug.drones[0]?.hp ?? -1;
      });
      check(behindHp === 500, 'a drone behind a live environmental obstacle must not take beam damage.');
      await pressControl(page, 'clearDroneBtn');
    }
    await previewDebug();
  };
  await checkBeamPreview('circle', 'live', 'blocking', 'circle');
  await checkBeamPreview('rect', 'live', 'blocking', 'rect');
  await checkBeamPreview('band', 'live', 'blocking', 'band');
  await checkBeamPreview('band', 'live', 'aligned', null);
  await checkBeamPreview('circle', 'telegraph', 'blocking', null);
  await checkBeamPreview('circle', 'expired', 'blocking', null);
  await pressControl(page, 'clearObstaclesBtn');
  await page.screenshot({ path: join(SHOTS, 'sandbox-beam-environmental-obstacles.png') });
}
