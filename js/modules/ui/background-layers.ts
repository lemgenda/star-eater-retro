/** The five layers of depth every background has, and what a style says about each. */
export const LAYERS = ['base', 'stars', 'gas', 'galaxy', 'object'] as const;
export type LayerId = (typeof LAYERS)[number];

/** How many pixels a layer moves when the ship goes from the middle to an edge. The base stands still. */
export type LayerSpeeds = Readonly<Record<Exclude<LayerId, 'base'>, number>>;

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Box extends Size {
  readonly x: number;
  readonly y: number;
}

/** One picture of a layer. */
export interface Picture {
  readonly url: string;
  /** Where it goes in a layer of this size. */
  readonly box: (layer: Size) => Box;
  /** It covers its box, or has this share of the box's height. */
  readonly fit: 'cover' | number;
  /** Its place in the box, 0 to 1 across and down: what it is too large or too small by is shared out so. */
  readonly at: readonly [number, number];
  /** What is seen of it; its box, unless said. */
  readonly window?: (layer: Size) => Box;
  /** The share of the box over which it fades at its sides, and at its top and bottom. */
  readonly fade?: readonly [number, number];
  /** Repeated across the box. */
  readonly repeat?: boolean;
}

export interface LayerLook {
  readonly opacity: number;
  readonly brightness: number;
  readonly saturation?: number;
  /** How the pictures of the layer meet each other, and how the layer meets those below it. */
  readonly join: GlobalCompositeOperation;
  readonly blend: GlobalCompositeOperation;
  /** The colour between the pictures. */
  readonly ground?: string;
}

/** Everything a background shows at one level. */
export interface Composition {
  readonly pictures: Readonly<Record<LayerId, readonly Picture[]>>;
  readonly looks: Readonly<Record<LayerId, LayerLook>>;
  readonly speeds: LayerSpeeds;
}

/** How far a layer is moved against the ship; `way` runs from -1 to 1 across the arena. */
export const layerShift = (id: LayerId, speeds: LayerSpeeds, way: number): number => (id === 'base' ? 0 : -way * speeds[id]);
