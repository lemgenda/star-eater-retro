/** The five layers of depth every background has, and how they move against the ship. */
export const LAYERS = ['base', 'stars', 'gas', 'galaxy', 'object'] as const;
export type LayerId = (typeof LAYERS)[number];

/** How many pixels a layer moves when the ship goes from the middle to an edge. The base stands still. */
export type LayerSpeeds = Readonly<Record<Exclude<LayerId, 'base'>, number>>;

/**
 * Move the layers; `x` and `y` run from -1 to 1 across the arena. The place is
 * set on each layer itself: a custom property on the background made the browser
 * recalculate the style of every tile in every frame.
 */
export function moveLayers(layers: Readonly<Record<LayerId, HTMLElement>>, speeds: LayerSpeeds, x: number, y: number): void {
  const px = (way: number, speed: number): string => `${(-way * speed).toFixed(2)}px`;
  for (const id of ['stars', 'gas', 'galaxy', 'object'] as const) {
    layers[id].style.transform = `translate3d(${px(x, speeds[id])}, ${px(y, speeds[id])}, 0)`;
  }
}
