import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = join(process.cwd(), 'assets/images/styles/futuristic/hud/icon-buttons');
/**
 * No window uses these pictures since the green windows (v0.85.0): their
 * buttons carry words, and the console paints its own. The owner had 13
 * others deleted in v0.89.0; these wait for the owner's word.
 */
const names = [
  'close', 'continue', 'finish-game', 'game-settings', 'hangar', 'log-in',
  'log-out', 'register', 'replay', 'reset', 'resume', 'save-game', 'survival',
];

describe('Futuristic icon-button pictures', () => {
  it('are one normal and one hover WebP per button, in kebab case', () => {
    expect(readdirSync(DIR).sort()).toEqual(names.flatMap((name) => [`${name}.webp`, `${name}-hover.webp`]).sort());
  });
});
