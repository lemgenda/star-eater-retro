/** The three films of the Biohazard Titan, drawn: its arrival, the last of the fight, and its end. */
import { clouds, planet, rocks } from './backdrop.ts';
import { TITAN_PAINT, claw, spit, titanAbove, titanFront, titanPlace } from './biohazard-titan.ts';
import { fighter, saucer } from './craft.ts';
import { INK, ease, ramp, rnd, rows, type Painter } from './kit.ts';
import { beam } from './parts.ts';

export const titanIntro: Painter = (k, t) => {
  const p = ease(t / 5.2);
  k.space('#070d0c', ['#12281c', '#0e1f24', '#1b3418'], t, 61);
  planet(k, 560, 640, 380, ['#5fae4a', '#24502c', '#173a24', '#2f6b36'], -1.9, 1);
  const col = [TITAN_PAINT.s, TITAN_PAINT.s2, TITAN_PAINT.s3, '#3a8c33'];
  clouds(k, t + 3, 470, 110, 12 + 0, col, 34 + p * 16, 60, -90, 3, 0.35 + p * 0.5);
  clouds(k, t + 2, 590, 210, 12, col, 34 + p * 18, 50, -60, 5, 0.35 + p * 0.5);
  titanPlace(k, 372 - p * 8, 186 + Math.sin(t * 1.6) * 3 + p * 6, 0.98 + p * 0.13, () => { titanAbove(k, t); });
  clouds(k, t + 5, 540, 240, 9, [TITAN_PAINT.s2, TITAN_PAINT.s, '#6cc04e'], 22 + p * 20, 60, -20, 9, 0.2 + p * 0.55);
  for (let i = 0; i < 18; i++) {
    const q = (t * 0.25 + rnd(i, 70)) % 1;
    k.fade(1 - q, () => { k.oval(TITAN_PAINT.g, rnd(i, 71) * 620 - q * 50, 170 + rnd(i, 72) * 180 + q * 20, 1.3); });
  }
};

export const titanDefeatIntro: Painter = (k, t) => {
  k.space('#0a1024', ['#10264a', '#2a1a2c', '#123a3a'], t * 2, 77);
  rocks(k, t, 8, 78, '#2a2c40', '#474a68', 16);
  const p = ramp(t, 1.6, 5);
  clouds(k, t + 4, 470, 90, 12, [TITAN_PAINT.s, TITAN_PAINT.s2, TITAN_PAINT.s3], 26 + p * 30, 60, -60, 12, 0.15 + p * 0.75);
  clouds(k, t + 1, 590, 150, 10, [TITAN_PAINT.s2, TITAN_PAINT.s, '#6cc04e'], 24 + p * 34, 40, -50, 15, 0.15 + p * 0.75);
  rows([[606, 154, 0.1, 24], [572, 330, 0.2, 46], [84, 128, 1, 18], [340, 108, 1.9, 18], [560, 326, 2.4, 44], [104, 130, 3.4, 22]]).forEach(([x, y, a, r]) => { k.blast(x, y, r, (t - a) / 1.5); });
  saucer(k, 200, 38, 0.5, t);
  saucer(k, 592, 52, 0.32, t);
  saucer(k, 48, 226, 0.42, t);
  saucer(k, 128, 76, 1, t);
  const X = 450 + Math.sin(t * 1.1) * 5;
  const Y = 142 + Math.sin(t * 1.9) * 4;
  const hit = t > 2.4 && t < 4.9;
  k.place(X + (hit ? Math.sin(t * 60) * 1.4 : 0), Y, 1, 0.02, () => { titanFront(k, t); });
  rows([[0.1, 382, 132, -330, -10], [0.5, 380, 176, -280, 40], [0.9, 472, 146, 90, 260], [1.7, 382, 132, -340, 60], [2.1, 472, 146, 60, 270], [3.1, 380, 176, -120, 240], [3.7, 472, 146, 110, 230]]).forEach(([a, x, y, dx, dy]) => { spit(k, a, t, x, y, dx, dy); });
  const sx = 206 + Math.sin(t * 1.3) * 6;
  const sy = 236 + Math.sin(t * 2.2) * 4;
  if ((t > 1.2 && t < 1.8) || (t > 2.5 && t < 3.3) || (t > 3.8 && t < 4.7)) {
    for (const [a, b, c, d] of rows([[-112, -68, 384, 140], [86, 66, 470, 150]])) {
      beam(k, sx + a + 20, sy + b, c, d, '#5fd0ff', 5 + Math.sin(t * 50));
      k.star('#eaffff', sx + a + 20, sy + b, 17, 8, 0.42, t * 9);
      k.star('#ffffff', c, d, 13 + 4 * Math.sin(t * 40), 8, 0.45, -t * 9);
    }
  }
  fighter(k, sx, sy, 1.5, -0.38, 'white', t);
  saucer(k, 438, 284, 0.8, t);
};

