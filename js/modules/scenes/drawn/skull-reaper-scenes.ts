/** The three films of the Skull Reaper, drawn: its arrival, the last of the fight, and its end. */
import { INK, ease, mix, ramp, rnd, rows, type Painter } from './kit.ts';
import { BONE_PAINT, skull, skullMissile, skullReaper } from './skull-reaper.ts';
import { sleigh } from './sleigh.ts';

export const reaperIntro: Painter = (k, t) => {
  const push = 1.03 + ease(t / 5.2) * 0.13;
  const bob = Math.sin(t * 1.7) * 2.5;
  k.space('#0a0a1c', ['#14142f', '#241331', '#10203a'], t, 3);
  k.oval('#1d2f55', 560, 470, 250);
  k.oval('#16233f', 566, 480, 246);
  k.fade(0.5, () => { k.oval('#2a4474', 500, 300, 70, 0, 7); });
  k.line('#7fc4ff', 2, Array.from({ length: 22 }, (_, i) => {
    const q = -2.45 + i * 0.075;
    return [560 + Math.cos(q) * 250, 470 + Math.sin(q) * 250];
  }).flat());
  const lit = ramp(t, 2.1, 2.5) * (1 - ramp(t, 3.7, 4.6));
  k.place(330, 196, push, 0, () => {
    k.place(-322 - ease(t / 5.2) * 16, -178 + bob, 1, 0, () => {
      skullReaper(k, t, { eyes: 0.75 + 0.25 * Math.sin(t * 5) + lit * 0.8, jaw: lit * 7, swing: -0.05 + Math.sin(t * 1.3) * 0.05 + lit * 0.12 });
      if (lit > 0) {
        k.fade(lit, () => {
          k.line('#aef4ff', 2.5, [312, 171, 200, 171]);
          k.line('#aef4ff', 1.4, [316, 171, 140, 171]);
        });
      }
      rows([[2.2, 300, 150], [2.45, 345, 196], [2.7, 262, 206], [2.95, 330, 140]]).forEach(([a, x, y], i) => {
        const d = t - a;
        if (d <= 0) {
          return;
        }
        const q = d * d * 330 + d * 60;
        const sz = 0.4 + d * 0.75;
        const my = y - q * (i % 2 ? -0.02 : 0.12);
        k.fade(0.55 * (1 - ramp(t, 4.2, 5.2)), () => {
          const len = Math.min(q - 20 * sz, 560);
          if (len > 10) {
            for (const [c, h] of rows([['#4a5379', 1], ['#7280a8', 0.5]])) {
              const up = [];
              const lo = [];
              for (let j = 0; j <= 16; j++) {
                const w = j / 16 * len;
                const Y = y + (my - y) * (w / Math.max(q, 1)) + Math.sin(j * 0.9 + i * 2 + t * 2) * (1 + w * 0.008);
                const R = (1.4 + w * 0.016) * (1 + d * 0.35) * h;
                up.push(x + 20 - w, Y - R);
                lo.unshift(x + 20 - w, Y + R);
              }
              k.poly(c, [...up, ...lo], 0);
            }
          }
        });
        if (d < 0.25) {
          k.star('#eaffff', x, y, 24 * (1 - d * 3), 8, 0.45);
        }
        if (q < 640) {
          skullMissile(k, x - q, my, sz);
        }
      });
    });
  });
  for (let i = 0; i < 16; i++) {
    const k1 = (t * 0.22 + rnd(i, 40)) % 1;
    k.fade(1 - k1, () => { k.oval('#ffb04a', rnd(i, 41) * 420 - k1 * 40, 230 + rnd(i, 42) * 110 - k1 * 30, 1.1); });
  }
};

