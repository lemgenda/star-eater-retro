import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { shipAppearanceConfig, parseShipAppearanceConfig } from '../../shared/ship-appearance.ts';
import { VISUAL_STYLE_IDS, DEFAULT_VISUAL_STYLE } from '../../shared/visual-styles.ts';
import { DEFAULT_FUTURISTIC_SHIP_DESIGN, FUTURISTIC_SHIP_DESIGN_IDS } from '../../shared/ship-designs.ts';

describe('shared ship appearance configuration', () => {
  it('loads the versioned sandbox-authored defaults', () => {
    expect(shipAppearanceConfig.version).toBe(1);
    expect(shipAppearanceConfig.defaults.visualStyle).toBe(DEFAULT_VISUAL_STYLE);
    expect(shipAppearanceConfig.defaults.futuristicDesign).toBe(DEFAULT_FUTURISTIC_SHIP_DESIGN);
    expect(shipAppearanceConfig.defaults.hullColor).toMatch(/^#[0-9a-f]{6}$/i);
    expect(shipAppearanceConfig.defaults.decalColor === null || /^#[0-9a-f]{6}$/i.test(shipAppearanceConfig.defaults.decalColor)).toBe(true);
  });

  it('references each checked-in top-down WebP Futuristic sheet asset', () => {
    const assets = join(process.cwd(), 'assets/images/styles/futuristic/ships');
    for (const design of FUTURISTIC_SHIP_DESIGN_IDS) {
      expect(typeof shipAppearanceConfig.futuristic.sheets[design]).toBe('string');
      expect(existsSync(join(assets, shipAppearanceConfig.futuristic.sheets[design]))).toBe(true);
    }
    expect(Object.keys(shipAppearanceConfig.futuristic.sheets)).toEqual([...FUTURISTIC_SHIP_DESIGN_IDS]);
    expect(Object.keys(shipAppearanceConfig.futuristic.orientations)).toEqual([...FUTURISTIC_SHIP_DESIGN_IDS]);
    expect(Object.keys(shipAppearanceConfig.futuristic.keyThresholds)).toEqual([...FUTURISTIC_SHIP_DESIGN_IDS]);
    expect(Object.keys(shipAppearanceConfig.futuristic.shields)).toEqual([...FUTURISTIC_SHIP_DESIGN_IDS]);
  });

  it('parses production appearance exports and rejects incomplete preset maps', () => {
    expect(parseShipAppearanceConfig(shipAppearanceConfig)).toEqual(shipAppearanceConfig);
    const incomplete = {
      ...shipAppearanceConfig,
      futuristic: {
        ...shipAppearanceConfig.futuristic,
        sheets: { ...shipAppearanceConfig.futuristic.sheets, white: undefined }
      }
    };
    expect(() => parseShipAppearanceConfig(incomplete)).toThrow();
  });

  it('defines valid geometry for every visual style and keeps mirrored mounts symmetric', () => {
    expect(Object.keys(shipAppearanceConfig.mounts)).toEqual([...VISUAL_STYLE_IDS]);
    for (const style of VISUAL_STYLE_IDS) {
      const { modules, engine } = shipAppearanceConfig.mounts[style];
      expect(modules.noseBlasters).toEqual([{ x: 0.22, y: 0 }]);
      expect(modules.innerWingBlasters).toHaveLength(2);
      expect(modules.wingTipLasers).toHaveLength(2);
      expect(modules.innerWingBlasters.at(0)?.y).toBe(-(modules.innerWingBlasters.at(1)?.y ?? 0));
      expect(modules.wingTipLasers.at(0)?.y).toBe(-(modules.wingTipLasers.at(1)?.y ?? 0));
      for (const point of [...Object.values(modules).flat(), engine]) {
        expect(point.x).toBeGreaterThanOrEqual(-0.5);
        expect(point.x).toBeLessThanOrEqual(0.5);
        expect(point.y).toBeGreaterThanOrEqual(-0.5);
        expect(point.y).toBeLessThanOrEqual(0.5);
      }
    }
  });

  it('keeps combat mount anchors style-independent until gameplay has an explicit style adapter', () => {
    // Combat currently uses the Retro mount table as its canonical geometry.
    // Keep every rendered style on the same anchors so changing ship artwork
    // cannot silently change projectile or beam origins.
    for (const style of VISUAL_STYLE_IDS) {
      expect(shipAppearanceConfig.mounts[style]).toEqual(shipAppearanceConfig.mounts.retro);
    }
  });

  it('validates each Futuristic design orientation', () => {
    for (const design of ['comet', 'hunter', 'shadow', 'striker', 'thunder', 'starfighter', 'battlestar', 'scout', 'interceptor'] as const) {
      expect(['down', 'up']).toContain(shipAppearanceConfig.futuristic.orientations[design]);
    }
  });

  it('validates per-design sprite key thresholds', () => {
    for (const design of ['comet', 'hunter', 'shadow', 'striker', 'thunder', 'starfighter', 'battlestar', 'scout', 'interceptor'] as const) {
      expect(shipAppearanceConfig.futuristic.keyThresholds[design]).toBeGreaterThanOrEqual(0);
      expect(shipAppearanceConfig.futuristic.keyThresholds[design]).toBeLessThanOrEqual(80);
    }
  });

  it('keeps every design shield inside the sandbox control range', () => {
    for (const design of ['comet', 'hunter', 'shadow', 'striker', 'thunder', 'starfighter', 'battlestar', 'scout', 'interceptor'] as const) {
      const shield = shipAppearanceConfig.futuristic.shields[design];
      expect(['sprite', 'css']).toContain(shield.source);
      expect(shield.scale).toBeGreaterThanOrEqual(0.8);
      expect(shield.scale).toBeLessThanOrEqual(2);
      expect(shield.yOffset).toBeGreaterThanOrEqual(-60);
      expect(shield.yOffset).toBeLessThanOrEqual(60);
    }
  });
});
