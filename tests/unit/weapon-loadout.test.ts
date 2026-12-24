import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WEAPON_EFFECTS } from '../../shared/weapon-loadout.ts';

const SHIPS = 'assets/images/styles/futuristic/ships';
const hash = (path: string): string => createHash('sha256').update(readFileSync(path)).digest('hex');

describe('the effects on offer', () => {
  it('are never the files enemies fire', () => {
    const enemy = [
      ...['blue', 'pink', 'silver', 'teal'].map((colour) => `${SHIPS}/vfx/projectiles/vfx_proj_${colour}.webp`),
      ...globSync(`${SHIPS}/enemies/*/vfx/*.webp`),
    ];
    expect(enemy.length).toBeGreaterThan(4);
    const taken = new Set(enemy.map(hash));
    const offered = [
      ...WEAPON_EFFECTS.blaster.map((id) => `${SHIPS}/vfx/projectiles/vfx_proj_${id}.webp`),
      ...WEAPON_EFFECTS.beam.map((id) => `${SHIPS}/vfx/beams/vfx_beam_${id}.webp`),
    ];
    for (const path of offered) expect(taken.has(hash(path)), path).toBe(false);
    // The check itself works: this one is an enemy shot under another name.
    expect(taken.has(hash(`${SHIPS}/vfx/projectiles/vfx_proj_electric.webp`))).toBe(true);
  });
});
