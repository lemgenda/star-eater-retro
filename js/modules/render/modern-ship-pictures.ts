/**
 * The ships of Modern and Retro as pictures: one for each combination of
 * steps, parts and colours the run reaches. Modern shows the SVG itself, Retro
 * the same ship in pixels (`retro-ship-pixels.ts`). `player-painter.ts` loads
 * this module when one of the two first draws a ship, so the art stays out of
 * the first download.
 */
import santaArt from '../../../assets/images/styles/modern/ships/santa.svg?raw';
import { buildModernShipPicture } from '../../../shared/modern-ship-parts.ts';
import { buildShipPresentation } from '../../../shared/ship-presentation.ts';
import { partLayoutOf } from '../../../shared/ship-appearance.ts';
import type { PartLayout } from '../../../shared/ship-part-layout.ts';
import type { ShipMountTable } from '../../../shared/ship-mount-geometry.ts';
import { drawnWeapons, fliesSanta, type ShipLook } from '../accounts/ship-look.ts';
import type { ShipLayer } from './ship-layers.ts';
import { MOUNT_TABLES } from './ship-mounts.ts';
import { pixelShip } from './retro-ship-pixels.ts';
import { BEAM_CORE, ION_COLOUR, WEAPON_COLOUR } from './ship-module-painter.ts';

/** Enough for the changes of a few moments: thrust, cell empty or full, one more step. */
const KEPT = 24;
const LAST_STEP = 10;
/** Retro has one colour to choose; the second colour of its ships is always this one. */
const RETRO_DECAL = '#f4f4ff';

/** The styles whose ship is drawn from its parts. */
export type DrawnStyle = 'modern' | 'retro';

/** The SVG of the ship; the sandbox shows the same. */
export function modernShipSvg(layers: readonly ShipLayer[], look: ShipLook, mounts: ShipMountTable = MOUNT_TABLES.modern, shortFlame = false, style: DrawnStyle = 'modern', layout: PartLayout = partLayoutOf(style)): string {
  // Each weapon has the colour of what it fires.
  const { blaster, beams, ion } = drawnWeapons(look, style);
  const port = beams[0].colour ?? WEAPON_COLOUR.beam;
  return buildModernShipPicture({
    layers,
    mounts,
    design: look.modernDesign,
    hull: look.hull,
    decal: style === 'retro' ? RETRO_DECAL : look.decal,
    blaster: blaster.colour ?? WEAPON_COLOUR.blaster,
    beams: [port, beams[1]?.colour ?? port],
    ion: ion.colour ?? ION_COLOUR,
    beamCore: BEAM_CORE,
    shortFlame,
    layout,
    ...(fliesSanta(look, style) ? { ownHull: { id: 'santa', svg: santaArt } } : {}),
  });
}

/** The chosen ship with every upgrade, for the hangar. */
export const finishedShipSvg = (look: ShipLook, style: DrawnStyle, shortFlame = false): string => modernShipSvg(buildShipPresentation({
  style: 'modern', hullColour: look.hull, decalColour: look.decal ?? RETRO_DECAL,
  engineRank: LAST_STEP, hullRank: LAST_STEP, beamRank: LAST_STEP, blasterRank: LAST_STEP, ionCoreRank: LAST_STEP, shieldRank: LAST_STEP,
  beamVisible: true, beamAnimation: 'idle', blasterVisible: true, blasterAnimation: 'idle',
  shieldVisible: false, thrusting: true, hullHit: false, blasterTracks: {}, beamTracks: {},
  innerWingBlasters: true, thirdNoseBlaster: true, wingTipLasers: true,
}), look, MOUNT_TABLES[style], shortFlame, style);

/** An image of the SVG; the size lets every browser paint it on a canvas. */
export function shipImage(svg: string): HTMLImageElement {
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(svg.replace('<svg ', '<svg width="512" height="512" '))}`;
  return image;
}

export type ShipArt = HTMLImageElement | HTMLCanvasElement;

interface Picture {
  readonly image: HTMLImageElement;
  art: ShipArt | null;
}

export class ModernShipPictures {
  readonly #pictures = new Map<string, Picture>();
  readonly #ready: () => void;
  readonly #style: DrawnStyle;
  #last: ShipArt | null = null;

  /** `ready` is called when a picture has loaded, so a paused game shows it too. */
  constructor(ready: () => void, style: DrawnStyle = 'modern') {
    this.#ready = ready;
    this.#style = style;
  }

  /** The picture for these layers; the one before it while it loads, and null before the first. */
  get(layers: readonly ShipLayer[], look: ShipLook, shortFlame: boolean, mounts: ShipMountTable = MOUNT_TABLES[this.#style], layout: PartLayout = partLayoutOf(this.#style)): ShipArt | null {
    const parts = layers.filter((layer) => layer.visible && layer.id !== 'shield')
      .map((layer) => `${layer.id}${String(layer.variation)}${layer.modules.map((module) => module.id).join()}`);
    const moved = (mounts === MOUNT_TABLES[this.#style] ? '' : JSON.stringify(mounts)) + (layout === partLayoutOf(this.#style) ? '' : JSON.stringify(layout));
    const key = [look.modernDesign, look.hull, look.decal, ...Object.values(look.weaponColours), fliesSanta(look, this.#style), shortFlame, moved, ...parts].join('|');
    const picture = this.#pictures.get(key) ?? this.#load(key, modernShipSvg(layers, look, mounts, shortFlame, this.#style, layout));
    const { image } = picture;
    if (image.complete && image.naturalWidth > 0) this.#last = picture.art ??= this.#style === 'retro' ? pixelShip(image) : image;
    return this.#last;
  }

  #load(key: string, svg: string): Picture {
    const picture: Picture = { image: shipImage(svg), art: null };
    picture.image.onload = this.#ready;
    this.#pictures.set(key, picture);
    const oldest = this.#pictures.keys().next();
    if (this.#pictures.size > KEPT && oldest.done !== true) this.#pictures.delete(oldest.value);
    return picture;
  }
}
