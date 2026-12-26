/** The Meteor Commander: a gold ship that holds an asteroid, and the long wreck of the battle. */
import { INK, rows, type Kit } from './kit.ts';
import { limb } from './parts.ts';

export interface MeteorLook {
  readonly damage?: boolean;
  readonly engine?: number;
  /** How far the turrets have turned. */
  readonly turn?: number;
}

export const METEOR_PAINT = { i: '#1d1a22', a: '#35313c', b: '#524c58', c: '#777080', d: '#a49dac', g: '#d9a63a', g2: '#f3d07a', g3: '#96692a', k: '#2b2a38', k2: '#474659', o: '#ff7a1e', o2: '#ffc65a', o3: '#c93a14' };

function lava(k: Kit, v: readonly number[], t: number, w = 2.4): void {
  const a = 0.7 + 0.3 * Math.sin(t * 4 + (v[0] ?? 0));
  k.fade(a * 0.45, () => { k.line(METEOR_PAINT.o3, w * 3.4, v); });
  k.line(METEOR_PAINT.o, w * 1.5, v);
  k.fade(a, () => { k.line(METEOR_PAINT.o2, w * 0.6, v); });
}

function meteorEngine(k: Kit, x: number, y: number, s: number, t: number, o: number): void {
  k.place(x, y, s, -0.52, () => {
    k.fade(o, () => {
      k.poly(METEOR_PAINT.o3, [30, -17, 86 + 8 * Math.sin(t * 28 + x), 0, 30, 17], 0);
      k.poly(METEOR_PAINT.o2, '30 -9 60 0 30 9', 0);
    });
    k.poly(METEOR_PAINT.g3, '-34 -20 22 -20 34 -14 34 14 22 20 -34 20');
    k.poly(METEOR_PAINT.g, '-26 -20 14 -20 14 -4 -26 -4', 0);
    k.poly(METEOR_PAINT.k2, '14 -20 24 -20 24 20 14 20');
    k.poly(METEOR_PAINT.g2, '-26 -20 14 -20 14 -15 -26 -15', 0);
    k.oval(METEOR_PAINT.k, -34, 0, 9, 1, 20);
    k.fade(0.25 + 0.75 * o, () => {
      k.oval(METEOR_PAINT.o, -35, 0, 7, 0, 16);
      k.oval(METEOR_PAINT.o2, -36, 0, 4, 0, 10);
      k.glow(METEOR_PAINT.o, -38, 0, 30);
    });
  });
}

function turret(k: Kit, x: number, y: number, s: number, r: number): void {
  k.place(x, y, s, 0, () => {
    k.oval(METEOR_PAINT.k, 0, 3, 17, 1, 13);
    k.oval(METEOR_PAINT.g3, 0, 0, 14, 1, 11);
    k.place(0, -3, 1, r, () => {
      for (const q of [-4, 4]) {
        k.poly(METEOR_PAINT.d, [4, q - 2, 34, q - 2, 34, q + 2, 4, q + 2]);
        k.poly(METEOR_PAINT.k, [29, q - 3, 37, q - 3, 37, q + 3, 29, q + 3], 0.6);
      }
    });
    k.oval(METEOR_PAINT.c, 0, -3, 8, 1, 7);
    k.oval(METEOR_PAINT.d, -2, -5, 3.4);
  });
}

