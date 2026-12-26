/** The Biohazard Titan: from above, and as the walking plant of the battle. */
import { INK, ramp, rows, type Kit } from './kit.ts';
import { limb } from './parts.ts';

export interface TitanLook {
  readonly damage?: boolean;
  readonly engine?: number;
}

export const TITAN_PAINT = { i: '#23251f', a: '#383a30', b: '#525546', c: '#73765f', d: '#989b80', r: '#7a4a2c', r2: '#a5683c', y: '#f0b429', g: '#7dff3a', g2: '#e4ffb0', g3: '#3fae2a', s: '#2f7a2c', s2: '#4ea23a', s3: '#1f5a2a' };

function tank(k: Kit, x: number, y: number, r: number, l: number, t: number, dead = false): void {
  k.place(x, y, 1, r, () => {
    k.poly(TITAN_PAINT.a, [-l - 8, -12, l + 8, -12, l + 8, 12, -l - 8, 12]);
    k.poly(dead ? '#2b4a22' : TITAN_PAINT.g3, [-l, -9, l, -9, l, 9, -l, 9], 0);
    if (!dead) {
      k.poly(TITAN_PAINT.g, [-l, -9, l, -9, l, 1 + Math.sin(t * 4 + x) * 2, -l, 1 - Math.sin(t * 4 + x) * 2], 0);
      for (let i = 0; i < 3; i++) {
        k.oval(TITAN_PAINT.g2, -l + ((t * 14 + i * l * 0.8) % (2 * l)), -3 + i * 2, 1.6);
      }
    }
    k.line(TITAN_PAINT.g2, 1.4, [-l + 3, -6, l - 3, -6]);
    k.poly(TITAN_PAINT.b, [-l - 9, -12, -l, -12, -l, 12, -l - 9, 12]);
    k.poly(TITAN_PAINT.b, [l, -12, l + 9, -12, l + 9, 12, l, 12]);
    k.poly(TITAN_PAINT.d, [-l - 9, -12, -l, -12, -l, -6, -l - 9, -6], 0);
    k.poly(TITAN_PAINT.d, [l, -12, l + 9, -12, l + 9, -6, l, -6], 0);
  });
}

export function claw(k: Kit, x: number, y: number, s: number, r: number, o: number): void {
  k.place(x, y, s, r, () => {
    k.poly(TITAN_PAINT.b, '14 -9 40 -7 40 8 14 10');
    k.poly(TITAN_PAINT.b, '0 -13 14 -13 20 0 14 14 0 13 -8 0');
    k.oval(TITAN_PAINT.d, 5, 0, 6, 1);
    const a = 0.12 + o * 0.35;
    for (const m of [-1, 1]) {
      k.place(-2, m * 8, 1, -m * a, () => {
        k.poly(TITAN_PAINT.c, [0, m * 4, -20, m * 11, -38, m * 2, -30, -m * 4, -20, m * 2, -4, -m * 3]);
        k.poly(TITAN_PAINT.y, [-38, m * 2, -30, -m * 4, -27, m * 0, -30, m * 6], 0);
      });
    }
  });
}

function hazardStripes(k: Kit, x: number, y: number, n: number, w = 9, h = 12): void {
  k.poly(TITAN_PAINT.y, [x, y, x + n * w, y, x + n * w, y + h, x, y + h], 0.8);
  for (let i = 0; i < n; i++) {
    k.poly(INK, [x + i * w + 1, y + h, x + i * w + 5, y, x + i * w + w - 1, y, x + i * w + w - 5, y + h], 0);
  }
}

