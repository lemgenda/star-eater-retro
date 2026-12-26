/** The three films of the Cosmic Horror, drawn: its arrival, the last of the fight, and its end. */
import { planet, rocks } from './backdrop.ts';
import { HORROR_PAINT, cosmicHorror, horn } from './cosmic-horror.ts';
import { INK, ease, ramp, rnd, rows, type Painter } from './kit.ts';
import { beam, curve, limb } from './parts.ts';

export const horrorIntro: Painter = (k, t) => {
  const push = 1.02 + ease(t / 5.2) * 0.14;
  const b = Math.sin(t * 1.5) * 4;
  const lit = ramp(t, 1.75, 2.05) * (1 - ramp(t, 2.9, 3.3));
  k.space('#0c0818', ['#1c1236', '#2c1230', '#141a3c'], t, 21);
  planet(k, 620, 560, 280, ['#8fb4ff', '#2a3f7a', '#1b2a55', '#3c5a9a'], -2, 1);
  k.place(400, 180, push, 0, () => {
    k.place(-400 - ease(t / 5.2) * 22, -172 + b, 1, 0, () => {
      cosmicHorror(k, t, { eyes: 0.8 + lit, jaw: 14 - lit * 10 + Math.sin(t * 3) * 3 - ramp(t, 3.3, 4) * 8, glow: 0.75 + lit * 0.6, swing: lit * 14 });
      if (lit > 0) {
        const f = Math.sin(t * 50) * 1.2;
        k.fade(lit, () => {
          beam(k, 344, 152, -60, -40, HORROR_PAINT.g, 6 + f);
          beam(k, 344, 152, -60, 206, HORROR_PAINT.g, 6 + f);
          beam(k, 385, 151, -60, 184, HORROR_PAINT.g, 4);
          k.glow(HORROR_PAINT.g, 362, 150, 70);
          k.star(HORROR_PAINT.g2, 344, 152, 20 + f * 3, 8, 0.4, t * 7);
          k.star(HORROR_PAINT.g2, 385, 151, 18 + f * 3, 8, 0.4, -t * 7);
        });
      }
    });
  });
  for (let i = 0; i < 14; i++) {
    const q = (t * 0.2 + rnd(i, 40)) % 1;
    k.fade(1 - q, () => { k.oval('#ffb04a', 300 + rnd(i, 41) * 330 - q * 40, 270 + rnd(i, 42) * 80 - q * 30, 1.2); });
  }
};