export function meteorShip(k: Kit, t: number, o: MeteorLook = {}): void {
  const D = o.damage === true;
  const e = o.engine ?? 1;
  const T = o.turn ?? 0;
  k.poly(METEOR_PAINT.a, '238 180 262 140 330 88 400 60 486 28 540 32 578 70 600 130 604 196 578 250 520 290 446 318 366 334 290 330 244 306 224 260');
  k.poly(METEOR_PAINT.b, '238 180 262 140 330 88 400 60 486 28 540 32 560 60 520 84 420 120 330 190 270 250 236 252', 0);
  k.poly(METEOR_PAINT.c, '486 28 540 32 578 70 590 112 566 126 540 96 506 76 482 60', 0);
  k.poly(METEOR_PAINT.c, '262 262 330 250 420 262 470 240 520 226 510 254 440 286 360 294 290 290', 0);
  k.poly(METEOR_PAINT.b, '244 306 290 330 366 334 446 318 520 290 500 280 420 302 340 308 280 300', 0);
  for (const [x, y, r] of rows([[522, 58, 13], [556, 92, 9], [300, 276, 9], [372, 276, 13], [440, 270, 9], [330, 314, 8], [566, 176, 10], [410, 312, 7], [560, 220, 8], [262, 226, 8]])) {
    k.oval(METEOR_PAINT.i, x, y, r, 0, r * 0.72);
    k.oval(METEOR_PAINT.a, x + 1.5, y + 2, r * 0.8, 0, r * 0.52);
  }
  lava(k, [236, 196, 244, 222, 234, 244, 252, 268, 246, 290], t, 3);
  lava(k, [282, 330, 300, 308, 326, 312, 342, 300], t, 3);
  k.poly(METEOR_PAINT.o, '296 316 322 304 344 314 326 328 304 328');
  k.poly(METEOR_PAINT.o2, '308 317 322 310 332 316 322 322', 0);
  lava(k, [446, 300, 462, 276, 484, 268, 492, 246, 518, 236], t);
  lava(k, [484, 268, 508, 276, 526, 262], t, 1.8);
  lava(k, [590, 150, 574, 164, 582, 188, 566, 204], t);
  lava(k, [546, 46, 560, 58, 556, 72], t, 1.8);
  // the ship that holds the rock
  meteorEngine(k, 366, 72, 1, t, D ? e * 0.4 : e);
  meteorEngine(k, 448, 52, 0.72, t, e);
  meteorEngine(k, 530, 112, 0.95, t, D ? e * 0.2 : e);
  meteorEngine(k, 532, 196, 1.25, t, D ? e * 0.4 : e);
  for (let i = 0; i < 5; i++) {
    limb(k, [446 + i * 8, 162 + i * 3, 462 + i * 8, 184 + i * 3, 486 + i * 7, 186 + i * 4], 3.4, 3.4, [METEOR_PAINT.k, METEOR_PAINT.k2], { pieces: 6, rings: 0 });
  }
  k.poly(METEOR_PAINT.g3, '286 172 328 140 360 128 352 168 312 204 280 222 270 206');
  k.poly(METEOR_PAINT.g, '292 172 328 146 352 136 342 160 306 188 280 208', 0);
  k.poly(METEOR_PAINT.k, '292 226 312 182 358 138 398 150 392 186 364 220 336 246 306 248');
  k.poly(METEOR_PAINT.k2, '312 182 358 138 380 144 336 190 306 226 300 226', 0);
  if (D) {
    lava(k, [320, 226, 332, 210, 328, 196], t, 1.6);
  }
  k.line(INK, 1.4, '358 140 330 192 322 246');
  for (let i = 0; i < 4; i++) {
    k.fade(e, () => { k.poly(METEOR_PAINT.o, [352 + i * 8, 190 - i * 4, 357 + i * 8, 178 - i * 4, 361 + i * 8, 179 - i * 4, 356 + i * 8, 191 - i * 4], 0.7); });
  }
  k.poly(METEOR_PAINT.g3, '336 246 344 222 398 180 428 176 436 194 404 236 366 256');
  k.poly(METEOR_PAINT.g, '342 244 350 224 400 184 424 180 420 190 380 222', 0);
  for (let i = 0; i < 4; i++) {
    k.line(METEOR_PAINT.g3, 2, [404 + i * 4, 196 + i * 3, 416 + i * 4, 190 + i * 3]);
  }
  k.poly(METEOR_PAINT.g3, '438 146 500 122 540 132 546 150 516 178 476 176');
  k.poly(METEOR_PAINT.g, '438 146 500 122 540 132 524 144 480 158', 0);
  k.poly(METEOR_PAINT.g3, '366 128 384 92 440 60 504 76 508 98 474 138 420 168 392 160');
  k.poly(METEOR_PAINT.g, '366 128 384 92 440 60 504 76 470 100 420 124 398 142', 0);
  k.poly(METEOR_PAINT.g2, '384 92 440 60 456 64 398 98 378 124 370 124', 0);
  k.poly(METEOR_PAINT.g3, '398 142 420 124 424 138 404 158', 0);
  k.poly(METEOR_PAINT.k, '438 84 474 68 494 76 490 90 458 108 440 100');
  for (let i = 0; i < 6; i++) {
    k.line(METEOR_PAINT.d, 2.6, [444 + i * 7, 98 - i * 4, 452 + i * 7, 88 - i * 3]);
  }
  k.poly(METEOR_PAINT.g2, '500 74 512 80 480 134 470 138', 0.8);
  k.poly(METEOR_PAINT.k, '362 138 388 134 392 150 372 158');
  k.fade(D ? 0.3 + (Math.sin(t * 19) > 0 ? 0.5 : 0) : 1, () => {
    k.poly(METEOR_PAINT.o, '366 141 385 138 388 148 373 154', 0);
    k.poly(METEOR_PAINT.o2, '370 142 382 140 383 145 373 148', 0);
    k.glow(METEOR_PAINT.o, 378, 146, 20);
  });
  k.oval(METEOR_PAINT.g3, 408, 112, 18, 1, 14);
  k.oval(METEOR_PAINT.k2, 408, 109, 12, 1, 9);
  k.poly(METEOR_PAINT.g2, '396 110 416 100 420 106 402 116', 0.7);
  turret(k, 308, 158, 0.85, 3.1 + T * 0.1);
  turret(k, 390, 206, 1.1, 2.1 + T);
  turret(k, 494, 146, 0.9, 1 + T * 0.6);
  turret(k, 372, 78, 0.7, 3.2);
}

