/** The Skull Reaper: a cathedral ship with a hooded skull for a bow and two scythes. */
import { INK, clamp, rnd, type Kit } from './kit.ts';

interface SkullLook {
  readonly jaw?: number | undefined;
  /** 0 leaves the eyes dark. */
  readonly eyes?: number | undefined;
  readonly eyeColor?: string | undefined;
  readonly turn?: number;
}

export interface ReaperLook extends Omit<SkullLook, 'turn'> {
  readonly damage?: boolean;
  /** Both scythes are gone. */
  readonly broken?: boolean;
  /** The light of the torn hull, 0 to 1. */
  readonly core?: number;
  readonly engine?: number;
  readonly swing?: number;
}

export const BONE_PAINT = { h0: '#191a33', h1: '#262947', h2: '#363b61', h3: '#4c5485', h4: '#6f79ad', bone: '#ece5cf', bone2: '#bdb395', bone3: '#8a8068', steel: '#c5d2e6', steel2: '#8493b8', steel3: '#56618a', red: '#ff5a4a', eye: '#7ff5ff', eye2: '#eaffff' };

export function skull(k: Kit, x: number, y: number, s: number, o: SkullLook = {}): void {
  k.place(x, y, s, o.turn ?? 0, () => {
    const j = o.jaw ?? 0;
    k.poly(BONE_PAINT.bone2, [-13, 22, -11, 38 + j, -4, 43 + j, 8, 42 + j, 13, 34 + j, 13, 20]);
    k.poly(BONE_PAINT.bone, '-21 -20 -14 -35 0 -43 15 -36 22 -18 20 2 14 10 13 24 -13 25 -15 11 -21 3');
    k.poly(BONE_PAINT.bone2, '8 -39 15 -36 22 -18 20 2 14 10 13 24 6 24 8 6 14 -4 14 -20', 0);
    k.poly(INK, '-18 -10 -4 -9 -2 3 -8 9 -17 5', 0);
    k.poly(INK, '3 -10 18 -12 19 2 12 8 3 3', 0);
    k.poly(INK, '-3 9 1 8 4 18 -5 18', 0);
    k.poly(BONE_PAINT.bone3, '-20 -14 -4 -13 -3 -9 -19 -9', 0);
    k.poly(BONE_PAINT.bone3, '2 -14 19 -17 20 -11 3 -10', 0);
    if (j > 1) {
      k.poly(INK, [-11, 24, 11, 24, 10, 28 + j, -9, 29 + j], 0);
    }
    for (let i = -3; i <= 3; i++) {
      k.line(INK, 0.9, [i * 3.4, 19, i * 3.4, 26]);
    }
    for (let i = -2; i <= 2; i++) {
      k.line(INK, 0.9, [i * 3.4, 29 + j, i * 3.4, 34 + j]);
    }
    if (o.eyes !== 0) {
      const e = o.eyes ?? 1;
      const c = o.eyeColor ?? BONE_PAINT.eye;
      k.fade(e, () => {
        k.glow(c, -10, -1, 13 + 4 * e);
        k.glow(c, 11, -2, 13 + 4 * e);
        k.oval(c, -10, -1, 4.6);
        k.oval(c, 11, -2, 4.6);
        k.oval(BONE_PAINT.eye2, -10, -1, 2.4);
        k.oval(BONE_PAINT.eye2, 11, -2, 2.4);
      });
    }
  });
}

function spire(k: Kit, x: number, w: number, top: number, base: number, near: boolean, lit: boolean): void {
  k.poly(near ? BONE_PAINT.h2 : BONE_PAINT.h1, [x - w, base, x - w, top + w * 3.1, x, top, x + w, top + w * 3.1, x + w, base]);
  k.poly(near ? BONE_PAINT.h3 : BONE_PAINT.h2, [x - w, base, x - w, top + w * 3.1, x, top, x - w * 0.1, base], 0);
  k.line(BONE_PAINT.h4, 1.2, [x, top + 2, x, top - 7]);
  k.line(BONE_PAINT.h4, 1.2, [x - 3, top - 3, x + 3, top - 3]);
  for (let y = top + w * 4; y < base - 8; y += 15) {
    k.poly(lit ? BONE_PAINT.red : INK, [x - w * 0.32, y + 9, x - w * 0.32, y + 3, x, y, x + w * 0.32, y + 3, x + w * 0.32, y + 9], 0);
  }
}

