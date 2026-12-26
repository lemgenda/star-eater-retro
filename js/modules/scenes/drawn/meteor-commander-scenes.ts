/** The three films of the Meteor Commander, drawn: its arrival, the last of the fight, and its end. */
import { planet, rocks } from './backdrop.ts';
import { bolide, fighter, jetplane, saucer } from './craft.ts';
import { ease, mix, ramp, rnd, rows, type Painter } from './kit.ts';
import { METEOR_PAINT, barge, meteorShip } from './meteor-commander.ts';
import { beam, trail } from './parts.ts';

export const meteorIntro: Painter = (k, t) => {
  k.space('#0c0809', ['#241410', '#1a1416', '#2c1a12'], t, 131);
  planet(k, 640, 700, 420, ['#ff9a4a', '#8a4426', '#4c2a22', '#b0603a'], -1.95, 1);
  rocks(k, t, 14, 132, METEOR_PAINT.a, METEOR_PAINT.b, 16);
  const p = ease(t / 5.2);
  const fire = ramp(t, 2.3, 2.4) * (1 - ramp(t, 3.4, 3.8));
  k.place(400, 190, 1 + p * 0.13, 0, () => {
    k.place(-404 - p * 10, -186 + Math.sin(t * 1.3) * 3, 1, 0, () => {
      meteorShip(k, t, { engine: 0.85 + 0.15 * Math.sin(t * 9), turn: ramp(t, 0.6, 1.8) * 0.9 });
      rows([[2.35, 284, 154, 3.12], [2.6, 350, 76, 3.05], [2.95, 376, 232, 2.75], [3.3, 284, 154, 3.2], [3.6, 350, 76, 3.12]]).forEach(([a, x, y, q], i) => {
        const d = t - a;
        if (d < 0) {
          return;
        }
        const L = d * 330 + d * d * 120;
        const X = x + Math.cos(q) * L;
        const Y = y + Math.sin(q) * L;
        trail(k, [x, y, mix(x, X, 0.5), mix(y, Y, 0.5) + 3, X, Y], 3.5 + d * 2, i % 2 ? '#544a4a' : '#6a5a55', 0.7 * (1 - ramp(d, 0.9, 2.2)));
        if (d < 0.22) {
          k.star(METEOR_PAINT.o, x, y, 40 * (1 - d * 3), 9, 0.5, i);
          k.star('#fff3b0', x, y, 24 * (1 - d * 3), 8, 0.45, -i);
        }
        if (L < 700) {
          bolide(k, X, Y, 1 + d * 0.4, q, t);
        }
      });
      if (fire > 0) {
        k.fade(fire * 0.35, () => { k.glow(METEOR_PAINT.o, 330, 150, 120); });
      }
    });
  });
  for (let i = 0; i < 22; i++) {
    const q = (t * 0.3 + rnd(i, 140)) % 1;
    k.fade(1 - q, () => { k.oval(METEOR_PAINT.o, 260 + rnd(i, 141) * 400 - q * 60, 200 + rnd(i, 142) * 160 - q * 30, 1.3); });
  }
};

export const meteorDefeatIntro: Painter = (k, t) => {
  k.space('#0f0a20', ['#241a4a', '#4a2420', '#1c1a40'], t * 2, 151);
  rocks(k, t, 20, 152, METEOR_PAINT.a, METEOR_PAINT.b, 22);
  rows([[112, 86, 0, 44], [602, 154, 0.7, 26], [594, 316, 0.2, 40], [112, 86, 3.5, 34], [600, 150, 2.9, 30]]).forEach(([x, y, a, r]) => { k.blast(x, y, r, (t - a) / 1.6); });
  saucer(k, 226, 100, 0.6, t);
  saucer(k, 312, 100, 0.35, t);
  jetplane(k, 326, 68, 0.5, Math.PI, t);
  jetplane(k, 580, 222, 0.7, -2.9, t);
  jetplane(k, 522, 202, 0.4, -2.9, t);
  jetplane(k, 526 + Math.sin(t) * 5, 288, 1.35, -2.55, t);
  const hit = (t > 0.8 && t < 1.5) || (t > 2.2 && t < 3) || (t > 3.6 && t < 4.6);
  k.place(302 + (hit ? Math.sin(t * 60) * 1.6 : 0), 136 + Math.sin(t * 1.5) * 4, 1, -0.09, () => {
    barge(k, t);
    rows([[150, -30, 1, 46], [70, 30, 1.5, 34], [190, -10, 2.5, 50], [110, 0, 3.2, 36], [160, -36, 3.9, 56]]).forEach(([x, y, a, r]) => { k.blast(x, y, r, (t - a) / 1.2); });
    k.smoke(156, -34, t, ramp(t, 1.6, 2) * 7 | 0, '#3a343c', '#241f28', 18, 24, -56);
  });
  for (const [wait, x, y, q] of rows([[0, 404, 56, 3.7], [0.7, 430, 120, 2.6], [1.4, 540, 140, 0.5], [2.1, 380, 40, 3.5]])) {
    const d = (t + wait) % 2.1;
    if (d < 1) {
      bolide(k, x + Math.cos(q) * d * 300, y + Math.sin(q) * d * 300, 0.9, q, t);
    }
  }
  const x = 178 + Math.sin(t * 1.3) * 6;
  const y = 232 + Math.sin(t * 2.1) * 4;
  fighter(k, x, y, 1.6, -0.36, 'red', t);
  if (hit) {
    for (const [a, b, c, d] of rows([[118, -52, 392, 128], [132, 44, 372, 176]])) {
      beam(k, x + a - 26, y + b + 4, c, d, '#ff5a4a', 6 + Math.sin(t * 50));
      k.star('#ffd9c0', x + a - 26, y + b + 4, 18, 8, 0.42, t * 9);
      k.star('#fff', c, d, 14 + 4 * Math.sin(t * 44), 8, 0.45, -t * 9);
    }
  }
};

