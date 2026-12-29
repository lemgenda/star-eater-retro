/**
 * The drawn ships of the wingmen in Modern and Retro, one picture for each
 * role and flame. `wingman-presenter.ts` loads this module when the first
 * wingman flies, so the art stays out of the first download.
 */
import type { WingmanRole } from '../config/wingmen-schema.ts';
import { finishedShipSvg, shipImage, type DrawnStyle, type ShipArt } from './modern-ship-pictures.ts';
import { pixelShip, RETRO_SHIP_PIXELS } from './retro-ship-pixels.ts';
import { WINGMAN_SCALE, wingmanLook } from './wingman-look.ts';

interface Picture {
  readonly image: HTMLImageElement;
  art: ShipArt | null;
}

export class WingmanPictures {
  readonly #pictures = new Map<string, Picture>();
  readonly #ready: () => void;

  /** `ready` is called when a picture has loaded, so a paused game shows it too. */
  constructor(ready: () => void) {
    this.#ready = ready;
  }

  /** Null while the picture loads. */
  get(role: WingmanRole, style: DrawnStyle, shortFlame: boolean): ShipArt | null {
    const key = `${style}|${role}|${String(shortFlame)}`;
    const picture = this.#pictures.get(key) ?? this.#load(key, finishedShipSvg(wingmanLook(role), style, shortFlame));
    const { image } = picture;
    if (!image.complete || image.naturalWidth === 0) return null;
    // Fewer pixels, not smaller ones: they stay on the grid of the arena.
    picture.art ??= style === 'retro' ? pixelShip(image, Math.round(RETRO_SHIP_PIXELS * WINGMAN_SCALE)) : image;
    return picture.art;
  }

  #load(key: string, svg: string): Picture {
    const picture: Picture = { image: shipImage(svg), art: null };
    picture.image.onload = this.#ready;
    this.#pictures.set(key, picture);
    return picture;
  }
}