// the ship as in the film: bow with the skull at the left, cathedral hull to the right
export function skullReaper(k: Kit, t: number, o: ReaperLook = {}): void {
  const dmg = o.damage === true;
  const lit = !dmg || Math.sin(t * 23) > 0.2;
  k.fade(o.engine ?? 1, () => {
    k.glow('#4fd4e8', 606, 190, 34 + 3 * Math.sin(t * 9));
    k.poly('#aef4ff', '598 176 626 184 650 191 626 198 598 206', 0);
  });
  spire(k, 430, 7, 56, 130, false, lit);
  spire(k, 516, 8, 58, 135, false, lit);
  spire(k, 536, 7, 86, 140, false, lit);
  spire(k, 552, 6, 112, 150, false, lit);
  spire(k, 480, 17, 10, 132, true, lit);
  spire(k, 455, 9, 48, 130, true, lit);
  spire(k, 503, 8, 44, 132, false, lit);
  spire(k, 368, 11, 38, 118, true, lit);
  spire(k, 338, 4, 86, 112, false, false);
  spire(k, 396, 4, 92, 122, false, false);
  for (let i = 0; i < 9; i++) {
    const x = 395 + i * 20;
    const y = 268 - i * 7;
    k.poly(BONE_PAINT.h1, [x - 8, y - 6, x + 9, y - 9, x + 2, y + 20 + rnd(i, 3) * 16]);
  }
  k.poly(BONE_PAINT.h1, '500 215 520 208 526 262 516 290 508 262');
  k.poly(BONE_PAINT.h1, '545 205 566 200 592 248 570 236');
  k.poly(BONE_PAINT.h1, '335 108 420 116 530 128 562 160 600 170 600 212 560 220 500 240 440 266 380 292 335 285');
  k.poly(BONE_PAINT.h3, '340 106 420 114 534 126 540 140 440 136 345 134');
  k.poly(BONE_PAINT.h2, '345 134 440 136 540 140 560 160 556 182 470 184 360 186');
  for (let i = 0; i < 8; i++) {
    const x = 388 + i * 20;
    k.poly(lit ? BONE_PAINT.red : '#5a2230', [x, 176, x, 156, x + 5, 148, x + 10, 156, x + 10, 176], 0.6);
    k.poly(BONE_PAINT.h4, [x - 7, 184, x - 6, 142, x - 2, 142, x - 2, 184], 0);
  }
  k.poly(BONE_PAINT.h2, '365 200 470 194 596 190 596 200 500 220 440 240 385 262', 0);
  k.line(BONE_PAINT.h4, 1.6, '372 192 470 188 598 184');
  k.poly(BONE_PAINT.h2, '570 158 604 150 604 230 576 226');
  for (let i = 0; i < 4; i++) {
    k.poly(BONE_PAINT.h4, [578, 166 + i * 15, 600, 163 + i * 16, 600, 169 + i * 16, 578, 172 + i * 15], 0);
  }
  if (dmg) {
    const e = o.core ?? 1;
    k.poly(INK, '362 140 470 134 478 190 366 214');
    for (let i = 0; i < 9; i++) {
      const b = clamp(e * 1.5 - Math.abs(i - 4 - Math.sin(t * 3) * 3) * 0.13);
      k.poly(b > 0.66 ? '#eaffff' : b > 0.36 ? '#6fd4ff' : b > 0.12 ? '#2f7fd0' : '#1d3f7a', [367 + i * 12, 142 - i * 0.8, 374 + i * 12, 141 - i * 0.8, 376 + i * 12, 208 - i * 2.4, 369 + i * 12, 210 - i * 2.4], 0);
    }
    k.fade(e, () => { k.glow('#55c0ff', 418, 174, 80); });
  }
  for (let i = 0; i < 9; i++) {
    const x = 408 + i * 17;
    const y = 256 - i * 6.4;
    k.poly(dmg ? (i % 3 ? '#1d3f52' : '#4fd4e8') : '#6feaf5', [x, y, x + 9, y - 3, x + 6, y + 4, x - 3, y + 7], 0);
  }
  // far scythe, behind the hood
  const sw = o.swing ?? 0;
  if (o.broken !== true) {
    k.place(262, 192, 1, sw, () => {
      k.poly(BONE_PAINT.steel2, '8 -10 -22 -4 -54 18 -77 53 -91 106 -77 78 -56 50 -32 26 -10 14 8 10');
      k.poly(BONE_PAINT.steel, '-22 -4 -54 18 -77 53 -91 106 -80 62 -56 27 -28 8', 0);
      k.poly(BONE_PAINT.h3, '10 -12 -12 -9 -18 6 -6 17 10 12');
      k.oval(BONE_PAINT.steel, -6, 2, 4, 1);
    });
  }
  // hood and keel
  k.poly(BONE_PAINT.h1, '268 226 300 240 345 240 376 218 372 258 336 300 250 336 260 282');
  k.poly(BONE_PAINT.h2, '268 226 300 240 298 302 250 336 260 282', 0);
  k.poly(BONE_PAINT.h3, '272 236 284 240 270 314 254 330 263 284', 0);
  k.line(BONE_PAINT.h4, 1.5, '302 246 300 306');
  k.line(BONE_PAINT.h4, 1.5, '330 246 326 296');
  k.line(BONE_PAINT.h4, 1.2, '264 286 300 278 348 270');
  for (let i = 0; i < 5; i++) {
    k.oval(BONE_PAINT.h4, 281 - i * 4, 252 + i * 15, 1.6);
  }
  k.poly(BONE_PAINT.h2, '258 152 268 120 300 98 338 98 366 116 382 150 384 192 374 224 344 242 312 238 286 240 268 230 262 196');
  k.poly(BONE_PAINT.h3, '258 152 268 120 300 98 338 98 352 107 318 108 292 124 278 152 276 196 280 226 268 230 262 196', 0);
  k.poly(BONE_PAINT.h1, '352 107 366 116 382 150 384 192 374 224 344 242 356 196 356 150', 0);
  for (let i = 0; i < 4; i++) {
    k.line(BONE_PAINT.h1, 1.4, [322 + i * 9, 110 + i * 3, 338 + i * 8, 160, 334 + i * 7, 228 - i * 4]);
  }
  for (let i = 0; i < 6; i++) {
    const q = 2.5 + i * 0.62;
    k.oval(BONE_PAINT.h4, 312 + Math.cos(q) * 46, 168 + Math.sin(q) * 62, 1.7);
  }
  k.poly(INK, '276 154 284 128 304 116 324 128 332 158 328 200 312 230 288 232 276 206');
  skull(k, 303, 174, 1.16, { jaw: o.jaw ?? 0, eyes: o.eyes, eyeColor: o.eyeColor });
  if (dmg) {
    k.poly('#ff9a2e', '346 118 354 124 352 134 342 132 338 124', 0.8);
    k.poly('#ffd23f', '346 122 350 126 347 130 343 127', 0);
    k.poly('#ff9a2e', '352 226 360 224 362 234 354 238', 0.8);
    k.line(INK, 1.6, '290 108 298 120 294 128');
  }
  // near scythe
  if (o.broken !== true) {
    k.place(382, 202, 1, -sw, () => {
      k.poly(BONE_PAINT.steel2, '-6 -10 28 -6 48 -16 64 -26 70 -2 58 20 33 53 -2 86 -42 110 -80 124 -52 102 -17 74 10 43 23 18 14 10 -6 8');
      k.poly(BONE_PAINT.steel, '64 -26 70 -2 58 20 33 53 -2 86 -42 110 -80 124 -45 102 -8 74 22 42 42 14 52 -6', 0);
      for (let i = 0; i < 7; i++) {
        k.poly(INK, [14 - i * 9, 41 + i * 8, 19 - i * 9, 38 + i * 8, 14 - i * 9, 34 + i * 8], 0);
      }
      k.line('#6feaf5', 1.6, '20 2 38 -2 50 -10');
      k.oval(BONE_PAINT.h3, 0, 0, 15, 1);
      k.oval(BONE_PAINT.steel2, 0, 0, 9, 1);
      k.oval('#6feaf5', 0, 0, 4);
    });
  }
}

export function skullMissile(k: Kit, x: number, y: number, s: number): void {
  k.place(x, y, s, 0.07, () => {
    k.glow('#6feaf5', 44, 0, 30);
    k.poly('#4fd4e8', '26 -8 60 -5 92 0 60 5 26 8', 0);
    k.poly('#eaffff', '26 -5 48 -3 66 0 48 3 26 5', 0);
    k.poly('#6f7f3e', '-10 -7 26 -6 34 -14 34 14 26 6 -10 7');
    k.poly('#93a552', '-10 -7 26 -6 26 -2 -10 -2', 0);
    skull(k, -15, -1, 0.3, { eyes: 0, turn: -1.2 });
  });
}