export const reaperDefeatIntro: Painter = (k, t) => {
  k.space('#0e0b25', ['#1c1440', '#2b1440', '#12304a'], t * 2, 8);
  for (let i = 0; i < 9; i++) {
    const x = (rnd(i, 60) * 760 - t * 14 + 760) % 760 - 50;
    const y = rnd(i, 61) * 340;
    k.place(x, y, 0.6 + rnd(i, 62), t * 0.4 + i, () => {
      k.poly('#2c2a48', '-10 -6 0 -11 10 -5 11 6 2 11 -9 7');
      k.poly('#454270', '-10 -6 0 -11 4 -5 -4 0', 0);
    });
  }
  rows([[118, 66, 0.2, 38], [518, 300, 1, 40], [372, 40, 1.6, 22], [84, 300, 3, 26], [566, 72, 3.6, 24]]).forEach(([x, y, a, r]) => { k.blast(x, y, r, (t - a) / 1.3); });
  rows([[215, 86, 0.9], [540, 212, 0.7], [262, 48, 0.6]]).forEach(([x, y, s], i) => {
    k.place(x + Math.sin(t + i) * 8 + t * 4, y - t * 3, s, -0.35, () => {
      k.poly('#7fe3f2', '-22 -2 -42 0 -22 3', 0);
      k.poly('#8a97c4', '-20 -3 -6 -4 2 -18 8 -18 8 -4 26 0 8 4 8 16 2 16 -6 4 -20 4');
    });
  });
  const hit = ramp(t, 2.55, 2.62);
  const shake = t > 2.55 && t < 3.4 ? Math.sin(t * 70) * 4 * (3.4 - t) : 0;
  k.fade(0.9, () => { k.glow('#39d98a', 560, 140, 95); });
  // skulls thrown out in rings, behind and before the ship
  const ring = (a: number, n: number, seed: number): void => {
    const d = t - a;
    if (d <= 0 || d > 2.4) {
      return;
    }
    for (let i = 0; i < n; i++) {
      const q = i / n * 6.283 + seed;
      const r = 30 + d * 190;
      const x = 430 + Math.cos(q) * r * 1.25;
      const y = 140 + Math.sin(q) * r;
      const b = Math.max(20, r - 70 - d * 30);
      k.fade(0.9 * (1 - ramp(d, 1.4, 2.4)), () => {
        k.poly('#e2482d', [x + Math.sin(q) * 6, y - Math.cos(q) * 6, 430 + Math.cos(q) * b * 1.25, 140 + Math.sin(q) * b, x - Math.sin(q) * 6, y + Math.cos(q) * 6], 0);
        k.poly('#ffb04a', [x + Math.sin(q) * 3.4, y - Math.cos(q) * 3.4, 430 + Math.cos(q) * (b + r) / 2 * 1.25, 140 + Math.sin(q) * (b + r) / 2, x - Math.sin(q) * 3.4, y + Math.cos(q) * 3.4], 0);
        skull(k, x, y, 0.3 + d * 0.12, { eyes: 0 });
      });
    }
  };
  k.place(430 + shake, 140 + Math.sin(t * 2) * 3, 0.62, 0.04, () => {
    k.place(-370, -180, 1, 0, () => { skullReaper(k, t, { eyes: 0.9, eyeColor: '#c58bff', jaw: 6 + 8 * hit * (1 - ramp(t, 3.6, 4.6)), swing: 0.12 * Math.sin(t * 2.6) }); });
  });
  ring(0.75, 14, 0.2);
  ring(1.15, 12, 0.45);
  for (let i = 0; i < 4; i++) {
    k.fade(0.6 + 0.4 * Math.sin(t * 12 + i), () => { k.poly('#b06bff', [372, 118 + i * 13, 346 - 6 * Math.sin(t * 9 + i), 121 + i * 13, 372, 124 + i * 13], 0); });
  }
  const sx = 6 + Math.sin(t * 1.4) * 5;
  const sy = Math.sin(t * 2.1) * 3;
  rows([[0, '#35f07a', 205, 150], [0.5, '#ff4a3c', 285, 206], [1, '#35f07a', 285, 206], [1.5, '#ff4a3c', 205, 150]]).forEach(([a, c, x, y]) => {
    const d = ((t - a) % 2 + 2) % 2;
    if (d < 0.55 && (t < 2.5 || t > 3.5)) {
      const e = ramp(d, 0, 0.14);
      const X = mix(x + sx, 436, e);
      const Y = mix(y + sy, 140, e);
      k.fade(0.4, () => { k.line(c, 9, [x + sx, y + sy, X, Y]); });
      k.line(c, 4.5, [x + sx, y + sy, X, Y]);
      k.line('#f6fff0', 1.8, [x + sx, y + sy, X, Y]);
      k.star('#fff3b0', x + sx, y + sy, 15, 8, 0.45, t * 9);
    }
  });
  // the present
  const pr = ramp(t, 1.0, 2.55);
  if (pr > 0 && pr < 1) {
    const x = mix(96, 452, pr);
    const y = mix(190, 140, pr) - Math.sin(pr * 3.14) * 150;
    const s = mix(1.9, 0.5, pr);
    k.place(x, y, s, pr * 7, () => {
      k.poly('#1f9d55', '-15 -11 15 -11 15 13 -15 13');
      k.poly('#2fbf6b', '-17 -15 17 -15 17 -8 -17 -8');
      k.poly('#e2382d', '-4 -15 4 -15 4 13 -4 13', 0);
      k.poly('#ff5a4a', '0 -15 -12 -24 -14 -16', 0.8);
      k.poly('#ff5a4a', '0 -15 12 -24 14 -16', 0.8);
    });
  }
  sleigh(k, t, sx, sy);
  if (t > 2.55) {
    const d = t - 2.55;
    ['#c58bff', '#4f8cff', '#35f07a', '#ff9a2e'].forEach((c, i) => {
      k.fade(1 - ramp(d, 0.5, 1.3), () => { k.star(c, 452 + Math.cos(i * 1.7) * d * 26, 138 + Math.sin(i * 1.7) * d * 26, (70 - i * 8) * Math.sqrt(ramp(d, 0, 0.5)), 11, 0.66, i + d); });
    });
    k.blast(452, 138, 58, d / 1.6);
    k.fade(1 - ramp(d, 0.04, 0.3), () => {
      k.oval('#ffffff', 452, 138, 80);
      k.ctx.fillStyle = '#fff';
      k.fade(0.5, () => { k.ctx.fillRect(-40, -40, 720, 440); });
    });
    k.smoke(455, 132, d, 7, '#3a3550', '#241f3a', 16, 20, -60);
  }
};

