/** The three films of The Machine, drawn: its arrival, the last of the fight, and its end. */
import { clouds, planet, rocks } from './backdrop.ts';
import { fighter, jetplane, rocket } from './craft.ts';
import { INK, ease, mix, ramp, rnd, rows, type Painter } from './kit.ts';
import { beam, trail } from './parts.ts';
import { MACHINE_PAINT, warMachine } from './the-machine.ts';

export const machineIntro: Painter = (k, t) => {
  k.space('#0a0c18', ['#131a2c', '#2b1a18', '#10202a'], t, 101);
  planet(k, 700, 640, 370, ['#a9c6ff', '#5a6f9a', '#3c4c74', '#8a7a6a'], -2, 1);
  const p = ease(t / 5.2);
  const fire = ramp(t, 1.5, 1.7) * (1 - ramp(t, 3.2, 3.6));
  clouds(k, t + 2, 540, 250, 12, ['#5a4438', '#43352f', '#6d5040'], 30 + p * 26, -60, 30, 103, ramp(t, 1.6, 3) * 0.7);
  k.blast(616, 150, 40, (t - 2.1) / 1.5);
  k.blast(610, 318, 24, (t - 0.3) / 1.3);
  k.place(400, 190, 1 + p * 0.16, 0, () => {
    k.place(-392 - p * 10, -186 + Math.sin(t * 1.5) * 3, 1, 0, () => {
      const sh: (readonly [number, number])[] = [];
      for (let i = 0; i < 8; i++) {
        const a = 1.55 + i * 0.21;
        const d = t - a;
        if (d > 0) {
          sh.push([i, d]);
        }
      }
      for (const [i, d] of sh) {
        const [x0, y0] = i % 2 ? [318, 66] as const : [452, 40] as const;
        const q = Math.min(d * d * 420 + d * 160, 900);
        const y = y0 - 6 + (i % 4 - 1.6) * 12 + (i % 3 - 1) * q * 0.07 - q * 0.05;
        trail(k, [x0 - q, y, x0 - q * 0.5, mix(y0, y, 0.45) + 4, x0, y0], 4 + d * 5, i % 2 ? '#6a6470' : '#544e5c', 0.75 * (1 - ramp(d, 1.4, 3.2)));
      }
      warMachine(k, t, { shot: 1.9, spin: t * (2 + fire * 16), hot: 0.3 + fire * 0.5, eyes: 0.8 + 0.2 * Math.sin(t * 6) + fire * 0.4 });
      for (const [i, d] of sh) {
        const [x0, y0] = i % 2 ? [318, 66] as const : [452, 40] as const;
        const q = d * d * 420 + d * 160;
        const y = y0 - 6 + (i % 4 - 1.6) * 12 + (i % 3 - 1) * q * 0.07 - q * 0.05;
        if (d < 0.35) {
          k.star(MACHINE_PAINT.o, x0, y0, 46 * (1 - d * 2), 9, 0.55, i);
          k.star(MACHINE_PAINT.o2, x0, y0, 28 * (1 - d * 2), 8, 0.5, -i);
        }
        if (q < 800) {
          rocket(k, x0 - q, y, 0.7 + d * 0.8, Math.PI + 0.05 - (i % 3 - 1) * 0.07, t);
        }
      }
      if (fire > 0) {
        k.fade(fire * 0.4, () => {
          k.glow(MACHINE_PAINT.o, 320, 70, 80);
          k.glow(MACHINE_PAINT.o, 455, 44, 90);
        });
      }
    });
  });
  clouds(k, t + 7, 430, 350, 10, ['#4a3b38', '#5a4840'], 34 + p * 20, -70, -14, 107, ramp(t, 1.8, 3.6) * 0.65);
};

