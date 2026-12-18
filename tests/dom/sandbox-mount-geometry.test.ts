import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const sandbox = readFileSync(join(ROOT, 'sandbox', 'starship-sandbox.html'), 'utf8');
interface MountPoint { x: number; y: number }
interface MountTable {
  modules: {
    noseBlasters: MountPoint[];
    innerWingBlasters: MountPoint[];
    wingTipLasers: MountPoint[];
    [moduleId: string]: MountPoint[];
  };
}
interface AppearanceConfig {
  mounts: {
    futuristic: MountTable;
  };
}
const appearance = JSON.parse(
  readFileSync(join(ROOT, 'data', 'ship-appearance.json'), 'utf8')
) as unknown as AppearanceConfig;

describe('sandbox mount geometry round-trip', () => {
  it('uses full production mount tables as the import/export source of truth', () => {
    expect(sandbox).toContain('const mountTablesByStyle = Object.fromEntries(');
    expect(sandbox).toContain('mountTablesByStyle[style] = structuredClone(config.mounts[style])');
    expect(sandbox).toContain('map(style => [style, structuredClone(mountTablesByStyle[style])])');
    expect(sandbox).toContain('mountTables: mountTablesByStyle');
    expect(sandbox).toContain('saved.mountTables &&');
  });

  it('positions Futuristic weapon sheet layers from the active presentation modules', () => {
    expect(sandbox).toContain('centeredShipModuleMount(presentationById.projectileWeapon, activeMountTable)');
    expect(sandbox).toContain('centeredShipModuleMount(presentationById.beamWeapon, activeMountTable)');
  });

  it('preserves asymmetric paired points until that specific module is edited', () => {
    const asymmetric = structuredClone(appearance.mounts.futuristic);
    asymmetric.modules.noseBlasters = [{ x: 0.21, y: -0.08 }, { x: 0.34, y: 0.19 }];
    asymmetric.modules.innerWingBlasters = [{ x: -0.12, y: 0.2 }, { x: -0.04, y: 0.31 }];
    asymmetric.modules.wingTipLasers = [{ x: -0.28, y: 0.33 }, { x: -0.17, y: 0.41 }];

    expect(asymmetric.modules.noseBlasters).toEqual([
      { x: 0.21, y: -0.08 },
      { x: 0.34, y: 0.19 }
    ]);
    expect(sandbox).toContain('table.modules.innerWingBlasters = mirroredMount(');
    expect(sandbox).toContain('table.modules.wingTipLasers = mirroredMount(');
    expect(sandbox).toContain('table.modules.noseBlasters = mirroredMount(');
    expect(sandbox).toContain('mountTablesByStyle[style] = structuredClone(shipAppearanceDefaults.mounts[style])');
  });

  it('updates only the module represented by an edited geometry control', () => {
    expect(sandbox).toContain('function updateMountTableFromControl(id)');
    expect(sandbox).toContain("table.modules.thirdNoseBlaster = [{ ...table.modules.thirdNoseBlaster[0], x: value }]");
    expect(sandbox).toContain("table.modules.noseEmitter = [{ ...table.modules.noseEmitter[0], x: value }]");
    expect(sandbox).toContain('table.engine = { ...table.engine, x: value }');
    expect(sandbox).toContain('table.engine = { ...table.engine, y: value }');
    expect(sandbox).toContain('updateMountTableFromControl(id)');
  });
});
