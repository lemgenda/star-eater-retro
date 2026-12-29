/** The published specification repeats some numbers of the data; both languages must follow it. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import miniBosses from '../../data/mini-bosses.json';

const DOCS = join(import.meta.dirname, '..', '..', 'src', 'docs');
/** Level, how many mini bosses, and the bombs for each. */
const ROW = /<th scope="row">(\d+)<\/th><td>(\d) x [^<]+<\/td><td class="num">(\d+)<\/td>/gu;

describe('the published specification', () => {
  it.each(['game-spec.html', 'game-spec-hr.html'])('names the bombs of every mini boss level as the data does (%s)', (page) => {
    const rows = [...readFileSync(join(DOCS, page), 'utf8').matchAll(ROW)].map(([, ...numbers]) => numbers.map(Number));
    expect(rows).toEqual(miniBosses.levels.map(({ level, count, hits }) => [level, count, hits]));
  });
});
