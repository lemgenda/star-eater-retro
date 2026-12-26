/** What lies behind the ships: planets, rocks and clouds. */
import { pick, rnd, type Kit } from './kit.ts';

export function planet(k: Kit, x: number, y: number, r: number, [rim, day, land, cloud]: readonly [string, string, string, string], at: number, lit: number): void {
  k.oval(rim, x, y, r);
  k.oval(day, x + lit * 5, y + 7, r - 3);
  k.oval(land, x + lit * 12, y + 20, r - 7);
  for (let i = 0; i < 7; i++) {
    const q = at + (i - 3) * 0.12;
    k.fade(0.45, () => { k.oval(cloud, x + Math.cos(q) * (r - 24 - i % 3 * 16), y + Math.sin(q) * (r - 24 - i % 3 * 16), 34 + i * 4, 0, 4); });
  }
}

export function rocks(k: Kit, t: number, n: number, seed: number, c1: string, c2: string, speed = 12): void {
  for (let i = 0; i < n; i++) {
    const x = (rnd(i, seed) * 760 - t * speed * (0.6 + rnd(i, seed + 4)) + 1520) % 760 - 50;
    const y = rnd(i, seed + 1) * 350;
    k.place(x, y, 0.35 + rnd(i, seed + 2) * 0.9, t * (rnd(i, seed + 3) - 0.5) + i, () => {
      k.poly(c1, '-10 -6 0 -11 10 -5 11 6 2 11 -9 7');
      k.poly(c2, '-10 -6 0 -11 4 -5 -4 0', 0);
    });
  }
}

// slow clouds of flat puffs
export function clouds(k: Kit, t: number, x: number, y: number, n: number, cols: readonly string[], size: number, dx: number, dy: number, seed = 1, a = 0.9): void {
  for (let i = 0; i < n; i++) {
    const q = (t * 0.16 + i / n) % 1;
    k.fade(a * Math.min(1, q * 5) * (1 - q * 0.8), () => { k.oval(pick(cols, i), x + dx * q + (rnd(i, seed) - 0.5) * size * 2.2, y + dy * q + (rnd(i, seed + 1) - 0.5) * size * 1.4, size * (0.45 + q * 0.8)); });
  }
}
