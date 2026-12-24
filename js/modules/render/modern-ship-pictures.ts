/**
 * The ship of Modern as pictures: one for each combination of steps, parts
 * and colours the run reaches. `player-painter.ts` loads this module when
 * Modern first draws a ship, so the art stays out of the first download.
 */
import santaArt from '../../../assets/images/styles/modern/ships/santa.svg?raw';
import { buildModernShipPicture } from '../../../shared/modern-ship-parts.ts';
import { buildShipPresentation } from '../../../shared/ship-presentation.ts';
import type { ShipMountTable } from '../../../shared/ship-mount-geometry.ts';
import { drawnWeapons, fliesSanta, type ShipLook } from '../accounts/ship-look.ts';
import type { ShipLayer } from './ship-layers.ts';
import { MOUNT_TABLES } from './ship-mounts.ts';
import { BEAM_CORE, ION_COLOUR, WEAPON_COLOUR } from './ship-module-painter.ts';

/** Enough for the changes of a few moments: thrust, cell empty or full, one more step. */
const KEPT = 24;
const LAST_STEP = 10;

/** The SVG of the ship; the sandbox shows the same. */
export function modernShipSvg(layers: readonly ShipLayer[], look: ShipLook, mounts: ShipMountTable = MOUNT_TABLES.modern, shortFlame = false): string {
  // Each weapon has the colour of what it fires.
  const { blaster, beams, ion } = drawnWeapons(look, 'modern');
  const port = beams[0].colour ?? WEAPON_COLOUR.beam;
  return buildModernShipPicture({
    layers,
    mounts,
    design: look.modernDesign,
    hull: look.hull,
    decal: look.decal,
    blaster: blaster.colour ?? WEAPON_COLOUR.blaster,
    beams: [port, beams[1]?.colour ?? port],
    ion: ion.colour ?? ION_COLOUR,
    beamCore: BEAM_CORE,
    shortFlame,
    ...(fliesSanta(look, 'modern') ? { ownHull: { id: 'santa', svg: santaArt } } : {}),
  });
}

/** The chosen ship at the first and at the last step, for the hangar. */
export function modernShipPreview(look: ShipLook): readonly [string, string] {
  const at = (step: number): string => modernShipSvg(buildShipPresentation({
    style: 'modern', hullColour: look.hull, decalColour: look.decal,
    engineRank: step, hullRank: step, beamRank: step, blasterRank: step, ionCoreRank: step, shieldRank: step,
    beamVisible: true, beamAnimation: 'idle', blasterVisible: true, blasterAnimation: 'idle',
    shieldVisible: false, thrusting: true, hullHit: false, blasterTracks: {}, beamTracks: {},
    innerWingBlasters: step === LAST_STEP, thirdNoseBlaster: step === LAST_STEP, wingTipLasers: step === LAST_STEP,
  }), look);
  return [at(1), at(LAST_STEP)];
}

export class ModernShipPictures {
  readonly #images = new Map<string, HTMLImageElement>();
  readonly #ready: () => void;
  #last: HTMLImageElement | null = null;

  /** `ready` is called when a picture has loaded, so a paused game shows it too. */
  constructor(ready: () => void) {
    this.#ready = ready;
  }

  /** The picture for these layers; the one before it while it loads, and null before the first. */
  get(layers: readonly ShipLayer[], look: ShipLook, shortFlame: boolean): HTMLImageElement | null {
    const parts = layers.filter((layer) => layer.visible && layer.id !== 'shield')
      .map((layer) => `${layer.id}${String(layer.variation)}${layer.modules.map((module) => module.id).join()}`);
    const key = [look.modernDesign, look.hull, look.decal, ...Object.values(look.weaponColours), fliesSanta(look, 'modern'), shortFlame, ...parts].join('|');
    const image = this.#images.get(key) ?? this.#load(key, modernShipSvg(layers, look, MOUNT_TABLES.modern, shortFlame));
    if (image.complete && image.naturalWidth > 0) this.#last = image;
    return this.#last;
  }

  #load(key: string, svg: string): HTMLImageElement {
    const image = new Image();
    image.onload = this.#ready;
    image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    this.#images.set(key, image);
    const oldest = this.#images.keys().next();
    if (this.#images.size > KEPT && oldest.done !== true) this.#images.delete(oldest.value);
    return image;
  }
}
