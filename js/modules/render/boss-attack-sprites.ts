/**
 * The prepared effects of the boss attacks in Futuristic, by logical id. Each
 * one is fetched when a boss that uses it appears (`futuristic-boss-art.ts`).
 */
import { assetId } from './asset-id.ts';

const FILES = import.meta.glob<string>(
  [
    '../../../assets/images/styles/futuristic/ships/bosses/biohazard-titan/vfx/vfx_biohazard_{acid_puddle,summon_pod,toxic_cloud}.webp',
    '../../../assets/images/styles/futuristic/ships/bosses/cosmic-horror/vfx/vfx_cosmic_{black_hole,eye,ray,reality_warp,void_blast}.webp',
    '../../../assets/images/styles/futuristic/ships/bosses/meteor-commander/vfx/vfx_orbital_strike.webp',
    '../../../assets/images/styles/futuristic/ships/bosses/skull-reaper/vfx/vfx_{death_spiral,reaper_sweep_beam}.webp',
    '../../../assets/images/styles/futuristic/ships/bosses/the-machine/vfx/vfx_machine_{laser_grid,rotating_lasers}.webp',
  ],
  { query: '?url', import: 'default', eager: true },
);

/** `vfx_cosmic_void_blast.webp` is `boss-fx-cosmic-void-blast`. */
const effectId = (path: string): string => assetId(path).replace('vfx_', 'boss-fx-').replaceAll('_', '-');

/** Logical id to file URL. */
export const BOSS_ATTACK_SPRITES: ReadonlyMap<string, string> = new Map(
  Object.entries(FILES).map(([path, url]) => [effectId(path), url]),
);
