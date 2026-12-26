/** The scenes around a run: the fleet sets out, the fleet falls, and the way home. */
import { planet, rocks } from './backdrop.ts';
import { titanFront } from './biohazard-titan.ts';
import { cosmicHorror } from './cosmic-horror.ts';
import { fighter, jetplane, saucer, type Fighter } from './craft.ts';
import { ease, mix, ramp, rnd, rows, type Painter } from './kit.ts';
import { barge, meteorShip } from './meteor-commander.ts';
import { beam } from './parts.ts';
import { skullReaper } from './skull-reaper.ts';
import { sleigh } from './sleigh.ts';
import { warMachine } from './the-machine.ts';

export const mainIntro: Painter = (k, t) => {
  k.space('#0d0a20', ['#2a1846', '#46202c', '#1a1a44'], t * 2, 181);
  planet(k, 150, 760, 620, ['#ffb87a', '#a8663c', '#6e4430', '#c98a55'], -1.55, 1);
  rocks(k, t, 12, 182, '#2c2838', '#4a4458', 14);
  // the enemy far away
  k.fade(0.45, () => { k.star('#7a3a5a', 480, 56, 170, 14, 0.35, t * 0.05); });
  k.glow('#ff9ad0', 476, 56, 60);
  k.fade(0.8, () => {
    k.place(474, 50, 0.2, 0, () => {
      k.place(-410, -200, 1, 0, () => { warMachine(k, t, { shot: 9 }); });
    });
    k.place(566, 58, 0.16, 0, () => {
      k.place(-430, -180, 1, 0, () => { skullReaper(k, t, {}); });
    });
    k.place(404, 70, 0.3, -0.1, () => {
      k.place(-160, 0, 1, 0, () => { barge(k, t); });
    });
  });
  for (let i = 0; i < 9; i++) {
    saucer(k, 350 + rnd(i, 185) * 280, 34 + rnd(i, 186) * 80, 0.16 + rnd(i, 187) * 0.12, t);
  }
  rows([[532, 26, 0.2, 20], [426, 76, 0.6, 22], [322, 116, 1, 16], [560, 60, 1.9, 34], [350, 46, 2.3, 18], [490, 40, 2.8, 30], [600, 58, 3.3, 40], [430, 60, 3.9, 28], [540, 92, 4.3, 24]]).forEach(([x, y, a, r]) => { k.blast(x, y, r, (t - a) / 1.1); });
  for (const [n, x, y, s, r, ph] of rows([['white', 262, 64, 0.72, -0.45, 0], ['blue', 556, 146, 0.86, -1.95, 0.5], ['red', 112, 160, 1.08, -0.55, 0.25], ['gold', 410, 206, 1.24, -1.42, 0.1], ['white', 222, 218, 1.4, -0.85, 0.4]])) {
    const X = x + Math.sin(t * 1.3 + ph * 9) * 5;
    const Y = y + Math.cos(t * 1.6 + ph * 9) * 4 - t * 2;
    const c = n === 'red' ? '#ff5a5f' : n === 'gold' ? '#ff6fae' : n === 'blue' ? '#ffc65a' : '#5fd0ff';
    for (let j = 0; j < 2; j++) {
      const q = ((t * 1.9 + ph + j * 0.5) % 1);
      const m = j ? 1 : -1;
      const a = X + Math.cos(r) * 48 * s - Math.sin(r) * m * 62 * s * 0.98;
      const b = Y + Math.sin(r) * 48 * s + Math.cos(r) * m * 62 * s * 0.98;
      const u0 = ease(q) * 0.9;
      const u1 = Math.min(1, u0 + 0.2);
      if (q < 0.8) {
        beam(k, mix(a, 478, u0), mix(b, 54, u0), mix(a, 478, u1), mix(b, 54, u1), c, (4.4 * (1 - u0) + 1) * s);
      }
      if (q < 0.18) {
        k.star('#fff3e0', a, b, 20 * s, 8, 0.42, t * 9);
      }
    }
    fighter(k, X, Y, s, r, n, t);
  }
  k.place(556 + Math.sin(t * 1.5) * 4, 284 - t * 2, 0.4, -0.75, () => {
    k.place(-190, -240, 1, 0, () => { sleigh(k, t, 0, 0); });
  });
};

