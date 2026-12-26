/** The small craft: the fighters of the player, jets, saucers, rockets and fireballs. */
import { INK, type Kit } from './kit.ts';
import { METEOR_PAINT } from './meteor-commander.ts';
import { MACHINE_PAINT } from './the-machine.ts';

const SHIP_PAINT = { white: { a: '#dfe6f5', b: '#a9b5d3', c: '#4a6fb5', d: '#6b779c', g: '#5fd0ff' }, red: { a: '#e8483a', b: '#a82a28', c: '#2c2a44', d: '#5a5674', g: '#ff6a4a' }, gold: { a: '#f0b840', b: '#a87a2a', c: '#2c2a44', d: '#4c4a68', g: '#5fd0ff' }, blue: { a: '#5f86d8', b: '#34549c', c: '#e0b040', d: '#46527c', g: '#7fe3f2' } };

export type Fighter = keyof typeof SHIP_PAINT;

// a fighter seen from above; its nose points to +x
export function fighter(k: Kit, x: number, y: number, s: number, r: number, name: Fighter, t: number): void {
  const c = SHIP_PAINT[name];
  k.place(x, y, s, r, () => {
    const f = 8 * Math.sin(t * 31 + x);
    for (const q of [-13, 13]) {
      k.fade(0.45, () => { k.poly(c.g, [-46, q - 9, -108 - f * 2, q, -46, q + 9], 0); });
      k.poly(c.g, [-46, q - 6, -86 - f, q, -46, q + 6], 0);
      k.poly('#f4fdff', [-46, q - 3, -64, q, -46, q + 3], 0);
    }
    const wing = (m: number): void => {
      k.poly(c.b, [-18, m * 14, -34, m * 62, -22, m * 66, 10, m * 58, 26, m * 16]);
      k.poly(c.a, [-16, m * 14, -28, m * 52, 4, m * 46, 24, m * 16], 0);
      k.poly(c.c, [-12, m * 22, -20, m * 46, -4, m * 42, 8, m * 22], 0);
      k.poly(c.d, [-26, m * 60, -26, m * 70, 36, m * 68, 40, m * 64, 36, m * 60]);
      k.oval(c.g, 41, m * 64, 2.6);
    };
    wing(-1);
    wing(1);
    k.poly(c.d, '-50 -22 -30 -24 -30 -4 -50 -5');
    k.poly(c.d, '-50 22 -30 24 -30 4 -50 5');
    k.poly(c.b, '-40 -16 20 -18 60 -9 78 0 60 9 20 18 -40 16');
    k.poly(c.a, '-38 -14 20 -16 60 -8 76 0 -38 0', 0);
    k.poly(c.c, '30 -6 58 -4 66 0 58 4 30 6');
    k.poly(c.g, '36 -3 56 -2 60 0 36 0', 0);
    k.oval(c.d, 0, 0, 15, 1);
    k.oval(c.g, 0, 0, 11);
    k.oval(c.b, 0, 0, 7);
    k.oval('#f4fdff', 0, 0, 3);
  });
}

export function saucer(k: Kit, x: number, y: number, s: number, t: number): void {
  k.place(x + Math.sin(t * 1.5 + x) * 5, y + Math.cos(t * 1.8 + x) * 3, s, 0.12, () => {
    for (const q of [-20, 0, 20]) {
      k.poly('#4fc3ff', [q - 3, 12, q * 1.7 - 1, 46 + 6 * Math.sin(t * 30 + q), q + 4, 12], 0);
    }
    k.oval('#6b779c', 0, 4, 44, 1, 14);
    k.oval('#a9b5d3', 0, 0, 44, 1, 12);
    k.oval('#dfe6f5', 0, -4, 24, 1, 8);
    k.oval('#5fd0ff', 0, -6, 9, 0, 4);
    for (let i = -2; i < 3; i++) {
      k.line(INK, 1.1, [i * 12, -3, i * 17, 8]);
    }
  });
}

export function rocket(k: Kit, x: number, y: number, s: number, r: number, t: number): void {
  k.place(x, y, s, r, () => {
    k.poly(MACHINE_PAINT.o3, [-14, -7, -66 - 8 * Math.sin(t * 40 + x), 0, -14, 7], 0);
    k.poly(MACHINE_PAINT.o2, '-14 -4 -40 0 -14 4', 0);
    k.poly('#5d6b3a', '-14 -6 16 -6 28 0 16 6 -14 6');
    k.poly('#87965a', '-14 -6 16 -6 22 -3 -14 -2', 0);
    k.poly('#c23a2a', '14 -6 28 0 14 6', 0);
    k.poly(MACHINE_PAINT.a, '-16 -11 -8 -6 -8 6 -16 11');
  });
}

export function jetplane(k: Kit, x: number, y: number, s: number, r: number, t: number): void {
  k.place(x, y, s, r, () => {
    for (const q of [-5, 5]) {
      k.poly('#4fc3ff', [-24, q - 3, -64 - 7 * Math.sin(t * 33 + q + x), q, -24, q + 3], 0);
    }
    k.poly('#5b6a94', '-26 -8 -14 -8 -2 -30 8 -30 10 -7 10 7 8 30 -2 30 -14 8 -26 8');
    k.poly('#8a97c4', '-26 -8 -14 -8 -2 -30 4 -30 4 -7 -26 0', 0);
    k.poly('#a9b5d3', '-28 -5 12 -6 40 0 12 6 -28 5');
    k.poly('#1f3560', '12 -3 26 0 12 3', 0);
    k.poly('#5b6a94', '-30 -14 -22 -14 -18 -5 -28 -5', 0.8);
    k.poly('#5b6a94', '-30 14 -22 14 -18 5 -28 5', 0.8);
  });
}

export function bolide(k: Kit, x: number, y: number, s: number, r: number, t: number): void {
  k.place(x, y, s, r, () => {
    k.poly(METEOR_PAINT.o3, [8, -9, -80 - 9 * Math.sin(t * 35 + y), 0, 8, 9], 0);
    k.poly(METEOR_PAINT.o, '12 -7 -50 0 12 7', 0);
    k.poly(METEOR_PAINT.o2, '16 -5 -22 0 16 5', 0);
    k.oval('#fff3b0', 12, 0, 5.5);
    k.glow(METEOR_PAINT.o, 10, 0, 24);
  });
}