export const reaperDefeat: Painter = (k, t) => {
  k.space('#0b0a18', ['#15152b', '#0f1c33', '#2a1a1c'], t * 0.6, 14);
  // sunlit planet
  k.oval('#ffb469', 230, 900, 640);
  k.oval('#c97a45', 236, 906, 636);
  k.oval('#8f5238', 246, 916, 628);
  k.oval('#5e3834', 262, 934, 618);
  k.fade(0.5, () => {
    for (let i = 0; i < 7; i++) {
      k.oval('#b06a45', 80 + i * 85, 318 + Math.sin(i * 2) * 16 - (i * 5), 46, 0, 5);
    }
  });
  const debris = (n: number, seed: number, z: number, front = false): void => {
    for (let i = 0; i < n; i++) {
      let x = rnd(i, seed) * 660 - (t * (6 + z * 10));
      const y = front ? 296 + rnd(i, seed + 1) * 50 : rnd(i, seed + 1) * 340 + t * 2;
      if (front) {
        x = 40 + i * 92 - t * 9;
      }
      k.place(x, y, 0.5 + rnd(i, seed + 2) * z, t * (rnd(i, seed + 3) - 0.5) * 1.6 + i, () => {
        if (i % 3 !== 0) {
          k.poly(BONE_PAINT.h3, '-8 -5 6 -8 9 3 -4 7', 0.8);
          return;
        }
        k.line(INK, 5, '-14 -5 14 -5');
        k.line(INK, 5, '-14 5 14 5');
        k.line(BONE_PAINT.h4, 2.2, '-14 -5 14 -5');
        k.line(BONE_PAINT.h4, 2.2, '-14 5 14 5');
        for (const q of [-10, 0, 10]) {
          k.line(BONE_PAINT.h4, 1.8, [q, -5, q + 4, 5]);
        }
      });
    }
  };
  debris(16, 71, 0.6);
  const pulse = t < 3 ? ramp(t, 0.6, 2.7) : 1 - ramp(t, 3.2, 4.9);
  k.place(330, 196, 1 + t * 0.014, -0.16, () => {
    k.place(-392 + Math.sin(t * 0.9) * 2, -188, 0.93, 0, () => {
      k.smoke(480, 40, t, 9, '#2c2940', '#1c1a2e', 17, 26, -70);
      k.smoke(370, 60, t + 3, 7, '#4a4766', '#2c2940', 11, 14, -56);
      // the broken arms
      k.poly(BONE_PAINT.steel3, '330 104 318 60 270 44 214 62 190 92 206 98 232 78 270 68 300 78 312 108');
      k.poly(BONE_PAINT.steel2, '318 60 270 44 214 62 224 64 270 54 306 68', 0);
      k.poly(BONE_PAINT.steel2, '262 48 286 18 296 46 330 38 306 62', 1);
      k.place(172 + t * -3, 122 + t * 4, 1, -0.1 - t * 0.03, () => {
        k.poly(BONE_PAINT.steel2, '22 -30 4 -18 -16 14 -26 62 -10 34 10 6 28 -12');
        k.poly(BONE_PAINT.steel, '22 -30 4 -18 -16 14 -26 62 -16 20 6 -8', 0);
      });
      k.poly(BONE_PAINT.steel3, '520 215 560 226 592 262 596 296 580 300 572 272 548 250 512 244');
      k.poly(BONE_PAINT.steel2, '596 280 622 236 616 296 592 312', 1);
      skullReaper(k, t, { damage: true, core: 0.25 + pulse * 0.75, broken: true, eyes: 0.35 + 0.65 * (1 - ramp(t, 3.6, 5)) * (Math.sin(t * 19) > -0.6 ? 1 : 0.3), engine: 0.25 * (1 - ramp(t, 2, 4)), jaw: 3 });
      rows([[392, 226, 0.3], [446, 212, 1.4], [520, 170, 2.2], [360, 262, 2.9]]).forEach(([x, y, a], i) => {
        const f = 8 + 2 * Math.sin(t * 14 + i * 2);
        k.star('#ff7a2e', x, y, f + 3, 6, 0.55, t * 3 + i);
        k.star('#ffd23f', x, y, f * 0.6, 5, 0.55, -t * 4);
        k.blast(x + 6, y - 4, 26, (t - a) / 0.9);
      });
      const z = Math.floor(t * 11);
      if (t > 0.8 && t < 2.6) {
        k.bolt(196, 96, 330, 72, z, 2.4);
        if (z % 3) {
          k.bolt(250, 58, 318, 110, z + 4, 1.4);
        }
      }
      if (t > 1.5 && t < 3.1) {
        k.bolt(470, 190, 590, 250, z + 7, 2.4);
        k.bolt(590, 250, 628, 330, z + 8, 1.8);
      }
      if (t > 3.5 && t < 4.7 && z % 2) {
        k.bolt(560, 150, 640, 120, z + 3, 1.8);
      }
    });
  });
  debris(7, 84, 1.1, true);
};
