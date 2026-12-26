/** The Cosmic Horror: a horned skull, a spined back and many arms. */
import { INK, mix, rows, type Kit } from './kit.ts';
import { limb } from './parts.ts';

export interface HorrorLook {
  readonly jaw?: number;
  readonly eyes?: number;
  readonly glow?: number;
  readonly swing?: number;
  /** A horn and the near arm are torn off. */
  readonly broken?: boolean;
}

export const HORROR_PAINT = { d: '#1d1530', a: '#33254f', b: '#4b3672', c: '#6d529c', e: '#9a7fcb', bone: '#b9a4b8', bone2: '#8a7391', bone3: '#e0cfd8', g: '#c05cff', g2: '#f1c8ff' };

export function horn(k: Kit, p: readonly number[], w: number): void {
  limb(k, p, w, 1, [HORROR_PAINT.bone2, HORROR_PAINT.bone], { pieces: 12, rings: 1 });
}

function horrorHead(k: Kit, o: HorrorLook = {}): void {
  const j = o.jaw ?? 0;
  const e = o.eyes ?? 1;
  horn(k, [402, 120, 440, 96, 446, 52, 424, 8], 13);
  if (o.broken !== true) {
    horn(k, [322, 116, 296, 96, 286, 64, 312, 24], 12);
  } else {
    k.poly(HORROR_PAINT.bone2, '334 122 306 112 296 84 304 74 312 84 322 78 330 98');
    k.fade(0.8, () => { k.glow(HORROR_PAINT.g, 308, 78, 16); });
  }
  horn(k, [408, 142, 440, 144, 450, 170, 432, 200], 10);
  horn(k, [322, 146, 296, 148, 286, 172, 300, 200], 9);
  k.poly(HORROR_PAINT.a, '324 112 340 92 362 84 390 92 412 116 416 146 398 170 330 168 318 140');
  k.poly(HORROR_PAINT.b, '324 112 340 92 362 84 380 90 360 120 330 134', 0);
  k.poly(HORROR_PAINT.c, '344 104 362 90 382 104 376 130 362 142 350 130');
  k.poly(HORROR_PAINT.g, '362 100 369 116 362 134 355 116', 0.8);
  k.poly(HORROR_PAINT.g2, '362 108 365 116 362 126 359 116', 0);
  k.poly('#2a0f3a', [332, 166, 394, 164, 388, 206 + j, 364, 222 + j, 342, 206 + j]);
  k.fade(0.7, () => { k.poly(HORROR_PAINT.g, [346, 178, 380, 176, 374, 198 + j, 350, 200 + j], 0); });
  k.poly(HORROR_PAINT.bone, '326 134 356 146 362 142 370 146 402 132 398 158 384 172 364 168 342 174 328 158');
  k.poly(HORROR_PAINT.bone3, '326 134 356 146 362 142 362 168 342 174 328 158', 0);
  k.poly(INK, '331 141 354 149 350 160 336 157', 0);
  k.poly(INK, '372 149 398 140 394 156 378 160', 0);
  k.poly(INK, '358 156 362 150 367 156 366 166 359 166', 0);
  k.fade(e, () => {
    k.glow(HORROR_PAINT.g, 344, 152, 13 + e * 4);
    k.glow(HORROR_PAINT.g, 385, 151, 13 + e * 4);
    k.poly(HORROR_PAINT.g2, '337 148 351 152 347 156 339 154', 0);
    k.poly(HORROR_PAINT.g2, '376 152 392 146 389 153 380 156', 0);
  });
  for (let i = 0; i < 6; i++) {
    const x = 340 + i * 9.4;
    const l = i % 5 ? 9 : 16;
    k.poly(HORROR_PAINT.bone3, [x - 3.6, 168, x + 3.6, 168, x, 168 + l], 0.6);
  }
  k.poly(HORROR_PAINT.bone2, [340, 196 + j, 346, 212 + j, 364, 220 + j, 384, 210 + j, 391, 194 + j, 382, 204 + j, 364, 210 + j, 350, 206 + j]);
  k.poly(HORROR_PAINT.bone2, [356, 216 + j, 374, 216 + j, 366, 238 + j]);
  for (let i = 0; i < 5; i++) {
    const x = 348 + i * 8;
    k.poly(HORROR_PAINT.bone3, [x - 3, 207 + j, x + 3, 207 + j, x, 197 + j], 0.6);
  }
}