export const gameOver: Painter = (k, t) => {
  k.space('#0b0812', ['#2a1222', '#1c1230', '#2c1814'], t, 191);
  planet(k, 320, 760, 560, ['#b0603a', '#5e3426', '#3a221e', '#8a4a34'], -1.57, 1);
  const small = (x: number, y: number, s: number, ox: number, oy: number, f: () => void, i: number): void => {
    k.place(x + Math.sin(t * 0.8 + i) * 5, y + Math.cos(t * 1.1 + i) * 3, s * (1 + t * 0.012), 0, () => { k.place(-ox, -oy, 1, 0, f); });
  };
  small(80, 124, 0.33, 410, 190, () => { skullReaper(k, t, {}); }, 0);
  small(562, 122, 0.36, 410, 190, () => { meteorShip(k, t, {}); }, 1);
  small(330, 112, 0.3, 0, 0, () => { titanFront(k, t); }, 2);
  small(222, 166, 0.5, 410, 170, () => { warMachine(k, t, { shot: 9, spin: t * 20 }); }, 3);
  small(440, 176, 0.5, 430, 170, () => { cosmicHorror(k, t, { jaw: 14, eyes: 1 }); }, 4);
  for (let i = 0; i < 6; i++) {
    saucer(k, 120 + i * 92, 74 + i % 3 * 14, 0.2, t);
  }
  // fire of the bosses
  rows([
    [150, 206, 96, 300, '#ff5a3a'], [300, 206, 270, 268, '#ff8a2e'], [420, 190, 392, 300, '#c05cff'], [90, 140, 60, 230, '#7ff5ff'],
    [540, 140, 590, 250, '#ff7a1e'], [330, 130, 470, 318, '#7dff3a'], [250, 200, 150, 310, '#ff8a2e'],
  ]).forEach(([x1, y1, x2, y2, color], i) => {
    const d = (t * 1.1 + i * 0.31) % 1.5;
    if (d >= 0.6) return;
    const tail = d / 0.6 * 0.8;
    beam(k, mix(x1, x2, tail), mix(y1, y2, tail), mix(x1, x2, tail + 0.2), mix(y1, y2, tail + 0.2), color, 3.4);
  });
  rows([[70, 210], [600, 196], [120, 236]]).forEach(([x, y], i) => { jetplane(k, x + t * (i % 2 ? -7 : 7), y, i === 2 ? 0.5 : 0.9, i % 2 ? 2.9 : 0.25, t); });
  const dying = (n: Fighter, x: number, y: number, s: number, r: number, a: number, v: number): void => {
    const f = ramp(t, a + 1.2, 5.2);
    k.fade(1 - ramp(t, a + 3.4, a + 4.4), () => {
      fighter(k, x + v * t, y + f * 34, s, r + f * 0.5, n, t);
      rows([[0, 0], [-26, 14], [22, -12]]).forEach(([p, q], i) => {
        const z = 16 + 4 * Math.sin(t * 16 + i * 2);
        k.star('#e2482d', x + v * t + p * s, y + f * 34 + q * s, z * 1.4 * s, 8, 0.6, t * 2 + i);
        k.star('#ff9a2e', x + v * t + p * s, y + f * 34 + q * s, z * s, 7, 0.55, -t * 3);
        k.star('#ffd23f', x + v * t + p * s, y + f * 34 + q * s, z * 0.55 * s, 6, 0.5, t * 4);
      });
    });
    k.smoke(x + v * t, y + f * 34 - 8, t + x, 9, '#3a3036', '#231c22', 26 * s, 30, -86);
    k.blast(x, y, 60 * s, (t - a) / 1.2);
    k.blast(x + v * t + 8, y + f * 34, 86 * s, (t - a - 3.3) / 1.3);
  };
  jetplane(k, 40 + t * 5, 250, 0.8, 0.2, t);
  fighter(k, 582 - t * 4, 250, 0.62, 2.9, 'white', t);
  dying('white', 150, 306, 1.05, -0.25, 0.1, 1);
  dying('gold', 396, 312, 1, -2.7, 0.7, -2);
  dying('red', 268 + t * 4, 268, 0.55, -0.4, 1.5, 3);
  k.fade(ramp(t, 3.6, 5.2) * 0.45, () => { k.cover('#05030a'); });
};

