/** The manuals show the tokens as the game draws them (docs/assets/asset-usage-map.md). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { CollectableKind } from '../../js/modules/config/schemas.ts';
import { COLLECTABLE_COLORS } from '../../js/modules/render/collectable-painter.ts';
import { RETRO_COLLECTABLES } from '../../js/modules/render/retro-collectables.ts';
import { config } from '../helpers/world.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8').trim();
const TOKENS = [['save', 'saveToken'], ['load', 'loadToken'], ['nickname', 'nickToken'], ['pilot', 'pilotToken']] as const satisfies readonly (readonly [string, CollectableKind])[];

/** The cells that the paths of a Retro picture fill, row by row. */
function cells(svg: string): string[] {
  const rows = Array.from({ length: 16 }, () => Array.from({ length: 16 }, () => '.'));
  for (const [, x, y, w] of svg.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/gu)) {
    for (let i = 0; i < Number(w); i++) rows[Number(y)]?.splice(Number(x) + i, 1, '#');
  }
  return rows.map((row) => row.join(''));
}

describe('the token pictures of the manuals', () => {
  it.each(TOKENS)('show the %s token of the game', (name, kind) => {
    const sprite = config().rules.collectables.kinds[kind].sprite;
    const colour = COLLECTABLE_COLORS[kind];
    const bitmap = Object.entries(RETRO_COLLECTABLES).find(([id]) => id === sprite)?.[1] ?? [];
    expect(cells(read(`assets/images/styles/retro/manual/${name}-token.svg`))).toEqual(bitmap.map((row) => row.replace(/[^.]/gu, '#')));
    const modern = read(`assets/images/styles/modern/collectables/solid/${sprite}.svg`);
    expect(read(`assets/images/styles/modern/manual/${name}-token.svg`)).toBe(modern.replaceAll('#fff', colour));
    for (const page of ['manual.html', 'manual-hr.html']) {
      for (const style of ['retro', 'modern']) expect(read(page)).toContain(`assets/images/styles/${style}/manual/${name}-token.svg`);
    }
  });
});
