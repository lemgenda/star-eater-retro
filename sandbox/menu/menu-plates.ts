/** The prepared pictures of the round menu in Futuristic: each segment plain, under the pointer and lit. */
const PLATES = {
  /** The hub always shines a little. */
  hub: {
    plain: new URL('../../assets/images/styles/futuristic/sandbox/hub.webp', import.meta.url).href,
    hover: new URL('../../assets/images/styles/futuristic/sandbox/hub-lit.webp', import.meta.url).href,
    lit: new URL('../../assets/images/styles/futuristic/sandbox/hub-lit.webp', import.meta.url).href,
  },
  ring: {
    plain: new URL('../../assets/images/styles/futuristic/sandbox/ring.webp', import.meta.url).href,
    hover: new URL('../../assets/images/styles/futuristic/sandbox/ring-hover.webp', import.meta.url).href,
    lit: new URL('../../assets/images/styles/futuristic/sandbox/ring-lit.webp', import.meta.url).href,
  },
  /** For up to ten parts, and for eleven. */
  wide: {
    plain: new URL('../../assets/images/styles/futuristic/sandbox/fan-34.webp', import.meta.url).href,
    hover: new URL('../../assets/images/styles/futuristic/sandbox/fan-34-hover.webp', import.meta.url).href,
    lit: new URL('../../assets/images/styles/futuristic/sandbox/fan-34-lit.webp', import.meta.url).href,
  },
  narrow: {
    plain: new URL('../../assets/images/styles/futuristic/sandbox/fan-31.webp', import.meta.url).href,
    hover: new URL('../../assets/images/styles/futuristic/sandbox/fan-31-hover.webp', import.meta.url).href,
    lit: new URL('../../assets/images/styles/futuristic/sandbox/fan-31-lit.webp', import.meta.url).href,
  },
} as const;

export type PlateKind = keyof typeof PLATES;
export type PlateState = keyof (typeof PLATES)['ring'];

export const plateUrl = (kind: PlateKind, state: PlateState): string => PLATES[kind][state];