// seen from above, bow to -x
export function titanAbove(k: Kit, t: number, o: TitanLook = {}): void {
  const D = o.damage === true;
  const e = o.engine ?? 1;
  for (const [x, y, w] of rows([[176, -46, 13], [196, -14, 12], [184, 22, 12], [150, 62, 12]])) {
    k.fade(e, () => {
      k.poly(D ? '#ff7a2e' : TITAN_PAINT.g, [x, y - w * 0.7, x + 76 + 9 * Math.sin(t * 29 + y), y, x, y + w * 0.7], 0);
      k.poly('#fff3b0', [x, y - w * 0.35, x + 42, y, x, y + w * 0.35], 0);
    });
    k.poly(TITAN_PAINT.a, [x - 54, y - w, x - 6, y - w, x + 6, y - w * 0.7, x + 6, y + w * 0.7, x - 6, y + w, x - 54, y + w]);
    k.poly(TITAN_PAINT.c, [x - 54, y - w, x - 6, y - w, x - 6, y - w * 0.4, x - 54, y - w * 0.4], 0);
    k.poly(TITAN_PAINT.y, [x - 24, y - w, x - 18, y - w, x - 18, y + w, x - 24, y + w], 0);
  }
  // pods at the sides
  k.poly(TITAN_PAINT.a, '20 -92 90 -92 104 -76 104 -52 14 -52 8 -76');
  k.poly(TITAN_PAINT.b, '20 -92 90 -92 98 -82 14 -82', 0);
  tank(k, 58, -76, 0, 18, t, D);
  hazardStripes(k, 22, -64, 8);
  k.poly(TITAN_PAINT.a, '20 92 100 92 112 76 112 52 14 52 8 76');
  k.poly(TITAN_PAINT.b, '14 60 108 60 110 68 12 68', 0);
  tank(k, 62, 72, 0, 20, t);
  hazardStripes(k, 24, 82, 8, 9, 9);
  tank(k, -62, -58, 0.05, 20, t, D);
  tank(k, -54, 60, -0.05, 22, t, D && t > 2.4);
  tank(k, 132, -78, 0, 20, t);
  tank(k, 146, 84, 0, 22, t, D && t > 1.6);
  const op = 0.5 + 0.5 * Math.sin(t * 3);
  if (!D) {
    claw(k, -104, -70, 0.95, 0.1, op);
  }
  claw(k, -88, 84, 1, -0.12, 1 - op);
  claw(k, 2, 104, 0.9, -0.5, op);
  claw(k, -4, -104, 0.85, 0.5, 1 - op);
  // hull
  k.poly(TITAN_PAINT.a, '-120 -40 -60 -44 -20 -52 80 -50 130 -40 150 0 130 42 80 52 -20 52 -60 44 -120 40');
  k.poly(TITAN_PAINT.b, '-120 -40 -60 -44 -20 -52 80 -50 130 -40 140 -18 -120 -16', 0);
  for (let i = 0; i < 5; i++) {
    k.line(INK, 1.2, [20 + i * 24, -49, 24 + i * 24, 49]);
  }
  k.poly(TITAN_PAINT.r, '70 -44 110 -40 116 -20 78 -18', 0);
  k.poly(TITAN_PAINT.r, '60 24 96 22 104 40 70 44', 0);
  for (let i = 0; i < 4; i++) {
    const p = [78 + i * 9, -6, 92 + i * 9, 16, 86 + i * 8, 42];
    limb(k, p, 4.2, 4.2, [TITAN_PAINT.b, TITAN_PAINT.d], { pieces: 8, rings: 0 });
    if (i % 2) {
      limb(k, p, 2, 2, [TITAN_PAINT.g3, TITAN_PAINT.g], { pieces: 8, rings: 0 });
    }
  }
  // jaws
  k.poly(TITAN_PAINT.i, '-150 -18 -60 -20 -60 20 -150 18');
  k.fade(D ? 0.5 : 1, () => {
    for (let i = 0; i < 6; i++) {
      k.poly(i % 2 ? TITAN_PAINT.g : TITAN_PAINT.g3, [-128 + i * 11, -13, -120 + i * 11, -13, -116 + i * 11, 13, -124 + i * 11, 13], 0.5);
    }
    k.glow(TITAN_PAINT.g, -100, 0, 30);
  });
  for (const m of [-1, 1]) {
    k.poly(TITAN_PAINT.b, [-60, m * 14, -60, m * 46, -110, m * 48, -172, m * 34, -186, m * 16, -176, m * 7, -120, m * 12]);
    k.poly(m < 0 ? TITAN_PAINT.d : TITAN_PAINT.c, [-66, m * 18, -66, m * 36, -112, m * 38, -166, m * 27, -172, m * 14, -120, m * 18], 0);
    k.poly(TITAN_PAINT.r2, [-96, m * 22, -110, m * 36, -132, m * 32, -120, m * 22], 0);
    k.line(INK, 1, [-96, m * 18, -104, m * 30, -94, m * 37]);
    k.poly(TITAN_PAINT.y, [-160, m * 27, -126, m * 34, -124, m * 42, -164, m * 34], 0.7);
    for (let i = 0; i < 4; i++) {
      k.poly(INK, [-157 + i * 9, m * (28 + i * 1.8), -152 + i * 9, m * (29 + i * 1.8), -154 + i * 9, m * (36 + i * 1.8), -160 + i * 9, m * (35 + i * 1.8)], 0);
    }
    for (let i = 0; i < 4; i++) {
      k.poly(TITAN_PAINT.d, [-160 + i * 15, m * 8.5, -150 + i * 15, m * 9.5, -155 + i * 15, m * 1], 0.6);
    }
    k.poly(INK, [-186, m * 16, -178, m * 9, -172, m * 14, -180, m * 26], 0);
  }
  // bridge
  k.poly(TITAN_PAINT.b, '-64 -20 -16 -24 -16 24 -64 20');
  for (let i = 0; i < 4; i++) {
    k.line(INK, 2.4, [-56 + i * 9, -11, -56 + i * 9, 11]);
  }
  k.poly(TITAN_PAINT.b, '-24 -34 24 -40 56 -26 62 0 56 26 24 40 -24 34 -36 0');
  k.poly(TITAN_PAINT.c, '-24 -34 24 -40 56 -26 46 -16 18 -24 -16 -20', 0);
  k.poly(TITAN_PAINT.i, '-26 -22 -6 -17 -6 -2 -31 -2');
  k.poly(TITAN_PAINT.i, '-26 22 -6 17 -6 2 -31 2');
  const lit = D ? 0.35 + (Math.sin(t * 21) > 0.1 ? 0.4 : 0) : 1;
  k.fade(lit, () => {
    k.poly(TITAN_PAINT.g, '-24 -19 -9 -15 -9 -4 -28 -4', 0);
    k.poly(TITAN_PAINT.g, '-24 19 -9 15 -9 4 -28 4', 0);
    k.poly(TITAN_PAINT.g2, '-24 -19 -16 -17 -20 -4 -28 -4', 0);
    k.glow(TITAN_PAINT.g, -18, 0, 30);
  });
  k.oval(TITAN_PAINT.a, 22, 0, 17, 1);
  k.oval(TITAN_PAINT.c, 22, 0, 13);
  k.oval(TITAN_PAINT.i, 22, 0, 8, 1);
  for (let i = 0; i < 8; i++) {
    k.oval(TITAN_PAINT.d, 22 + Math.cos(i * 0.785) * 15, Math.sin(i * 0.785) * 15, 1.5);
  }
  for (const m of [-1, 1]) {
    limb(k, [-52, m * 52, -34, m * 34, -34, m * 50, -10, m * 44], 5, 5, [TITAN_PAINT.g3, TITAN_PAINT.g], { pieces: 9 });
  }
}

