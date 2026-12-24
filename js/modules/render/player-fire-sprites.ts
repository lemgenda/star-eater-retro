/**
 * The prepared weapon effects of the Futuristic player ship, by logical id.
 * Each one is fetched when it is first drawn, so a player loads only the
 * effects of their own ship.
 */
import { assetId } from './asset-id.ts';

const FILES = import.meta.glob<string>(
  [
    '../../../assets/images/styles/futuristic/ships/vfx/projectiles/vfx_{proj_bullet,proj_flaming,proj_alien,xmas_present_projectile}.webp',
    '../../../assets/images/styles/futuristic/ships/vfx/beams/vfx_beam_{plasma,alien}.webp',
    '../../../assets/images/styles/futuristic/ships/vfx/ion-burst/vfx_burst_{void,ion,electric,fire,ice}.webp',
    '../../../assets/images/styles/futuristic/ships/xmas/vfx/vfx_xmas_{beam_green,beam_red,wreath_burst}.webp',
  ],
  { query: '?url', import: 'default', eager: true },
);

const SANTA_IDS: Readonly<Record<string, string>> = {
  vfx_xmas_present_projectile: 'player-shot-present',
  vfx_xmas_beam_green: 'player-beam-xmas-green',
  vfx_xmas_beam_red: 'player-beam-xmas-red',
  vfx_xmas_wreath_burst: 'player-burst-wreath',
};

/** `vfx_proj_alien.webp` is `player-shot-alien`; beams and bursts keep their folder's word. */
const fireId = (path: string): string =>
  SANTA_IDS[assetId(path)] ?? assetId(path).replace('vfx_proj_', 'player-shot-').replace('vfx_beam_', 'player-beam-').replace('vfx_burst_', 'player-burst-');

/** Logical id to file URL. */
export const PLAYER_FIRE_SPRITES: ReadonlyMap<string, string> = new Map(
  Object.entries(FILES).map(([path, url]) => [fireId(path), url]),
);