export const horrorDefeatIntro: Painter = (k, t) => {
  const sw = Math.sin(t * 1.25);
  const X = sw * 70 * ramp(t, 0.4, 1.4);
  const roll = Math.sin(t * 1.25 + 0.6) * 0.035;
  k.place(320, 180, 1.06, roll, () => {
    k.place(-320, -180, 1, 0, () => {
      k.space('#0d0a20', ['#1d1440', '#3a1526', '#142045'], t * 3, 33);
      rocks(k, t, 10, 35, '#2c2444', '#483a68', 20);
      rows([[232, 70, 0.3, 26], [150, 150, 1.7, 20], [560, 250, 2.6, 30], [260, 60, 3.6, 24]]).forEach(([x, y, a, r]) => { k.blast(x - X * 0.4, y, r, (t - a) / 1.2); });
      k.place(430 + X, 150 + Math.sin(t * 2) * 6, 0.86 + 0.14 * ramp(t, 1, 4.5), -0.05, () => {
        k.place(-430, -150, 1, 0, () => {
          limb(k, [450, 70, 400, 20, 320, -14, 236, 10], 14, 7, [HORROR_PAINT.b, HORROR_PAINT.c], { light: HORROR_PAINT.g });
          k.poly(HORROR_PAINT.bone, '244 -8 216 -14 196 6 208 0 224 4 212 20 204 30 236 28');
          cosmicHorror(k, t, { eyes: 1, jaw: 16 + 4 * Math.sin(t * 4), glow: 1, swing: 20 * Math.sin(t * 1.8) });
          const c = (t % 1.7) / 1.7;
          if (c > 0.35 && c < 0.8) {
            beam(k, 212, 8, -140, 60, HORROR_PAINT.g, 5 + Math.sin(t * 50));
            k.star(HORROR_PAINT.g2, 210, 8, 18, 8, 0.45, t * 6);
          } else {
            k.glow(HORROR_PAINT.g, 212, 8, 10 + c * 20);
          }
          const c2 = ((t + 0.8) % 1.7) / 1.7;
          if (c2 > 0.35 && c2 < 0.8) {
            beam(k, 160, 206, -140, 300, HORROR_PAINT.g, 6 + Math.sin(t * 50));
            k.star(HORROR_PAINT.g2, 158, 206, 20, 8, 0.45, t * 6);
          }
        });
      });
    });
  });
  // own guns
  const f = t % 0.62 < 0.34;
  if (f) {
    for (const m of [-1, 1]) {
      beam(k, 320 + m * 216, 304, 330 + X * 0.8 + m * 22, 176, '#4fc3ff', 6);
      k.star('#eaffff', 320 + m * 216, 304, 24, 8, 0.4, t * 8);
    }
  }
  const F = '#2b3247';
  const F2 = '#46516f';
  const F3 = '#1a1f30';
  for (const m of [-1, 1]) {
    const x = (v: number): number => 320 + m * v;
    limb(k, [x(120), 300, x(150), 190, x(230), 80, x(350), -10], 13, 16, [F3, F], { pieces: 16, rings: 3 });
    k.line(F2, 2.4, curve([x(112), 296, x(142), 188, x(222), 76, x(340), -14], 14).flat());
    k.poly('#33508f', [x(20), 288, x(60), 290, x(190), 318, x(340), 326, x(340), 370, x(20), 370]);
    k.poly('#4f74c4', [x(24), 291, x(60), 293, x(150), 314, x(60), 316, x(24), 306], 0);
    k.line(INK, 1.2, [x(190), 318, x(150), 350]);
    k.poly('#3d5da8', [x(214), 296, x(330), 328, x(330), 350, x(210), 310]);
    k.poly(F2, [x(196), 294, x(216), 300, x(212), 310, x(192), 303]);
    k.poly(F2, [x(170), 288, x(198), 295, x(194), 303, x(168), 296]);
  }
  k.poly('#4f74c4', '288 292 304 280 336 280 352 292 352 318 288 318');
  k.oval('#c98f2e', 320, 284, 18, 1, 10);
  k.oval('#ffd23f', 317, 281, 11, 0, 5);
  k.poly(F3, '196 306 262 312 378 312 444 306 470 370 170 370');
  k.poly(F, '204 312 262 318 378 318 436 312 440 322 200 322', 0);
  const scr = (x: number, y: number, w: number, h: number): void => {
    k.poly('#0a2540', [x, y, x + w, y, x + w, y + h, x, y + h]);
    k.line('#2f7fb8', 1, [x + 3, y + 3, x + w - 3, y + 3, x + w - 3, y + h - 3, x + 3, y + h - 3, x + 3, y + 3]);
  };
  scr(284, 316, 72, 38);
  scr(222, 320, 54, 32);
  scr(364, 320, 54, 32);
  k.fade(0.9, () => {
    for (const r of [6, 12]) {
      k.line('#4fc3ff', 1, Array.from({ length: 19 }, (_, i) => [320 + Math.cos(i / 3) * r * 1.7, 335 + Math.sin(i / 3) * r]).flat());
    }
    k.line('#7fe3f2', 1.4, [320, 335, 320 + Math.cos(t * 3) * 22, 335 + Math.sin(t * 3) * 13]);
    k.oval('#ff5fc0', 320 + X * 0.2, 331, 2);
    for (const c of [249, 391]) {
      k.line('#4fc3ff', 1, Array.from({ length: 13 }, (_, i) => [c + Math.cos(i / 1.9) * 10, 336 + Math.sin(i / 1.9) * 10]).flat());
      k.line('#4fc3ff', 1, [c - 14, 336, c + 14, 336]);
      k.line('#4fc3ff', 1, [c, 323, c, 349]);
    }
  });
  for (let i = 0; i < 8; i++) {
    k.oval(Math.sin(t * 6 + i * 2) > 0 ? '#ffb04a' : '#6b3a1c', (i < 4 ? 196 + i * 7 : 416 + i * 6), 358, 2);
  }
  // sight
  k.fade(0.85, () => {
    for (const m of [-1, 1]) {
      k.line('#4fc3ff', 2, Array.from({ length: 12 }, (_, i) => [330 + X * 0.8 + m * Math.cos((i - 5.5) * 0.13) * 92, 168 + Math.sin((i - 5.5) * 0.13) * 92]).flat());
    }
    k.line('#4fc3ff', 1.4, Array.from({ length: 20 }, (_, i) => [330 + X * 0.8 + Math.cos(i / 3) * 14, 168 + Math.sin(i / 3) * 14]).flat());
    k.oval('#ff5fc0', 330 + X * 0.8, 168, 1.8);
  });
};

