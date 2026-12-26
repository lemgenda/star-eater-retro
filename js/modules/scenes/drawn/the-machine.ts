/** The Machine: a war robot with rotary guns and missile pods. */
import { INK, rows, type Kit } from './kit.ts';

export interface MachineLook {
  readonly damage?: boolean;
  /** The time at which the missile pods are empty. */
  readonly shot?: number;
  readonly spin?: number;
  readonly hot?: number;
  readonly eyes?: number;
  readonly jet?: number;
  readonly aim?: number;
}

export const MACHINE_PAINT = { i: '#171a29', a: '#2b3046', b: '#424a67', c: '#5f6a8d', d: '#8a96b8', o: '#ff8a2e', o2: '#ffd27a', o3: '#d9501e', y: '#f0b429' };

function gatling(k: Kit, x: number, y: number, s: number, r: number, spin: number, hot: number): void {
  k.place(x, y, s, r, () => {
    k.poly(MACHINE_PAINT.b, '-34 -20 14 -20 22 -14 22 14 14 20 -34 20');
    k.poly(MACHINE_PAINT.c, '-34 -20 14 -20 22 -14 22 -8 -34 -9', 0);
    k.poly(MACHINE_PAINT.a, '-26 -30 6 -30 6 -20 -26 -20');
    k.oval(MACHINE_PAINT.o, -14, -25, 3);
    for (let i = 0; i < 5; i++) {
      const v = Math.sin(spin + i * 1.257) * 11;
      k.poly(i % 2 ? MACHINE_PAINT.c : MACHINE_PAINT.d, [20, v - 3.4, 98, v - 3.4, 98, v + 3.4, 20, v + 3.4], 0.7);
    }
    for (const q of [38, 66, 94]) {
      k.poly(MACHINE_PAINT.a, [q, -16, q + 7, -16, q + 7, 16, q, 16]);
    }
    if (hot) {
      k.fade(hot, () => { k.poly(MACHINE_PAINT.o, '94 -15 101 -15 101 15 94 15', 0); });
    }
  });
}

function pod(k: Kit, x: number, y: number, s: number, r: number, empty: boolean): void {
  k.place(x, y, s, r, () => {
    k.poly(MACHINE_PAINT.a, '30 -32 46 -24 46 30 30 38');
    k.poly(MACHINE_PAINT.b, '-32 -34 30 -32 30 38 -32 32');
    k.poly(MACHINE_PAINT.c, '-32 -34 30 -32 46 -24 -16 -30', 0.8);
    for (let i = 0; i < 9; i++) {
      const a = -19 + i % 3 * 18;
      const b = -18 + Math.floor(i / 3) * 19;
      k.oval(MACHINE_PAINT.i, a, b, 7.4, 1);
      if (!empty) {
        k.oval(i % 2 ? '#b83a2a' : '#d9553a', a, b, 4.6);
      }
    }
  });
}

