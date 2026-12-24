/**
 * The four ships of Modern. Each body is an icon of Game-icons.net (CC BY 3.0,
 * found on Iconify), cut into its separate shapes so that each takes its own
 * colour and the outer ones bolt on with the Structural Integrity steps. The
 * nose points up; the axis is at x = 256.
 */
import type { ModernShipDesign } from './ship-designs.ts';

export type PanelPaint = 'hull' | 'decal' | 'steel' | 'glass';

export interface ShipPanel {
  readonly paint: PanelPaint;
  /** The Structural Integrity step that adds the panel. */
  readonly from: number;
  /** Where the port shape joins the ship; it grows from there with the steps. */
  readonly root?: { readonly x: number; readonly y: number };
  /** Port and starboard shape, or one shape across the axis. */
  readonly shapes: readonly string[];
}

/** A pair of nozzles beside the axis (one when `dx` is 0), from the engine mount. */
export interface Jets {
  readonly dx: number;
  readonly dy: number;
  readonly scale: number;
}

export interface ShipBody {
  /** Size of the growing panels at the first step. */
  readonly start: number;
  /** Fits the icon to the mounts, which all ships share. */
  readonly scale: number;
  readonly shift: number;
  /** Height of the ion core on the axis. */
  readonly core: number;
  /** The wing weapons need struts, as they lie beside the hull. */
  readonly struts: boolean;
  readonly jets: Jets;
  /** Two more nozzles from engine step 5. */
  readonly outerJets: Jets;
  /** Back to front. */
  readonly panels: readonly ShipPanel[];
}