export const horrorDefeat: Painter = (k, t) => {
  k.space('#0c0a18', ['#1c1630', '#241a2c', '#2a1f26'], t * 0.5, 44);
  planet(k, 250, 860, 600, ['#ffd9a0', '#c09a78', '#8a6a66', '#a9806c'], -1.6, 1);
  const fade = 1 - ramp(t, 3, 5);
  const pul = ramp(t, 1.4, 2.4) * (1 - ramp(t, 3, 4.2));
  const bit = (x: number, y: number, s: number, r: number, i: number): void => {
    k.place(x - t * (8 + i % 4 * 4), y + Math.sin(t + i) * 3 + t * (i % 3 - 1) * 3, s, r + t * (i % 2 ? 0.25 : -0.2), () => {
      if (pul > 0.05 && i % 2) {
        k.fade(pul, () => { k.glow(HORROR_PAINT.g, 0, 0, 34); });
      }
      k.poly(HORROR_PAINT.b, '-14 -6 -2 -14 14 -8 10 6 -4 13 -13 7');
      k.poly(HORROR_PAINT.c, '-14 -6 -2 -14 6 -8 -6 0', 0);
      k.fade(fade, () => { k.oval(HORROR_PAINT.g, 9, 2, 3); });
    });
  };
  for (let i = 0; i < 10; i++) {
    bit(60 + rnd(i, 51) * 600, 30 + rnd(i, 52) * 300, 0.5 + rnd(i, 53) * 0.7, i, i);
  }
  k.place(370, 180, 1 + t * 0.012, -0.13, () => {
    k.place(-410 + Math.sin(t * 0.8) * 3, -172, 1, 0, () => {
      k.smoke(560, 70, t, 8, '#5a3f8a', '#38295c', 17, 46, -60);
      k.smoke(420, 60, t + 2, 8, '#6d529c', '#38295c', 13, 16, -64);
      k.smoke(520, 220, t + 4, 6, '#6d529c', '#4b3672', 12, 40, -30);
      cosmicHorror(k, t * 0.45, { broken: true, eyes: 0.25 + 0.75 * fade * (Math.sin(t * 17) > -0.5 ? 1 : 0.4), jaw: 20 - ramp(t, 3, 5) * 8, glow: 0.25 + fade * 0.6 });
      rows([[446, 84, 1.5, 34], [520, 130, 1.9, 44], [588, 150, 2.3, 26], [312, 76, 2.0, 24], [450, 210, 2.7, 28]]).forEach(([x, y, a, r], i) => {
        const d = (t - a) / 1.4;
        if (d > 0 && d < 1) {
          k.fade(1 - d, () => {
            k.glow(HORROR_PAINT.g, x, y, r * 2 * (0.5 + d));
            k.star(HORROR_PAINT.g, x, y, r * (0.5 + d * 0.8), 9, 0.6, i + d);
            k.star(HORROR_PAINT.g2, x, y, r * 0.6 * (1 - d * 0.5), 8, 0.55, -d);
            k.oval('#fff', x, y, r * 0.25 * (1 - d));
          });
        }
        k.line(INK, 2, [x - 12, y - 4, x - 3, y + 3, x + 4, y - 3, x + 13, y + 5]);
      });
    });
  });
  k.place(296 - t * 7, 64 - t * 5, 1, -0.3 - t * 0.12, () => { horn(k, [0, 34, -8, 10, 2, -14, 26, -40], 10); });
  k.place(96 - t * 4, 308 + t * 2, 1, 0.1 - t * 0.02, () => {
    limb(k, [-90, 40, -40, 14, 10, 0, 46, -6], 15, 12, [HORROR_PAINT.a, HORROR_PAINT.c], { light: HORROR_PAINT.g, pieces: 12 });
    k.fade(0.4 + 0.6 * pul, () => { k.glow(HORROR_PAINT.g, 50, -7, 24); });
    for (let i = 0; i < 4; i++) {
      k.line(HORROR_PAINT.e, 2.2, [44, -12 + i * 4, 60 + i * 3, -22 + i * 9 + Math.sin(t * 4 + i) * 3]);
    }
  });
  k.place(596 - t * 3, 206, 1, 0.5 + t * 0.05, () => { limb(k, [0, 30, 8, 6, 0, -14, -20, -34], 9, 1, [HORROR_PAINT.a, HORROR_PAINT.c], { pieces: 9 }); });
  for (let i = 0; i < 5; i++) {
    bit(100 + i * 130, 300 + rnd(i, 57) * 50, 1, i * 2, i + 3);
  }
};