export const victory: Painter = (k, t) => {
  const p = ease(t / 5.2);
  k.space('#0a0b1a', ['#1a1c38', '#2a2220', '#141a34'], t * 0.4, 201);
  // the sun rises behind the earth
  const sy = 196 - p * 10;
  for (let i = 0; i < 11; i++) {
    const q = -Math.PI + (i + 0.5) * Math.PI / 11 + Math.sin(t * 0.3 + i) * 0.03;
    k.fade(0.1 + 0.07 * Math.sin(t * 0.8 + i * 2), () => {
      k.poly('#ffb84a', [320, sy, 320 + Math.cos(q - 0.07) * 460, sy + Math.sin(q - 0.07) * 460, 320 + Math.cos(q + 0.07) * 460, sy + Math.sin(q + 0.07) * 460], 0);
    });
  }
  k.fade(0.14, () => { k.oval('#ffb04a', 320, sy, 170); });
  k.fade(0.2, () => { k.oval('#ffb04a', 320, sy, 110); });
  k.fade(0.4, () => { k.oval('#ffc65a', 320, sy, 66); });
  k.oval('#ffe08a', 320, sy, 38);
  k.oval('#fffbe6', 320, sy, 26);
  k.oval('#bfe0ff', 320, 1010, 812);
  k.oval('#4f8ae0', 320, 1013, 812);
  k.oval('#2a56a8', 320, 1019, 812);
  k.oval('#1c3c7c', 320, 1034, 812);
  k.fade(0.75, () => {
    for (let i = 0; i < 13; i++) {
      k.oval('#3f74c4', (rnd(i, 205) * 720 - t * 5 + 720) % 720 - 40, 226 + rnd(i, 206) * 130, 34 + rnd(i, 207) * 50, 0, 2.5 + rnd(i, 208) * 4);
    }
  });
  k.fade(0.5, () => {
    for (let i = 0; i < 9; i++) {
      k.oval('#2f7a6a', rnd(i, 211) * 640, 240 + rnd(i, 212) * 110, 30 + rnd(i, 213) * 40, 0, 5);
    }
  });
  k.fade(0.55, () => { k.oval('#ffd98a', 320, 208, 130, 0, 5); });
  k.fade(0.35, () => { k.poly('#ffd98a', '300 210 340 210 372 360 268 360', 0); });
  const come = (n: Fighter, x0: number, y0: number, x1: number, y1: number, s0: number, s1: number, r: number): void => {
    const x = mix(x0, x1, p) + Math.sin(t * 1.4 + x0) * 3;
    const y = mix(y0, y1, p) + Math.cos(t * 1.7 + x0) * 2.5;
    const s = mix(s0, s1, p);
    k.place(x, y, 1, 0, () => {
      k.ctx.scale(1, 0.72);
      fighter(k, 0, 0, s, Math.PI / 2 + r, n, t);
    });
  };
  come('white', 196, 166, 104, 134, 0.3, 0.62, 0.25);
  come('red', 170, 220, 90, 262, 0.4, 0.98, 0.2);
  come('blue', 466, 220, 566, 262, 0.4, 0.98, -0.2);
  come('white', 258, 222, 224, 284, 0.46, 1.22, 0.08);
  come('gold', 376, 216, 410, 280, 0.46, 1.22, -0.08);
  k.place(mix(420, 506, p), mix(172, 146, p), mix(0.13, 0.33, p), -0.04, () => {
    k.place(-190, -240, 1, 0, () => { sleigh(k, t, 0, 0); });
  });
  for (const [a, x, y, c] of rows([[0.5, 90, 60, '#ff6fae'], [1.35, 540, 50, '#5fe0ff'], [2.2, 210, 90, '#ffd23f'], [3.05, 440, 96, '#7dff3a'], [3.9, 320, 40, '#c08bff']])) {
    const d = (t - a) / 1.5;
    if (d > 0 && d < 1) {
      for (let j = 0; j < 16; j++) {
        const q = j * 0.3927;
        const R0 = 54 * Math.sqrt(d);
        k.fade(1 - d, () => {
          k.line(c, 2.2, [x + Math.cos(q) * R0 * 0.7, y + Math.sin(q) * R0 * 0.7 + d * d * 12, x + Math.cos(q) * R0, y + Math.sin(q) * R0 + d * d * 14]);
          k.oval('#fff', x + Math.cos(q) * R0, y + Math.sin(q) * R0 + d * d * 14, 1.4);
        });
      }
    }
  }
};