export const machineDefeatIntro: Painter = (k, t) => {
  k.space('#0e0b22', ['#221a4a', '#3a1c30', '#1a1a44'], t * 2, 111);
  rocks(k, t, 12, 112, '#2c2a3c', '#4c4860', 18);
  rows([[30, 130, 0.1, 40], [630, 340, 0.9, 34], [24, 130, 3.3, 62], [250, 60, 2.3, 22], [350, 330, 1.8, 24]]).forEach(([x, y, a, r]) => { k.blast(x, y, r, (t - a) / 1.4); });
  jetplane(k, 146 + Math.sin(t) * 6 + t * 5, 90, 1.1, 0.12, t);
  jetplane(k, 206 + t * 8, 44, 0.55, 0.1, t);
  jetplane(k, 300 + t * 6, 108, 0.5, 0.2, t);
  k.fade(0.8, () => {
    for (let i = 0; i < 9; i++) {
      const q = i * 0.7 + t * 0.1;
      k.poly('#5a2c2a', [470 + Math.cos(q) * 60, 130 + Math.sin(q) * 70, 470 + Math.cos(q - 0.05) * 300, 130 + Math.sin(q - 0.05) * 300, 470 + Math.cos(q + 0.05) * 300, 130 + Math.sin(q + 0.05) * 300], 0);
    }
  });
  k.glow(MACHINE_PAINT.o, 470, 140, 130);
  const fly: (readonly [x0: number, y0: number, x: number, y: number, d: number, m: number])[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * 0.33) % 2.6;
    const d = ((t - a) % 2.6 + 2.6) % 2.6;
    if (t >= a && d < 1.7) {
      const L = i % 2;
      const x0 = L ? 424 : 518;
      const y0 = 44;
      const m = i % 4 < 3 ? -1 : 1;
      const X = x0 + m * (110 + i * 17) * d * 1.3;
      const Y = y0 - 130 * d + 190 * d * d * (1 + i % 3 * 0.12);
      fly.push([x0, y0, X, Y, d, m]);
    }
  }
  for (const [x0, y0, X, Y, d] of fly) {
    const h = d / 2;
    const mx = x0 + (X - x0) / 2;
    const my = y0 - 130 * h + 190 * h * h;
    trail(k, [x0, y0, mx, my, X, Y], 4.5, '#6b6476', 0.7 * (1 - ramp(d, 1.1, 1.7)));
  }
  const hit = Math.sin(t * 46) * 1.1;
  k.place(470 + hit, 150 + Math.sin(t * 1.8) * 3, 0.74, 0.02, () => {
    k.place(-420, -190, 1, 0, () => { warMachine(k, t, { shot: 9, spin: t * 22, hot: 0.8, aim: 0.35 + Math.sin(t * 2) * 0.06, eyes: 1 }); });
  });
  for (const [, , X, Y, d, m] of fly) {
    const v = -130 + 380 * d * 1.1;
    rocket(k, X, Y, 0.6 + d * 0.25, Math.atan2(v, m * 170), t);
  }
  const g = Math.floor(t * 17);
  if (g % 3) {
    for (const [x, y, q] of rows([[252, 206, 2.75], [566, 298, 2]])) {
      k.place(x, y, 1, q, () => {
        k.star(MACHINE_PAINT.o, 12, 0, 20 + g % 2 * 6, 8, 0.42, g);
        k.star('#fff3b0', 10, 0, 11, 7, 0.45, -g);
        for (let i = 0; i < 3; i++) {
          k.line(MACHINE_PAINT.o2, 2.4, [34 + ((t * 700 + i * 70) % 190), i * 3 - 3, 50 + ((t * 700 + i * 70) % 190), i * 3 - 3]);
        }
      });
    }
  }
  const x = 178 + Math.sin(t * 1.4) * 5;
  const y = 236 + Math.sin(t * 2) * 4;
  fighter(k, x, y, 1.5, -0.3, 'gold', t);
  if (Math.floor(t * 9) % 2) {
    for (const [a, b] of rows([[104, -124], [164, 46]])) {
      const c = x + a - 14;
      const d = y + b * 0.62 + 16;
      beam(k, c, d, mix(c, 450, 0.85), mix(d, 170, 0.85), '#5fe0ff', 4);
      k.star('#fff3b0', c, d, 17, 8, 0.42, t * 9);
    }
  }
  if (t > 1) {
    for (let i = 0; i < 3; i++) {
      const d = (t * 1.6 + i * 0.37) % 1;
      k.star(MACHINE_PAINT.o2, 430 + rnd(Math.floor(t * 1.6 + i * 0.37), i) * 70, 120 + rnd(Math.floor(t * 1.6 + i * 0.37), i + 5) * 80, 20 * (1 - d), 8, 0.5, d * 4);
    }
  }
  jetplane(k, 536 + Math.sin(t * 1.2) * 5, 300 - t * 3, 1, -2.1, t);
};

