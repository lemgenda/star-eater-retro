/**
 * The schema of the asset manifest (docs/assets/asset-manifest.json):
 * one entry per file under assets/, with what can be measured and what
 * the inventory established (docs/assets/README.md). The manifest is the
 * authoritative asset inventory; tests/unit/asset-manifest.test.ts keeps
 * it in step with the files and the data that names them.
 */
import * as z from 'zod';
import { VISUAL_STYLE_IDS } from '../shared/visual-styles.ts';

/** Categories from the prompt pack, Part II (kebab case). */
const ASSET_CATEGORIES = [
  'player-ship',
  'player-ship-components',
  'player-weapons',
  'enemies',
  'bosses',
  'enemy-weapons',
  'projectiles',
  'collectibles',
  'explosions-and-impacts',
  'shield-and-energy-effects',
  'engine-and-movement-effects',
  'backgrounds-and-environments',
  'hud-and-gameplay-ui',
  'menus-and-modals',
  'branding',
  'fonts',
  'music',
  'sound-effects',
  'ambient-audio',
  'animation-and-particle-definitions',
  'shaders-and-materials',
  'other-media',
] as const;

const USAGE_STATUSES = [
  'active',
  'referenced',
  'unused',
  'obsolete',
  'duplicate',
  'missing',
  'placeholder',
  'needs_review',
  'unknown',
] as const;

/** What happens to the asset in the style work: kept, adapted, replaced, only briefed, or blocked on a licence. */
const REPLACEMENT_STATUSES = ['keep', 'adapt', 'replace', 'brief', 'needs-licence'] as const;

const GAME_MODES = ['campaign', 'endless'] as const;

const dimensions = z.object({
  width: z.number().positive(),
  height: z.number().positive(),
  /** `px` for raster files, `viewBox` for SVG user units. */
  unit: z.enum(['px', 'viewBox']),
});

const entry = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u),
  name: z.string().min(1),
  path: z.string().regex(/^assets\/[A-Za-z0-9_/.()+ -]+$/u),
  fileType: z.string().min(1),
  mediaType: z.string().min(1),
  category: z.enum(ASSET_CATEGORIES),
  subcategory: z.string().nullable(),
  description: z.string().min(1),
  dimensions: dimensions.nullable(),
  frameCount: z.int().positive().nullable(),
  frameRate: z.number().positive().nullable(),
  /** Seconds, measured with ffprobe. */
  duration: z.number().positive().nullable(),
  format: z.string().min(1),
  fileSize: z.int().positive(),
  transparency: z.boolean().nullable(),
  colourSpace: z.string().nullable(),
  source: z.string().min(1),
  /** An SPDX id, `project-owned`, or null when the licence is not recorded. */
  license: z.string().nullable(),
  attribution: z.string().nullable(),
  usageStatus: z.enum(USAGE_STATUSES),
  /** Repository files that name the asset. */
  usageReferences: z.array(z.string()),
  // Empty until the asset's campaign/endless runtime use has been verified.
  gameModes: z.array(z.enum(GAME_MODES)),
  visualStyles: z.array(z.enum(VISUAL_STYLE_IDS)).min(1),
  layer: z.string().nullable(),
  progressionDependency: z.string().nullable(),
  customizationDependency: z.string().nullable(),
  animationState: z.string().nullable(),
  replacementStatus: z.enum(REPLACEMENT_STATUSES),
  notes: z.string().nullable(),
});

export const assetManifestSchema = z.object({
  $schema: z.string(),
  version: z.literal(1),
  generated: z.iso.date(),
  assets: z.array(entry).min(1),
});