export function warMachine(k: Kit, t: number, o: MachineLook = {}): void {
  const D = o.damage === true;
  const e = (o.eyes ?? 1);
  const sp = o.spin ?? 0;
  const B = Math.sin(t * 1.6) * 2;
  k.fade(o.jet ?? 1, () => {
    k.poly(MACHINE_PAINT.o3, [486, 196, 514, 190, 524, 262 + 8 * Math.sin(t * 27), 500, 240], 0);
    k.poly(MACHINE_PAINT.o2, '492 198 508 194 512 236', 0);
  });
  // legs
  k.poly(MACHINE_PAINT.a, '352 262 396 262 390 304 366 344 356 400 296 400 306 330');
  k.poly(MACHINE_PAINT.b, '340 272 384 270 372 310 344 336 316 330 312 304');
  k.poly(MACHINE_PAINT.c, '340 272 384 270 376 284 330 290', 0);
  k.poly(MACHINE_PAINT.b, '300 336 350 342 346 400 286 400');
  k.oval(MACHINE_PAINT.d, 330, 334, 9, 1);
  k.poly(MACHINE_PAINT.a, '424 262 474 252 506 306 516 344 528 400 460 400 456 330');
  k.poly(MACHINE_PAINT.b, '432 262 482 256 508 300 506 330 470 338 446 312');
  k.poly(MACHINE_PAINT.c, '432 262 482 256 490 270 440 278', 0);
  k.poly(MACHINE_PAINT.b, '464 340 514 332 530 400 460 400');
  k.oval(MACHINE_PAINT.d, 486, 334, 9, 1);
  k.poly(MACHINE_PAINT.a, '374 230 446 226 448 262 432 300 410 318 392 300 374 264');
  for (let i = 0; i < 4; i++) {
    k.line(MACHINE_PAINT.c, 3, [384 + i, 240 + i * 9, 440 - i * 2, 237 + i * 9]);
  }
  k.poly(MACHINE_PAINT.b, '366 268 402 280 446 262 456 280 424 300 412 326 398 300 366 288');
  k.poly(MACHINE_PAINT.y, '404 286 418 283 416 294 406 296', 0.7);
  // shoulder pods
  const emptied = D || t > (o.shot ?? Infinity);
  k.poly(MACHINE_PAINT.a, '344 100 366 100 366 134 344 134');
  pod(k, 340, 74 + B, 0.86, -0.12, emptied);
  k.poly(MACHINE_PAINT.a, '462 74 484 74 484 112 462 112');
  pod(k, 474, 48 + B, 1, 0.06, emptied);
  // left arm of the picture with the long gun
  k.poly(MACHINE_PAINT.a, '286 172 322 176 312 224 282 232');
  k.place(306, 176, 1, (o.aim ?? 0), () => {
    k.place(-306, -176, 1, 0, () => {
      k.poly(MACHINE_PAINT.b, '272 214 314 206 328 246 300 268 262 260');
      k.poly(MACHINE_PAINT.c, '272 214 314 206 318 218 268 230', 0);
      gatling(k, 272, 276, 1.1, 2.52, sp, o.hot ?? 0);
      k.poly(MACHINE_PAINT.a, '246 246 276 236 288 258 262 276 244 268');
      for (let i = 0; i < 4; i++) {
        k.line(MACHINE_PAINT.i, 2, [250 + i * 8, 250 + i, 256 + i * 8, 266 + i]);
      }
    });
  });
  // right arm
  k.poly(MACHINE_PAINT.a, '512 150 546 154 556 204 528 212');
  k.poly(MACHINE_PAINT.b, '522 196 572 190 590 224 580 262 538 262 522 232');
  k.poly(MACHINE_PAINT.c, '522 196 572 190 578 204 526 212', 0);
  gatling(k, 566, 268, 0.9, 1.7, -sp, o.hot ?? 0);
  k.poly(MACHINE_PAINT.a, '530 222 560 218 566 242 540 252 528 244');
  for (let i = 0; i < 4; i++) {
    k.line(MACHINE_PAINT.i, 2, [534 + i * 7, 224 - i, 538 + i * 7, 242 - i]);
  }
  // chest
  k.poly(MACHINE_PAINT.b, '326 160 352 140 480 108 508 132 498 186 464 224 420 240 380 236 344 212');
  k.poly(MACHINE_PAINT.c, '326 160 352 140 480 108 498 124 436 150 392 160 352 168 332 176', 0);
  k.poly(MACHINE_PAINT.d, '352 168 392 160 386 198 358 196');
  k.poly(MACHINE_PAINT.d, '436 150 492 128 488 172 446 188');
  k.poly(MACHINE_PAINT.c, '392 160 436 150 446 188 420 206 396 204 386 198');
  for (let i = 0; i < 4; i++) {
    k.fade(e, () => { k.poly(MACHINE_PAINT.o, [448, 164 - i * 0 + i * 6, 484, 152 + i * 6, 484, 155 + i * 6, 448, 167 + i * 6], 0.6); });
  }
  k.poly(MACHINE_PAINT.i, '362 200 392 202 400 222 386 238 366 230 358 214');
  k.fade(0.3 + 0.7 * e, () => {
    k.poly(MACHINE_PAINT.o3, '365 204 389 206 395 221 384 233 368 226 363 214', 0);
    k.poly(MACHINE_PAINT.o, '369 208 386 209 390 220 382 228 371 223', 0);
    k.poly(MACHINE_PAINT.o2, '373 211 382 212 384 219 377 221', 0);
    k.glow(MACHINE_PAINT.o, 378, 218, 38 * (0.6 + 0.4 * e));
  });
  k.oval(MACHINE_PAINT.a, 436, 222, 11, 1);
  k.oval(MACHINE_PAINT.d, 436, 222, 6);
  k.line(INK, 1.3, '352 168 360 196');
  k.line(INK, 1.3, '414 156 420 206');
  for (const [x, y] of rows([[358, 176], [384, 170], [452, 152], [484, 140]])) {
    k.oval(MACHINE_PAINT.a, x, y, 1.8);
  }
  // shoulders
  k.poly(MACHINE_PAINT.b, '270 156 296 132 342 126 350 150 336 184 284 184');
  k.poly(MACHINE_PAINT.d, '270 156 296 132 342 126 346 138 304 146 284 164', 0);
  k.poly(MACHINE_PAINT.y, '288 172 330 172 329 180 287 180', 0.7);
  for (let i = 0; i < 4; i++) {
    k.poly(INK, [290 + i * 10, 180, 294 + i * 10, 172, 299 + i * 10, 172, 295 + i * 10, 180], 0);
  }
  k.poly(MACHINE_PAINT.b, '482 108 524 94 562 108 566 142 528 166 490 152');
  k.poly(MACHINE_PAINT.d, '482 108 524 94 562 108 526 116 492 122', 0);
  k.poly(MACHINE_PAINT.y, '504 148 552 138 550 146 506 156', 0.7);
  for (let i = 0; i < 4; i++) {
    k.poly(INK, [508 + i * 11, 155 - i * 2, 512 + i * 11, 147 - i * 2, 517 + i * 11, 146 - i * 2, 513 + i * 11, 154 - i * 2], 0);
  }
  k.fade(e, () => {
    k.poly(MACHINE_PAINT.o, '338 146 352 140 354 152 342 158', 0.8);
    k.poly(MACHINE_PAINT.o, '470 118 484 113 486 128 474 132', 0.8);
  });
  // head
  k.poly(MACHINE_PAINT.a, '368 140 416 130 424 152 392 166 370 158');
  k.poly(MACHINE_PAINT.b, '370 118 378 100 398 92 418 98 426 118 420 142 398 156 376 146');
  k.poly(MACHINE_PAINT.d, '378 100 398 92 402 110 396 120 372 122', 0);
  k.poly(MACHINE_PAINT.c, '398 92 418 98 426 118 402 110', 0);
  k.poly(MACHINE_PAINT.d, '394 86 402 86 402 118 396 120', 0.8);
  k.poly(MACHINE_PAINT.i, '372 122 396 124 422 114 420 130 398 138 376 134');
  k.fade(e, () => {
    k.poly(MACHINE_PAINT.o, '374 123 396 128 420 116 418 125 397 135 378 130', 0);
    k.poly(MACHINE_PAINT.o2, '382 126 396 130 412 121 397 132', 0);
    k.glow(MACHINE_PAINT.o, 398, 127, 26);
  });
  k.poly(MACHINE_PAINT.a, '386 140 412 134 408 148 398 154 388 150', 0.8);
  for (let i = 0; i < 3; i++) {
    k.line(MACHINE_PAINT.i, 1.4, [391 + i * 6, 141 - i, 392 + i * 6, 151 - i]);
  }
  k.line(MACHINE_PAINT.c, 1.6, '428 112 436 74');
  k.line(MACHINE_PAINT.c, 1.6, '366 118 356 84');
}