export const meteorDefeat: Painter = (k, t) => {
  k.space('#0b0809', ['#1f1310', '#171316', '#26170f'], t * 0.5, 161);
  planet(k, 640, 700, 420, ['#ff9a4a', '#8a4426', '#4c2a22', '#b0603a'], -1.95, 1);
  const bit = (n: number, s: number, z: number): void => {
    for (let i = 0; i < n; i++) {
      const d = t * (0.5 + rnd(i, s + 3));
      k.place(420 + (rnd(i, s) - 0.72) * (260 + d * 110), 190 + (rnd(i, s + 1) - 0.5) * (260 + d * 70), (0.4 + rnd(i, s + 2) * 0.8) * z, d + i, () => {
        k.poly(METEOR_PAINT.a, '-12 -7 0 -13 12 -6 13 7 2 13 -11 8');
        k.poly(METEOR_PAINT.c, '-12 -7 0 -13 5 -6 -5 0', 0);
        if (i % 3 === 0) {
          k.line(METEOR_PAINT.o, 1.8, '-6 2 0 6 6 2');
        }
      });
    }
  };
  bit(20, 163, 1);
  k.smoke(560, 40, t, 8, '#3a3036', '#231d22', 22, 56, -56);
  k.place(410, 190, 1 + t * 0.014, 0.02 + t * 0.007, () => {
    k.place(-406, -186 + t * 1.5, 1, 0, () => {
      meteorShip(k, t * 0.6, { damage: true, engine: 1 - ramp(t, 2, 4.6) * 0.85, turn: 1 });
      rows([[330, 214], [404, 206], [440, 118], [520, 150], [300, 180], [372, 100]]).forEach(([x, y], i) => {
        k.poly(METEOR_PAINT.i, [x - 9, y - 3, x - 2, y - 8, x + 4, y - 3, x + 10, y + 1, x + 3, y + 7, x - 5, y + 5], 0);
        const f = 6 + 2 * Math.sin(t * 15 + i);
        k.star('#ff7a2e', x, y, f + 2, 6, 0.55, t * 3 + i);
        k.star('#ffd23f', x, y, f * 0.55, 5, 0.5, -t * 3);
      });
      rows([[390, 206, 0.3, 38], [300, 180, 0.9, 30], [440, 118, 1.4, 46], [532, 120, 1.8, 34], [330, 220, 2.3, 38], [470, 160, 2.8, 44], [280, 250, 3.2, 40], [420, 190, 3.6, 58]]).forEach(([x, y, a, r]) => { k.blast(x, y, r, (t - a) / 1.2); });
      k.smoke(392, 210, t, ramp(t, 1, 1.4) * 8 | 0, '#5a4f58', '#37303a', 18, -10, -54);
      k.smoke(286, 178, t + 2, ramp(t, 1.6, 2) * 8 | 0, '#5a4f58', '#37303a', 18, -40, -50);
      k.smoke(446, 120, t + 4, ramp(t, 2.2, 2.6) * 7 | 0, '#5a4f58', '#37303a', 18, 20, -60);
    });
  });
  bit(9, 171, 1.5 + t * 0.2);
};