export function titanPlace(k: Kit, x: number, y: number, s: number, f: () => void): void {
  k.place(x, y, s, -0.62, () => { f(); });
}

export function titanFront(k: Kit, t: number): void {
  const w = Math.sin(t * 1.7);
  for (const [x, y] of rows([[-66, -104], [-54, -110], [62, -104], [76, -100]])) {
    k.smoke(x, y - 34, t + x, 6, '#5a4a44', '#3a3234', 8, 22, -46);
    k.poly(TITAN_PAINT.r, [x - 5, y - 36, x + 5, y - 36, x + 6, y + 40, x - 6, y + 40]);
    k.poly(INK, [x - 5, y - 36, x + 5, y - 36, x + 5, y - 30, x - 5, y - 30], 0);
  }
  limb(k, [-70, -50, -120, -92 + w * 4, -176, -92 + w * 8], 15, 12, [TITAN_PAINT.r, TITAN_PAINT.r2], { pieces: 8, rings: 2 });
  claw(k, -186, -84 + w * 8, 1.25, -0.5, 0.5 + 0.5 * Math.sin(t * 3));
  limb(k, [84, 0, 140, 26, 176, 64 + w * 6], 16, 12, [TITAN_PAINT.r, TITAN_PAINT.r2], { pieces: 8, rings: 2 });
  claw(k, 180, 84 + w * 6, 1.25, -2, 0.5 - 0.5 * Math.sin(t * 3));
  k.poly(TITAN_PAINT.r, '20 -70 120 -62 130 -10 96 34 20 30');
  k.poly(TITAN_PAINT.r2, '20 -70 120 -62 122 -50 20 -56', 0);
  for (let i = 0; i < 4; i++) {
    k.poly(INK, [88 + i * 9, -30, 92 + i * 9, -30, 90 + i * 9, 0, 86 + i * 9, 0], 0);
  }
  k.oval(TITAN_PAINT.b, 18, -92, 34, 1, 12);
  k.oval(TITAN_PAINT.g3, 18, -100, 19, 1, 14);
  k.oval(TITAN_PAINT.g, 14, -104, 10, 0, 6);
  tank(k, -42, -84, 1.57, 9, t);
  tank(k, 88, -78, 1.57, 9, t);
  tank(k, 108, -74, 1.57, 9, t);
  k.poly(TITAN_PAINT.r, '-96 -24 -70 -66 -6 -74 44 -60 58 -12 46 44 -6 66 -70 52 -94 20');
  k.poly(TITAN_PAINT.r2, '-96 -24 -70 -66 -6 -74 44 -60 50 -36 -10 -46 -70 -34', 0);
  k.poly('#5e3822', '-70 52 -94 20 -80 14 -10 32 50 14 46 44 -6 66', 0);
  k.line(INK, 1.4, '-70 -34 -10 -46 50 -36');
  k.line(INK, 1.4, '-10 -46 -10 32');
  k.line(INK, 1.4, '-80 14 -10 32 50 14');
  for (let i = 0; i < 7; i++) {
    k.oval(TITAN_PAINT.d, -84 + i * 21, -28 - Math.sin(i * 0.6) * 14, 1.7);
  }
  for (const [x, y, r] of rows([[-66, -10, 16], [-68, 34, 13], [22, 2, 13]])) {
    k.oval(TITAN_PAINT.i, x, y, r + 5, 1);
    k.oval(TITAN_PAINT.g3, x, y, r);
    k.glow(TITAN_PAINT.g, x, y, r * 2);
    k.oval(TITAN_PAINT.g, x, y, r * 0.75);
    k.oval(TITAN_PAINT.g2, x - 2, y - 2, r * 0.35);
  }
}

export function spit(k: Kit, a: number, t: number, x: number, y: number, dx: number, dy: number): void {
  const d = t - a;
  if (d < 0 || d > 1.3) {
    return;
  }
  const X = x + dx * d;
  const Y = y + dy * d;
  const n = Math.hypot(dx, dy);
  const ux = dx / n;
  const uy = dy / n;
  const L = Math.min(110, n * d);
  k.fade(1 - ramp(d, 1, 1.3), () => {
    k.poly(TITAN_PAINT.g3, [X - uy * 11, Y + ux * 11, X - ux * L, Y - uy * L, X + uy * 11, Y - ux * 11], 0);
    k.poly(TITAN_PAINT.g, [X - uy * 6, Y + ux * 6, X - ux * L * 0.7, Y - uy * L * 0.7, X + uy * 6, Y - ux * 6], 0);
    k.oval(TITAN_PAINT.g3, X, Y, 13);
    k.oval(TITAN_PAINT.g, X, Y, 9);
    k.oval(TITAN_PAINT.g2, X + ux * 3, Y + uy * 3, 4);
  });
}
