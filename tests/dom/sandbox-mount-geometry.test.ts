/**
 * @vitest-environment jsdom
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { byId } from '../../js/modules/ui/dom.ts';
import { MountEditor } from '../../sandbox/mount-editor.ts';
import { shipAppearanceConfig } from '../../shared/ship-appearance.ts';

const page = readFileSync(join(process.cwd(), 'sandbox', 'starship-sandbox.html'), 'utf8');
const factory = shipAppearanceConfig.mounts;

const slider = (id: string): HTMLInputElement => byId(id, HTMLInputElement);
function move(id: string, value: string): void {
  slider(id).value = value;
  slider(id).dispatchEvent(new Event('input', { bubbles: true }));
}

const changed = vi.fn();
let mounts: MountEditor;

beforeEach(() => {
  const { body } = new DOMParser().parseFromString(page, 'text/html');
  document.body.replaceChildren(body.querySelector('#panel-parts') ?? '');
  changed.mockClear();
  mounts = new MountEditor(changed);
});

describe('sandbox mount geometry round-trip', () => {
  it('opens with the tables of the game and shows the ones of the style', () => {
    expect(mounts.tables).toEqual(factory);
    mounts.show('futuristic');
    expect(mounts.current).toEqual(factory.futuristic);
    expect(slider('mountEngineX').value).toBe(String(factory.futuristic.engine.x));
    expect(byId('val-mountEngineX', HTMLElement).textContent).toBe(factory.futuristic.engine.x.toFixed(2));
  });

  it('positions Futuristic weapon sheet layers from the active presentation modules', () => {
    expect(page).toContain('centeredShipModuleMount(presentationById.projectileWeapon, activeMountTable)');
    expect(page).toContain('centeredShipModuleMount(presentationById.beamWeapon, activeMountTable)');
  });

  it('keeps uneven pairs of a file until their own slider is moved', () => {
    const uneven = structuredClone(factory.futuristic);
    uneven.modules.noseBlasters = [{ x: 0.21, y: -0.08 }, { x: 0.34, y: 0.19 }];
    uneven.modules.innerWingBlasters = [{ x: -0.12, y: 0.2 }, { x: -0.04, y: 0.31 }];
    mounts.apply({ futuristic: uneven });
    mounts.show('futuristic');
    move('mountEngineX', '-0.4');
    expect(mounts.current).toEqual({ ...uneven, engine: { ...uneven.engine, x: -0.4 } });
    move('mountNoseX', '0.3');
    const [left, right] = mounts.current.modules.noseBlasters;
    expect([left?.x, right?.x]).toEqual([0.3, 0.3]);
    expect(left?.y).toBeCloseTo(-(right?.y ?? NaN));
    expect(mounts.current.modules.innerWingBlasters).toEqual(uneven.modules.innerWingBlasters);
  });

  it.each([
    ['mountNoseX', 'noseBlasters'], ['mountNoseY', 'noseBlasters'],
    ['mountWingX', 'innerWingBlasters'], ['mountWingY', 'innerWingBlasters'],
    ['mountTipX', 'wingTipLasers'], ['mountTipY', 'wingTipLasers'],
    ['mountThirdX', 'thirdNoseBlaster'], ['mountEmitterX', 'noseEmitter'],
  ] as const)('%s moves only %s, of the style on show', (id, module) => {
    mounts.show('modern');
    move(id, '0.11');
    expect(changed).toHaveBeenCalledOnce();
    expect(slider(id).value).toBe('0.11');
    const { [module]: now, ...others } = mounts.tables.modern.modules;
    const { [module]: before, ...same } = factory.modern.modules;
    expect(now).not.toEqual(before);
    expect(others).toEqual(same);
    expect(mounts.tables.modern.engine).toEqual(factory.modern.engine);
    expect(mounts.tables.retro).toEqual(factory.retro);
    expect(mounts.tables.futuristic).toEqual(factory.futuristic);
  });

  it('never writes into the numbers of the game', () => {
    const before = structuredClone(factory);
    for (const id of ['mountEngineX', 'mountEngineY', 'mountNoseX']) move(id, '0.4');
    expect(factory).toEqual(before);
  });
});
