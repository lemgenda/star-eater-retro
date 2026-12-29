/** The points where shots, beam and flames start: one table for each style, ten sliders for the one on show. */
import { shipAppearanceConfig } from '../shared/ship-appearance.ts';
import { VISUAL_STYLE_IDS, type VisualStyleId } from '../shared/visual-styles.ts';
import { byId } from '../js/modules/ui/dom.ts';
import { mirroredMount, mountSliders, type MountSliders, type MountTable } from './workbench-config.ts';

type SliderId = keyof MountSliders;
export type MountTables = Record<VisualStyleId, MountTable>;

const SLIDERS = Object.keys(mountSliders(shipAppearanceConfig.mounts.retro)) as SliderId[];

/** The table with one slider moved. The other points stay exactly as they are, also ones the sliders cannot show. */
function moved({ modules, engine }: MountTable, id: SliderId, value: number): MountTable {
  const now = { ...mountSliders({ modules, engine }), [id]: value };
  switch (id) {
    case 'mountNoseX':
    case 'mountNoseY':
      return { modules: { ...modules, noseBlasters: mirroredMount(now.mountNoseX, now.mountNoseY) }, engine };
    case 'mountWingX':
    case 'mountWingY':
      return { modules: { ...modules, innerWingBlasters: mirroredMount(now.mountWingX, now.mountWingY) }, engine };
    case 'mountTipX':
    case 'mountTipY':
      return { modules: { ...modules, wingTipLasers: mirroredMount(now.mountTipX, now.mountTipY) }, engine };
    case 'mountThirdX':
      return { modules: { ...modules, thirdNoseBlaster: modules.thirdNoseBlaster.map((point, at) => (at === 0 ? { ...point, x: value } : point)) }, engine };
    case 'mountEmitterX':
      return { modules: { ...modules, noseEmitter: modules.noseEmitter.map((point, at) => (at === 0 ? { ...point, x: value } : point)) }, engine };
    case 'mountEngineX':
      return { modules, engine: { ...engine, x: value } };
    case 'mountEngineY':
      return { modules, engine: { ...engine, y: value } };
  }
}

export class MountEditor {
  readonly tables: MountTables = Object.fromEntries(VISUAL_STYLE_IDS.map((style) => [style, structuredClone(shipAppearanceConfig.mounts[style])])) as MountTables;
  #style: VisualStyleId = 'retro';

  constructor(changed: () => void) {
    for (const id of SLIDERS) {
      byId(id, HTMLInputElement).addEventListener('input', ({ target }) => {
        const value = Number((target as HTMLInputElement).value);
        this.tables[this.#style] = moved(this.current, id, value);
        byId(`val-${id}`, HTMLElement).textContent = value.toFixed(2);
        changed();
      });
    }
    this.#render();
  }

  /** The table of the style on show. */
  get current(): MountTable {
    return this.tables[this.#style];
  }

  show(style: VisualStyleId): void {
    this.#style = style;
    this.#render();
  }

  /** Take the tables of a file. */
  apply(tables: Partial<MountTables>): void {
    Object.assign(this.tables, structuredClone(tables));
    this.#render();
  }

  #render(): void {
    const sliders = mountSliders(this.current);
    for (const id of SLIDERS) {
      byId(id, HTMLInputElement).value = String(sliders[id]);
      byId(`val-${id}`, HTMLElement).textContent = sliders[id].toFixed(2);
    }
  }
}