export const SHIP_BODIES: Readonly<Record<ModernShipDesign, ShipBody>> = {
  // game-icons:starfighter
  starfighter: {
    start: 0.62,
    scale: 1,
    shift: 0,
    core: 277,
    struts: false,
    jets: { dx: 36, dy: 52, scale: 1 },
    outerJets: { dx: 96, dy: 30, scale: 0.72 },
    panels: [
      // Wings
      {
        paint: 'hull',
        from: 1,
        root: { x: 150, y: 270 },
        shapes: [
          'M176.63 29C148.28 58.81 115.299 96.145 87.199 133.61c-32.774 43.7-57.814 88.07-61.609 115.721l105.706 26.426c2.423-83.416 27.743-164.682 45.332-246.762z',
          'M335.37 29c19.444 82.462 39.362 163.183 45.332 246.762L486.41 249.33c-3.795-27.652-28.835-72.022-61.61-115.72c-28.099-37.466-61.08-74.8-89.427-104.616z',
        ],
      },
      // Outer wing plates
      {
        paint: 'decal',
        from: 3,
        root: { x: 130, y: 290 },
        shapes: [
          'M39.06 271.25c19.713 24.978 40.743 50.236 58.359 75.86c9.945 14.464 18.821 29.098 25.643 43.954l6.935-97.08z',
          'M472.94 271.25l-90.937 22.734l6.935 97.08c6.822-14.856 15.698-29.49 25.643-43.955c17.616-25.623 38.646-50.88 58.36-75.859z',
        ],
      },
      // Wing pods
      {
        paint: 'steel',
        from: 6,
        shapes: [
          'M55 80.21v67.19a859 859 0 0 1 17.8-24.59l.2-.262V80.21z',
          'M439 80.21v42.338l.2.262A859 859 0 0 1 457 147.4V80.21z',
        ],
      },
      // Nose lance
      {
        paint: 'steel',
        from: 9,
        shapes: [
          'M247 112.21v52.648c5.93-4.323 12.122-3.717 18 0V112.21z',
        ],
      },
      // Inner wings
      {
        paint: 'decal',
        from: 1,
        shapes: [
          'M151.96 239.12l-13.855 193.973L180.09 412.1l-14.213-63.96l45.889-30.591l-8.15-48.91z',
          'M360.04 239.12l-51.656 29.518l-8.153 48.91l45.89 30.592l-14.214 63.959l41.988 20.994z',
        ],
      },
      // Tail
      {
        paint: 'hull',
        from: 1,
        shapes: [
          'M215.01 337.02l-28.887 19.257l18.43 82.932H231v-48h16v-46h-30.625z',
          'M296.99 337.02l-1.365 8.189H265v46h16v48h26.447l18.43-82.932z',
        ],
      },
      // Fuselage
      {
        paint: 'hull',
        from: 1,
        shapes: [
          'M256 180.86c-9.092 6.936-16.603 16.958-22.553 25.674c-4.776 7.036-9.08 14.404-12.068 20.695c-2.887 6.078-4.215 11.405-4.307 12.674l14.553 87.307h48.75l14.553-87.307c-.092-1.27-1.42-6.596-4.307-12.674c-2.989-6.291-7.292-13.66-12.068-20.695c-7.091-9.554-13.257-18.898-22.553-25.674',
        ],
      },
      // Cockpit
      {
        paint: 'glass',
        from: 1,
        shapes: [
          'M246 212.21h20l14 36h-48z',
        ],
      },
    ],
  },
  // game-icons:spaceship
  battlestar: {
    start: 0.66,
    scale: 0.94,
    shift: 30,
    core: 305,
    struts: false,
    jets: { dx: 40, dy: 64, scale: 1 },
    outerJets: { dx: 106, dy: 12, scale: 0.72 },
    panels: [
      // Wings
      {
        paint: 'hull',
        from: 1,
        root: { x: 182, y: 260 },
        shapes: [
          'M175.75 238.5l6.266 20.887L82.2 368.279L29.5 262.873z',
          'M336.25 238.5L482.5 262.873L429.799 368.28L329.98 259.385z',
        ],
      },
      // Wing plates
      {
        paint: 'decal',
        from: 3,
        root: { x: 192, y: 300 },
        shapes: [
          'M188.04 279.46l12.355 41.183l-84.556 37.582z',
          'M323.96 279.46l72.201 78.765l-84.556-37.582z',
        ],
      },
      // Wing pods
      {
        paint: 'steel',
        from: 5,
        root: { x: 172, y: 240 },
        shapes: [
          'M58.69 203.26l13.194 34.304l-30.016 5.002l-13.478-29.205z',
          'M453.31 203.26l30.3 10.101l-13.478 29.205l-30.016-5.001z',
        ],
      },
      // Rear pods
      {
        paint: 'steel',
        from: 8,
        root: { x: 182, y: 330 },
        shapes: [
          'M124.4 374.12l8.266 21.489l-16.387 8.193l-9.984-21.635z',
          'M387.6 374.12l18.105 8.047l-9.984 21.635l-16.387-8.193z',
        ],
      },
      // Shoulders
      {
        paint: 'steel',
        from: 1,
        shapes: [
          'M230.75 206.23l-34.568 37.709l-8.715-29.053z',
          'M281.25 206.23l43.283 8.658l-8.715 29.052z',
        ],
      },
      // Tail
      {
        paint: 'hull',
        from: 1,
        shapes: [
          'M205.61 338.02L217.305 377H247v62h-47.973l-22.062-88.246z',
          'M306.39 338.02l28.646 12.732L312.973 439H265v-62h29.695z',
        ],
      },
      // Keel
      {
        paint: 'decal',
        from: 1,
        shapes: [
          'M256 205.32l53.8 58.692L281.306 359h-50.61L202.2 264.012z',
        ],
      },
      // Hood
      {
        paint: 'hull',
        from: 1,
        shapes: [
          'M265 34l47.898 35.924l61.563 123.123l-8.057 32.23l-24.943-4.158l3.16-10.533l2.842-9.473L256 182.823l-91.463 18.29l6.002 20.006l-24.943 4.156l-8.057-32.228L199.1 69.926L247 34v56h-39l-16 32l64 38l64-38l-16-32h-39z',
        ],
      },
      // Cockpit
      {
        paint: 'glass',
        from: 1,
        shapes: [
          'M206 90h100l12 32-62 38-62-38z',
        ],
      },
    ],
  },
  // game-icons:scout-ship
  scout: {
    start: 0.72,
    scale: 1,
    shift: 0,
    core: 258,
    struts: true,
    jets: { dx: 0, dy: 20, scale: 1 },
    outerJets: { dx: 112, dy: -140, scale: 0.72 },
    panels: [
      // Outer arms
      {
        paint: 'decal',
        from: 3,
        root: { x: 200, y: 200 },
        shapes: [
          'M203.2 28.18C137.2 69.46 103.8 127.8 83.44 189c-20.38 61.1-28.39 125.3-44.11 180.3l17.3 5c16.28-57 24.27-120.8 43.87-179.7c19.7-58.8 50.3-112.44 112.3-151.15z',
          'M308.8 28.18l-9.6 15.27c62 38.71 92.6 92.35 112.3 151.15c19.6 58.9 27.6 122.7 43.8 179.7l17.4-5c-15.8-55-23.8-119.2-44.2-180.3c-20.3-61.2-53.7-119.54-119.7-160.82',
        ],
      },
      // Wings
      {
        paint: 'hull',
        from: 1,
        root: { x: 200, y: 200 },
        shapes: [
          'M189 81.28c-19.3 16.09-39.5 43.92-54.9 76.42c-14.5 30.6-24.8 65.3-28 98c19.6-13.4 38.3-15.9 54.7-10.4c11.9 4 22.3 11.1 32 19.5c-5.7-20.8-11.1-40.8-15.5-58.6c-6.1-24.5-10.3-44.4-10.3-58.4v-3.7l2.6-2.7c8.6-8.6 21.9-22.5 38.3-33.6c-7-7.7-13.2-16.32-18.9-26.52',
          'M323 81.28c-5.7 10.19-11.9 18.82-18.9 26.52c16.4 11.1 29.7 25 38.3 33.6l2.6 2.7v3.7c0 14-4.2 33.9-10.3 58.4c-4.4 17.8-9.8 37.8-15.5 58.6c9.7-8.4 20.1-15.5 32-19.5c16.4-5.5 35.1-3 54.7 10.4c-3.2-32.7-13.5-67.4-28-98c-15.4-32.5-35.6-60.33-54.9-76.42',
        ],
      },
      // Fuselage
      {
        paint: 'hull',
        from: 1,
        shapes: [
          'M256 108.8c-24.7 0-54.1 26.2-70.7 42.6c.6 10.8 4.1 28.8 9.4 50.5c6 24 14 52.5 22 81.5c14.7 53.5 29.6 107.8 31.8 143.4h15c2.2-35.6 17.1-89.9 31.8-143.4c8-29 16-57.5 22-81.5c5.3-21.7 8.8-39.7 9.4-50.5c-16.6-16.4-46-42.6-70.7-42.6',
        ],
      },
      // Cockpit
      {
        paint: 'glass',
        from: 1,
        shapes: [
          'M256 131.8c32 0 48 32 48 32l-16 32c-32-16-32-16-64 0l-16-32s16-32 48-32',
        ],
      },
      // Spine
      {
        paint: 'decal',
        from: 1,
        shapes: [
          'M247 227.8h18v80h-18z',
        ],
      },
    ],
  },
  // game-icons:interceptor-ship
  interceptor: {
    start: 0.8,
    scale: 0.9,
    shift: 35,
    core: 297,
    struts: false,
    jets: { dx: 17, dy: 82, scale: 1 },
    outerJets: { dx: 126, dy: 10, scale: 0.72 },
    panels: [
      // Rear fins
      {
        paint: 'decal',
        from: 3,
        shapes: [
          'M130.1 324.9c-8.8 4.8-17.7 9.8-26.5 15l-9.96 148.9l25.56-76.6z',
          'M381.9 324.9l10.9 87.3l25.6 76.6l-10-148.9c-8.8-5.1-17.7-10.2-26.5-15',
        ],
      },
      // Wing plates
      {
        paint: 'decal',
        from: 4,
        shapes: [
          'M86.99 92.76l-46 23.04v91.4c7.7-20.9 16.71-41.6 27.04-61.2c5.87-11.1 12.2-22 18.96-32.4z',
          'M425 92.76v20.84c6.8 10.4 13.1 21.3 19 32.4c10.3 19.6 19.3 40.2 27 61.1v-91.3z',
        ],
      },
      // Wing pods
      {
        paint: 'steel',
        from: 6,
        shapes: [
          'M54.99 46.2v42.42l18-9V46.2z',
          'M439 46.2v33.42l18 8.99V46.2z',
        ],
      },
      // Boom
      {
        paint: 'steel',
        from: 1,
        shapes: [
          'M215 286.5c-7.4 2.3-15.2 5.1-23.1 8.3l8.2 49.5l30.9 16.5v124.4h16v-103h18v103h16V360.8l30.9-16.5l8.2-49.5c-7.9-3.2-15.7-6-23.1-8.3v40.7h-82z',
        ],
      },
      // Dome
      {
        paint: 'hull',
        from: 1,
        root: { x: 256, y: 200 },
        shapes: [
          'M256 23.2c-75.5 0-132.9 56.75-172.05 131.2c-35.92 68.2-55.33 150.3-58.34 211.4c36.08-21.9 74.59-45.9 112.19-65.6c26.8-14 52.8-25.8 77.2-32.7v-33l41-41l41 41v33c24.4 6.9 50.4 18.7 77.2 32.7c37.6 19.7 76.1 43.7 112.2 65.6c-3-61.1-22.4-143.2-58.4-211.4c-39.1-74.45-96.5-131.2-172-131.2',
        ],
      },
      // Cockpit
      {
        paint: 'glass',
        from: 1,
        root: { x: 256, y: 200 },
        shapes: [
          'M203.8 53.2h104.4l82.7 99.2l-11.4 13.6c-72.5-41.8-176.6-39.8-247.1 0l-11.3-13.6z',
        ],
      },
      // Reactor cover
      {
        paint: 'decal',
        from: 1,
        shapes: [
          'M256 218.9l-23 23v67.3h46v-67.3z',
        ],
      },
    ],
  },
};