export function cosmicHorror(k: Kit, t: number, o: HorrorLook = {}): void {
  const w = (a: number, b: number): number => Math.sin(t * a + b) * 10;
  const g = o.glow ?? 1;
  const back: readonly [string, string] = [HORROR_PAINT.d, HORROR_PAINT.a];
  const fr: readonly [string, string] = [HORROR_PAINT.a, HORROR_PAINT.c];
  // far arms
  limb(k, [430, 190, 360, 236, 300, 232, 262, 190 + w(1.3, 0), 246, 150], 9, 2, back);
  limb(k, [470, 210, 400, 270, 340, 300, 262, 290, 258 + w(1.1, 2), 330], 11, 3, back);
  limb(k, [520, 220, 500, 280, 440, 330, 430 + w(1, 3), 380], 12, 4, back);
  limb(k, [590, 190, 650, 220, 660, 280, 690, 320], 16, 8, back);
  for (const [x, y, r] of rows([[540, 64, -0.7], [566, 98, -0.35]])) {
    k.place(x, y, 1, r, () => {
      k.fade(g * 0.7, () => {
        k.poly(HORROR_PAINT.g, [16, -9, 64 + 6 * Math.sin(t * 17 + x), 0, 16, 9], 0);
        k.poly(HORROR_PAINT.g2, '16 -4 40 0 16 4', 0);
      });
      k.poly(HORROR_PAINT.b, '-20 -10 14 -8 18 0 14 8 -20 10');
      k.oval(HORROR_PAINT.g, 14, 0, 5, 1, 8);
    });
  }
  // back plates and body
  k.poly(HORROR_PAINT.a, '376 96 400 58 450 38 510 48 570 86 640 140 650 230 590 226 540 210 480 236 420 230 386 190');
  for (let i = 0; i < 8; i++) {
    const q = i / 7;
    const x = mix(398, 622, q);
    const y = 62 - Math.sin(q * 2.6 + 0.3) * 30 + q * q * 82 + 8;
    k.poly(HORROR_PAINT.bone2, [x - 11, y + 8, x + 4, y - 24 + q * 6, x + 13, y + 8]);
  }
  k.poly(HORROR_PAINT.b, '384 104 404 66 452 46 508 56 566 94 634 146 620 158 560 112 504 80 450 76 414 98 398 130');
  k.poly(HORROR_PAINT.c, '404 66 452 46 508 56 540 76 500 66 452 60 412 84', 0);
  for (let i = 0; i < 7; i++) {
    const q = i / 6;
    const x = mix(424, 600, q);
    const y = 86 + q * q * 62 - Math.sin(q * 3) * 10;
    const p = g * (0.65 + 0.35 * Math.sin(t * 5 - i * 0.8));
    k.poly(INK, [x - 9, y + 7, x - 3, y - 8, x + 7, y - 7, x + 9, y + 8, x + 1, y + 12], 0);
    k.fade(p, () => { k.poly(i % 2 ? HORROR_PAINT.g : '#9a4fe0', [x - 6, y + 5, x - 1, y - 5, x + 5, y - 4, x + 6, y + 6, x + 1, y + 9], 0); });
  }
  k.oval(HORROR_PAINT.d, 500, 130, 30, 1, 24);
  k.fade(g, () => {
    k.glow(HORROR_PAINT.g, 500, 130, 46 + 6 * Math.sin(t * 4));
    k.oval(HORROR_PAINT.g, 494, 130, 14, 0, 15);
    k.oval(HORROR_PAINT.g2, 492, 128, 6, 0, 8);
    k.oval(HORROR_PAINT.g, 520, 134, 8, 0, 11);
  });
  k.poly(HORROR_PAINT.d, '396 170 440 160 520 196 530 226 480 240 420 232');
  for (let i = 0; i < 5; i++) {
    k.fade(g, () => { k.poly(HORROR_PAINT.g, [430 + i * 16, 204 + i * 2, 438 + i * 16, 198 + i * 2, 448 + i * 16, 216 + i * 2, 440 + i * 16, 222 + i * 2], 0); });
  }
  for (let i = 0; i < 4; i++) {
    k.line(HORROR_PAINT.c, 3, [402 + i * 9, 160, 396 + i * 13, 184, 410 + i * 14, 206]);
  }
  k.poly(HORROR_PAINT.b, '540 150 600 158 650 196 650 216 590 196 540 178');
  // near arms
  const s = o.swing ?? 0;
  limb(k, [590, 176, 628, 214, 628, 286 + w(1.2, 1), 570, 330, 540, 326], 17, 3, fr, { light: HORROR_PAINT.g });
  limb(k, [474, 176, 530, 206 + w(0.9, 2), 556, 268, 520, 316, 450, 286 + w(1.4, 1)], 20, 2, fr, { light: HORROR_PAINT.g });
  if (o.broken !== true) {
    limb(k, [404, 196, 372, 240, 300, 262 + s, 220, 226 + w(1.3, 0.5) - s, 158, 206 - s], 17, 1.5, fr, { light: HORROR_PAINT.g });
  } else {
    limb(k, [404, 196, 384, 228, 356, 246], 17, 13, fr, { light: HORROR_PAINT.g, pieces: 8 });
    k.fade(0.8, () => { k.glow(HORROR_PAINT.g, 352, 248, 16); });
  }
  k.poly(HORROR_PAINT.c, '448 164 470 146 504 156 510 188 482 206 458 192');
  k.poly(HORROR_PAINT.e, '448 164 470 146 490 151 466 172', 0);
  k.poly(HORROR_PAINT.c, '572 160 598 150 618 170 610 196 584 194');
  limb(k, [430, 120, 410, 124, 396, 132], 28, 24, [HORROR_PAINT.d, HORROR_PAINT.a], { pieces: 6 });
  horrorHead(k, o);
}
