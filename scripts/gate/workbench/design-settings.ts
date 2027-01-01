/**
 * Each Futuristic design keeps its own settings.
 */
import { showControl } from '../../sandbox-parts.ts';
import { SHOTS } from '../evidence.ts';
import { type BeamPreviewDebug, expected, type Workbench } from './bench.ts';
import { join } from 'node:path';

export async function designSettings(bench: Workbench): Promise<void> {
  const { page, captureMobile, waitForActiveSheets, hidden, choose, setRange, check, setUpgrade, previewDebug } = bench;
  // Drones are gone, so the full-health baseline remains stable.
  // The sandbox mount-geometry selector is intentionally independent of
  // visual style. Match production's Futuristic mount table for this parity
  // pass rather than leaving the sandbox's Retro default selected.

  // Use six deliberately different ranks so the browser gate proves that
  // each sheet row selects its own component's progression column.
  await setUpgrade('engine', '2');
  await setUpgrade('hull', '4');
  await setUpgrade('shield', '7');
  await setUpgrade('projDmg', '6');
  await setUpgrade('beamDmg', '8');
  await setUpgrade('ionPower', '3');
  check(!(await hidden('chassisPresetRow')), 'Futuristic 3D must show the chassis preset.');
  check(await hidden('hullColorRow') && await hidden('decalColorRow'), 'Futuristic 3D must hide editable hull and decal colours.');
  await previewDebug();
  await page.screenshot({ path: join(SHOTS, 'sandbox-futuristic-hunter.png') });
  for (const [preset, orientation] of Object.entries(expected)) {
    await choose('chassisPreset', preset);
    await waitForActiveSheets(preset);
    // Mapper controls live in the second accordion; open it explicitly
    // before changing orientation, shield placement, or crosshair settings.
    // Drones and enemy projectiles were cleared above, so shield HP remains
    // at the repaired baseline throughout the preset loop.
    check((await page.locator('#orientation').inputValue()) === orientation, `${preset} hull orientation should load from its own preset settings.`);
    await setRange('shieldY', preset === 'hunter' ? '12' : '0');
    await setRange('shieldScale', preset === 'striker' ? '160' : '145');
    await showControl(page, 'showCrosshair');
    await page.locator('#showCrosshair').setChecked(preset === 'shadow');
    await page.locator('#orientation').dispatchEvent('change');
    await page.evaluate(() => {
      const target = window as unknown as { __shipDrawRotations: number[]; __shipDrawAlphas: number[]; __shipDrawSources: number[]; __shipDrawSourceY: number[]; __shipDrawSourceX: number[]; __shipDrawDestinationX: number[]; __shipDrawDestinationY: number[]; __shipDrawDestinationW: number[]; __shipDrawDestinationH: number[]; __shipDrawCompositeOperations: GlobalCompositeOperation[] };
      target.__shipDrawRotations.length = 0;
      target.__shipDrawAlphas.length = 0;
      target.__shipDrawSources.length = 0;
      target.__shipDrawSourceY.length = 0;
      target.__shipDrawSourceX.length = 0;
      target.__shipDrawDestinationX.length = 0;
      target.__shipDrawDestinationY.length = 0;
      target.__shipDrawDestinationW.length = 0;
      target.__shipDrawDestinationH.length = 0;
      target.__shipDrawCompositeOperations.length = 0;
    });
    await page.waitForFunction(() => ((window as unknown as { __shipDrawRotations?: number[] }).__shipDrawRotations?.length ?? 0) >= 6);
    const draws = await page.evaluate(() => {
      const target = window as unknown as { __shipDrawRotations: number[]; __shipDrawAlphas: number[]; __shipDrawSources: number[]; __shipDrawSourceY: number[]; __shipDrawSourceX: number[]; __shipDrawDestinationX: number[]; __shipDrawDestinationY: number[]; __shipDrawDestinationW: number[]; __shipDrawDestinationH: number[]; __shipDrawCompositeOperations: GlobalCompositeOperation[] };
      const groups = new Map<number, { x: number; y: number; dx: number; dy: number; dw: number; dh: number; alpha: number; composite: GlobalCompositeOperation; rotation: number }[]>();
      target.__shipDrawSources.forEach((source, index) => {
        const values = groups.get(source) ?? [];
        values.push({ x: target.__shipDrawSourceX[index] ?? 0, y: target.__shipDrawSourceY[index] ?? 0, dx: target.__shipDrawDestinationX[index] ?? 0, dy: target.__shipDrawDestinationY[index] ?? 0, dw: target.__shipDrawDestinationW[index] ?? 0, dh: target.__shipDrawDestinationH[index] ?? 0, alpha: target.__shipDrawAlphas[index] ?? 0, composite: target.__shipDrawCompositeOperations[index] ?? 'source-over', rotation: target.__shipDrawRotations[index] ?? 0 });
        groups.set(source, values);
      });
      const sheetDraws = [...groups.values()].sort((a, b) => b.length - a.length)[0] ?? [];
      const rows = [...new Set(sheetDraws.map((draw) => draw.y))].sort((a, b) => a - b);
      const shieldY = rows[1];
      const shieldDraws = sheetDraws.filter((draw) => draw.y === shieldY);
      const rowColumns = rows.map((y) => [...new Set(sheetDraws.filter((draw) => draw.y === y).map((draw) => draw.x))]);
      const rowDestinations = rows.map((y) => sheetDraws.filter((draw) => draw.y === y).at(-1) ?? null);
      return { rotations: target.__shipDrawRotations.slice(-6), shieldAlphas: shieldDraws.map((draw) => draw.alpha), shieldComposites: shieldDraws.map((draw) => draw.composite), shieldRotations: shieldDraws.map((draw) => draw.rotation), sheetRowCount: rows.length, rowColumns, rowDestinations };
    });
    const expectedHullRotation = orientation === 'up' ? 2 : 1;
    check(draws.rowDestinations[0]?.rotation === expectedHullRotation, `${preset} hull sprite should follow its own configured orientation.`);
    check(draws.rotations.length === 6, `${preset} should compose all six independently upgradeable ship layers.`);
    check(draws.sheetRowCount === 6, `${preset} should draw all six distinct ship-sheet component rows.`);
    check(draws.rowColumns.length === 6 && draws.rowColumns.every((columns) => columns.length === 1), `${preset} should keep one stable progression column per component row.`);
    check(new Set(draws.rowColumns.map((columns) => columns[0])).size === 6, `${preset} should use six distinct progression columns for the six independently ranked components.`);
    check(draws.shieldAlphas.length > 0 && draws.shieldAlphas.every((alpha) => Math.abs(alpha - 1) < 0.001), `${preset} shield sprite should use full opacity at full shield integrity.`);
    check(draws.shieldComposites.length > 0 && draws.shieldComposites.every((composite) => composite === 'source-over'), `${preset} shield sprite should use normal source-over compositing like the production renderer.`);
    const expectedShieldRotation = preset === 'shadow' ? 2 : 1;
    check(draws.shieldRotations.length > 0 && draws.shieldRotations.every((rotation) => rotation === expectedShieldRotation), `${preset} shield sprite should follow its configured orientation independently of the hull.`);
    if (preset === 'hunter') {
      // Perturb the Futuristic mount anchors and verify that the rendered
      // engine/projectile/beam sheet destinations move by the expected
      // (-y, x) transform. This catches stale or wrong-style mount tables.
      const original = {
        engineX: await page.locator('#mountEngineX').inputValue(),
        engineY: await page.locator('#mountEngineY').inputValue(),
        noseX: await page.locator('#mountNoseX').inputValue(),
        wingX: await page.locator('#mountWingX').inputValue(),
        thirdX: await page.locator('#mountThirdX').inputValue(),
        emitterX: await page.locator('#mountEmitterX').inputValue(),
        tipX: await page.locator('#mountTipX').inputValue(),
      };
      const shifted = (value: string): string => String(Number(value) + 0.10);
      await setRange('mountEngineX', '-0.16');
      await setRange('mountEngineY', '0.10');
      // Move every physical anchor for each active weapon layer equally.
      // The sheet artwork is now centred on the active module set, which
      // may be nose, wing, or combined mounts depending on progression.
      await setRange('mountNoseX', shifted(original.noseX));
      await setRange('mountWingX', shifted(original.wingX));
      await setRange('mountThirdX', shifted(original.thirdX));
      await setRange('mountEmitterX', shifted(original.emitterX));
      await setRange('mountTipX', shifted(original.tipX));
      await page.evaluate(() => {
        const target = window as unknown as { __shipDrawRotations: number[]; __shipDrawAlphas: number[]; __shipDrawSources: number[]; __shipDrawSourceY: number[]; __shipDrawSourceX: number[]; __shipDrawDestinationX: number[]; __shipDrawDestinationY: number[]; __shipDrawDestinationW: number[]; __shipDrawDestinationH: number[]; __shipDrawCompositeOperations: GlobalCompositeOperation[] };
        target.__shipDrawRotations.length = 0;
        target.__shipDrawAlphas.length = 0;
        target.__shipDrawSources.length = 0;
        target.__shipDrawSourceY.length = 0;
        target.__shipDrawSourceX.length = 0;
        target.__shipDrawDestinationX.length = 0;
        target.__shipDrawDestinationY.length = 0;
        target.__shipDrawDestinationW.length = 0;
        target.__shipDrawDestinationH.length = 0;
        target.__shipDrawCompositeOperations.length = 0;
      });
      await page.waitForFunction(() => ((window as unknown as { __shipDrawRotations?: number[] }).__shipDrawRotations?.length ?? 0) >= 6, null, { timeout: 5000 });
      const moved = await page.evaluate(() => {
        const target = window as unknown as { __shipDrawSources: number[]; __shipDrawSourceY: number[]; __shipDrawDestinationX: number[]; __shipDrawDestinationY: number[]; __shipDrawDestinationW: number[]; __shipDrawDestinationH: number[] };
        const groups = new Map<number, { y: number; dx: number; dy: number; dw: number; dh: number }[]>();
        target.__shipDrawSources.forEach((source, index) => {
          const values = groups.get(source) ?? [];
          values.push({ y: target.__shipDrawSourceY[index] ?? 0, dx: target.__shipDrawDestinationX[index] ?? 0, dy: target.__shipDrawDestinationY[index] ?? 0, dw: target.__shipDrawDestinationW[index] ?? 0, dh: target.__shipDrawDestinationH[index] ?? 0 });
          groups.set(source, values);
        });
        const sheetDraws = [...groups.values()].sort((a, b) => b.length - a.length)[0] ?? [];
        const rows = [...new Set(sheetDraws.map((draw) => draw.y))].sort((a, b) => a - b);
        return rows.map((y) => sheetDraws.filter((draw) => draw.y === y).at(-1) ?? null);
      });
      const baseline = draws.rowDestinations;
      const hullSize = (baseline[2]?.dw ?? 0) / 0.62;
      const close = (actual: number, expected: number): boolean => Math.abs(actual - expected) < 0.15;
      check(baseline.length === 6 && moved.length === 6 && hullSize > 0, 'Futuristic mount-offset probe should capture all six sheet rows.');
      if (baseline[2] != null && moved[2] != null && baseline[3] != null && moved[3] != null && baseline[4] != null && moved[4] != null) {
        check(close(moved[2].dx - baseline[2].dx, -0.10 * hullSize), 'Futuristic engine mount Y should shift the engine sheet layer along canvas X.');
        check(close(moved[2].dy - baseline[2].dy, 0.20 * hullSize), 'Futuristic engine mount X should shift the engine sheet layer along canvas Y.');
        check(close(moved[3].dy - baseline[3].dy, 0.10 * hullSize), 'Futuristic nose-blaster mount X should shift the projectile sheet layer along canvas Y.');
        check(close(moved[4].dy - baseline[4].dy, 0.10 * hullSize), 'Futuristic nose-emitter mount X should shift the beam sheet layer along canvas Y.');
      }
      await setRange('mountEngineX', original.engineX);
      await setRange('mountEngineY', original.engineY);
      await setRange('mountNoseX', original.noseX);
      await setRange('mountWingX', original.wingX);
      await setRange('mountThirdX', original.thirdX);
      await setRange('mountEmitterX', original.emitterX);
      await setRange('mountTipX', original.tipX);
    }
    // Reset the live preview to the actual arena centre before visual capture;
    // prior movement/beam probes must not leave the next chassis clipped at an edge.
    await previewDebug();
    const previewPosition = await page.evaluate(() => {
      const ship = (window as unknown as { __sandboxBeamPreviewDebug: BeamPreviewDebug }).__sandboxBeamPreviewDebug.ship;
      const arena = document.getElementById('arena');
      if (arena === null) throw new Error('Sandbox arena is unavailable');
      return { dx: Math.abs(ship.x - arena.clientWidth / 2), dy: Math.abs(ship.y - arena.clientHeight / 2) };
    });
    check(previewPosition.dx < 1 && previewPosition.dy < 1, `${preset} preview ship should be centred before visual capture.`);
    await page.screenshot({ path: join(SHOTS, `sandbox-futuristic-${preset}.png`) });
    if (preset === 'comet') await captureMobile('sandbox-futuristic-comet-mobile.png');

    check((await page.locator('#telemetry').textContent())?.includes('_topdown.webp') === true, `${preset} should render the single top-down sheet while banking.`);
  }
}
