/** The signs of the roles for Retro, in pixels; Modern and Futuristic have files (css/components/role-icon.css). */
import type { Role } from '../../../shared/roles.ts';

/** Pixels along a side of a sign. */
export const ROLE_SIGN = 10;

const SIGNS = {
  player: [
    '....##....',
    '....##....',
    '...####...',
    '...####...',
    '..######..',
    '..######..',
    '.########.',
    '.###..###.',
    '###....###',
    '##......##',
  ],
  tester: [
    '..######..',
    '...#..#...',
    '...#..#...',
    '...#..#...',
    '..#....#..',
    '..#....#..',
    '.########.',
    '.##.#####.',
    '######.###',
    '.########.',
  ],
  moderator: [
    '....##....',
    '.########.',
    '########.#',
    '#######.##',
    '#.####.###',
    '##.##.####',
    '.##..####.',
    '.########.',
    '..######..',
    '....##....',
  ],
  admin: [
    '....##....',
    '#..####..#',
    '##.####.##',
    '##########',
    '##########',
    '.########.',
    '.########.',
    '..........',
    '.########.',
    '.########.',
  ],
} as const satisfies Record<Role, readonly string[]>;

const TONES = {
  player: '#9aa6c8',
  tester: '#5df2a0',
  moderator: '#35d6ff',
  admin: '#ffd700',
} as const satisfies Record<Role, string>;

/** Paint the sign of `role` around a middle, with pixels of `p`. */
export function roleSign(ctx: CanvasRenderingContext2D, role: Role, cx: number, cy: number, p: number): void {
  const rows = SIGNS[role];
  const left = Math.round(cx - (ROLE_SIGN * p) / 2);
  const top = Math.round(cy - (ROLE_SIGN * p) / 2);
  ctx.fillStyle = TONES[role];
  for (const [y, row] of rows.entries()) {
    for (let x = 0; x < row.length; x += 1) if (row[x] === '#') ctx.fillRect(left + x * p, top + y * p, p, p);
  }
}