// the long wreck of stone in the battle
export function barge(k: Kit, t: number): void {
  for (const [x, y] of rows([[300, -54], [322, -22], [316, 14]])) {
    k.poly(METEOR_PAINT.o3, [x - 10, y - 12, x + 80 + 8 * Math.sin(t * 29 + y), y - 20, x - 6, y + 12], 0);
    k.poly(METEOR_PAINT.o2, [x - 10, y - 6, x + 44, y - 12, x - 8, y + 7], 0);
  }
  k.smoke(170, -80, t, 7, '#4a4048', '#2f2a32', 14, 24, -50);
  k.smoke(260, -90, t + 2, 7, '#4a4048', '#2f2a32', 14, 24, -50);
  k.poly(METEOR_PAINT.a, '0 20 14 -8 70 -20 104 -44 150 -58 200 -92 270 -90 312 -60 324 -14 300 26 230 34 180 52 130 60 80 84 26 92 6 66');
  k.poly(METEOR_PAINT.b, '14 -8 70 -20 104 -44 150 -58 200 -92 270 -90 300 -68 220 -50 160 -20 100 6 40 24 2 24', 0);
  k.poly(METEOR_PAINT.c, '70 -20 104 -44 150 -58 164 -54 120 -30 84 -8', 0);
  k.poly(METEOR_PAINT.g3, '166 -66 204 -92 262 -90 280 -70 236 -48 190 -42');
  k.poly(METEOR_PAINT.g, '166 -66 204 -92 262 -90 240 -72 196 -58', 0);
  k.poly(METEOR_PAINT.k2, '200 -96 252 -98 262 -86 210 -82');
  k.poly(METEOR_PAINT.g3, '218 -110 240 -110 246 -98 214 -97');
  k.fade(1, () => { k.poly(METEOR_PAINT.o, '206 -90 254 -93 256 -89 208 -86', 0); });
  k.poly(METEOR_PAINT.k, '204 -18 252 -34 262 8 214 24');
  k.poly(METEOR_PAINT.o, '214 -10 246 -20 250 0 220 10', 0.7);
  for (let i = 0; i < 4; i++) {
    limb(k, [196 + i * 2, -10 + i * 8, 184, 0 + i * 8, 176, 16 + i * 6], 3, 3, [METEOR_PAINT.k, METEOR_PAINT.k2], { pieces: 5, rings: 0 });
  }
  k.poly(METEOR_PAINT.i, '2 28 40 22 74 44 70 78 30 88 10 66');
  k.fade(0.75 + 0.25 * Math.sin(t * 9), () => {
    k.poly(METEOR_PAINT.o3, '12 34 38 30 62 48 58 72 32 78 18 62', 0);
    k.poly(METEOR_PAINT.o, '22 40 38 38 52 50 48 66 34 68', 0);
    k.poly(METEOR_PAINT.o2, '30 46 42 48 42 60 34 58', 0);
    k.glow(METEOR_PAINT.o, 38, 54, 50);
  });
  lava(k, [74, 40, 96, 26, 110, 34, 132, 12, 150, 18], t, 2);
  lava(k, [110, 34, 122, 54], t, 2);
  lava(k, [274, -60, 286, -36, 278, -18, 292, 0], t, 2.6);
  lava(k, [150, 18, 170, 34, 164, 46], t, 1.8);
  turret(k, 88, -28, 0.9, 2.9);
  turret(k, 268, -50, 1, -0.1);
  turret(k, 150, -72, 0.8, 3.5);
}
