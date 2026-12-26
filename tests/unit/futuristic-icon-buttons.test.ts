import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = join(process.cwd(), 'assets/images/styles/futuristic/hud/icon-buttons');
/**
 * No window uses these pictures since the green windows (v0.85.0): their
 * buttons carry words, and the console paints its own. They wait for the
 * owner's word before they go.
 */
const names = [
  'admin-settings', 'campaign', 'close', 'continue', 'finish-game', 'game-manual', 'game-settings', 'game-specs', 'game-tips', 'hangar', 'high-scores', 'hotseat-coop', 'load-game', 'log-in',
  'log-out', 'network-coop', 'profile', 'register', 'replay', 'reset', 'resume', 'save-game', 'skynet', 'skynet-home-team', 'skynet-team', 'survival',
];

describe('Futuristic icon-button pictures', () => {
  it('are one normal and one hover WebP per button, in kebab case', () => {
    expect(readdirSync(DIR).sort()).toEqual(names.flatMap((name) => [`${name}.webp`, `${name}-hover.webp`]).sort());
  });
});