export const machineDefeat: Painter = (k, t) => {
  k.space('#090b18', ['#121a30', '#141428', '#241c1c'], t * 0.5, 121);
  planet(k, 240, 860, 610, ['#ffd08a', '#c58a55', '#7a5a4c', '#e0a868'], -1.6, 1);
  k.fade(0.4, () => { k.star('#ffe0a0', 206, 252, 70, 12, 0.3, t * 0.1); });
  k.smoke(470, 30, t, 8, '#3a3a48', '#24242f', 22, 40, -56);
  k.smoke(590, 120, t + 3, 8, '#3a3a48', '#24242f', 18, 40, -60);
  k.smoke(270, 170, t + 1, 6, '#55566a', '#3a3a48', 11, -4, -70);
  rocks(k, t, 14, 123, MACHINE_PAINT.a, MACHINE_PAINT.b, 9);
  k.place(420, 190, 1 + t * 0.012, 0.05 + t * 0.008, () => {
    k.place(-410 + Math.sin(t) * 2, -186 + t * 1.6, 1, 0, () => {
      warMachine(k, t * 0.5, { damage: true, jet: 0, spin: Math.min(t, 2) * 3, aim: -0.1, eyes: (0.3 + 0.7 * (1 - ramp(t, 3.4, 4.9))) * (Math.sin(t * 21) > -0.55 ? 1 : 0.35) });
      rows([[350, 130], [444, 170], [540, 130], [300, 226], [470, 290], [380, 182]]).forEach(([x, y], i) => {
        k.poly(MACHINE_PAINT.i, [x - 9, y - 3, x - 2, y - 8, x + 4, y - 3, x + 10, y + 1, x + 3, y + 7, x - 5, y + 5], 0);
        k.line(INK, 1.8, [x - 20, y - 8, x - 8, y - 2, x - 1, y + 8, x + 7, y + 4, x + 19, y + 12]);
        const f = 6 + 2 * Math.sin(t * 15 + i);
        k.star('#ff7a2e', x, y, f + 2, 6, 0.55, t * 3 + i);
        k.star('#ffd23f', x, y, f * 0.55, 5, 0.5, -t * 3);
      });
      rows([[536, 132, 0.3, 34], [444, 172, 0.9, 40], [352, 124, 1.3, 30], [470, 290, 1.6, 32], [300, 226, 2, 30], [410, 214, 2.7, 48]]).forEach(([x, y, a, r]) => { k.blast(x, y, r, (t - a) / 1.2); });
      k.smoke(446, 170, t, ramp(t, 1.6, 2) * 7 | 0, '#4a4a5c', '#2f2f3d', 16, 18, -50);
      k.smoke(352, 120, t + 2, ramp(t, 2, 2.4) * 7 | 0, '#4a4a5c', '#2f2f3d', 15, -20, -56);
    });
  });
  const d = ramp(t, 3, 5.2);
  if (d > 0) {
    k.place(mix(430, -60, d), mix(150, 250, d), 0.4 + d * 3.4, d * 3, () => {
      k.poly(MACHINE_PAINT.a, '-16 -10 8 -18 20 -6 16 16 -8 20 -20 6');
      k.poly(MACHINE_PAINT.d, '-16 -10 8 -18 14 -6 -4 6', 0);
      k.poly(MACHINE_PAINT.c, '-16 -10 -4 6 -8 20 -20 6', 0);
      k.line(INK, 1.2, '4 -16 0 -4 6 4');
    });
  }
};