export const titanDefeat: Painter = (k, t) => {
  k.space('#070c0b', ['#12251a', '#0e1c20', '#1a2f16'], t * 0.5, 91);
  planet(k, 470, 700, 440, ['#5f9c4a', '#264f2c', '#193a24', '#2f6b36'], -1.75, 1);
  const p = ramp(t, 2.6, 5);
  clouds(k, t + 3, 480, 80, 11, [TITAN_PAINT.s, TITAN_PAINT.s2, TITAN_PAINT.s3], 30 + p * 18, 60, -80, 21, 0.2 + p * 0.65);
  k.smoke(560, 30, t, 8, '#3a3431', '#221f22', 17, 56, -50);
  rocks(k, t, 14, 93, TITAN_PAINT.a, TITAN_PAINT.c, 8);
  titanPlace(k, 378 + Math.sin(t * 0.9) * 2, 186 + t * 1.5, 1 + t * 0.01, () => {
    titanAbove(k, t * 0.6, { damage: true, engine: 0.35 * (1 - ramp(t, 1.5, 4)) });
    rows([[84, -34, 0.2], [108, 52, 1.1], [-120, -30, 1.8], [20, 80, 0.8], [-140, 34, 2.6]]).forEach(([x, y, a], i) => {
      const f = 7 + 2 * Math.sin(t * 15 + i);
      k.line(INK, 1.8, [x - 12, y - 6, x - 3, y + 2, x + 4, y - 4, x + 12, y + 5]);
      k.star('#ff7a2e', x, y, f + 3, 6, 0.55, t * 3 + i);
      k.star('#ffd23f', x, y, f * 0.6, 5, 0.55, -t * 4);
      k.blast(x, y, 24, (t - a) / 0.9);
    });
  });
  // acid out of the burst tanks
  const jet = (x: number, y: number, a: number, q: number, pw: number): void => {
    const d = t - a;
    if (d < 0) {
      return;
    }
    const on = 1 - ramp(d, 2, 3.4);
    for (let i = 0; i < 26; i++) {
      const u = ((d * 1.1 + i / 26) % 1);
      if (d * 1.1 < i / 26) {
        continue;
      }
      const v = pw * (0.7 + rnd(i, 97) * 0.6);
      const b = q + (rnd(i, 98) - 0.5) * 0.6;
      const X = x + Math.cos(b) * v * u;
      const Y = y + Math.sin(b) * v * u + 110 * u * u;
      k.fade(on * (1 - u * 0.6), () => { k.oval(i % 3 ? TITAN_PAINT.g : TITAN_PAINT.g3, X, Y, (i % 4 + 2.4) * (1.3 - u * 0.6)); });
    }
    if (d < 0.7) {
      k.fade(1 - d / 0.7, () => {
        k.glow(TITAN_PAINT.g, x, y, 70 * (0.4 + d));
        k.star(TITAN_PAINT.g, x, y, 34 * (0.6 + d), 9, 0.6, d);
        k.star(TITAN_PAINT.g2, x, y, 20, 8, 0.55, -d);
        k.oval('#fff', x, y, 9);
      });
    }
  };
  jet(294, 170, 0.5, -2.7, 120);
  jet(406, 72, 1.3, -2, 90);
  jet(510, 142, 1.9, -0.4, 130);
  jet(398, 230, 2.4, 1.1, 120);
  k.place(166 - t * 7, 226 + t * 3, 1.15, 0.25 - t * 0.08, () => {
    claw(k, 0, 0, 1, 0, 0.4);
    for (let i = 0; i < 5; i++) {
      k.line('#c96a3a', 2, [38, -8 + i * 4, 50 + i * 2, -16 + i * 8 + Math.sin(t * 5 + i) * 2]);
    }
  });
  clouds(k, t + 6, 470, 220, 9, [TITAN_PAINT.s2, TITAN_PAINT.s], 20 + p * 22, 70, -10, 29, 0.1 + p * 0.55);
};
