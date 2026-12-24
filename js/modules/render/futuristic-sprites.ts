/**
 * The prepared WebP sprites of the Futuristic style, by logical id. The asset
 * registry imports this module when the style is loaded, so the other styles
 * never fetch it.
 */
import { assetId } from './asset-id.ts';

/** The nested ship files are mapped onto the logical IDs in data/*.json. */
const futuristicShipFiles = import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/ships/{bosses,enemies}/*/*.webp',
  { query: '?url', import: 'default', eager: true },
);

function shipId(path: string): string {
  const boss = /\/ships\/bosses\/([^/]+)\/([^/]+)\.webp$/u.exec(path);
  if (boss?.[1] !== undefined && boss[1] === boss[2]) return `boss-${boss[1]}`;
  const enemy = /\/ships\/enemies\/([^/]+)\/(blue|pink|silver|teal)-(.+)\.webp$/u.exec(path);
  if (enemy?.[1] !== undefined && enemy[2] !== undefined && enemy[1] === enemy[3]) return `enemy-${enemy[1]}-${enemy[2]}`;
  throw new Error(`Unmapped Futuristic gameplay sprite path: ${path}`);
}

/** One file per collectable kind. Two files have no kind in `data/game.json` and stay out of the bundle. */
const futuristicCollectableFiles = import.meta.glob<string>(
  [
    '../../../assets/images/styles/futuristic/collectables/*.webp',
    '!../../../assets/images/styles/futuristic/collectables/{nick_changer_token,present}.webp',
  ],
  { query: '?url', import: 'default', eager: true },
);

/** `gold_star.webp` draws `collectable-gold-star`. */
const collectableId = (path: string): string => `collectable-${assetId(path).replaceAll('_', '-')}`;

const futuristicProjectileFiles = import.meta.glob<string>(
  [
    '../../../assets/images/styles/futuristic/ships/bosses/meteor-commander/vfx/vfx_{meteor_spread,big_meteor_split}.webp',
    '../../../assets/images/styles/futuristic/ships/bosses/skull-reaper/vfx/vfx_skull_barrage.webp',
    '../../../assets/images/styles/futuristic/ships/bosses/the-machine/vfx/vfx_machine_missile_barrage.webp',
  ],
  { query: '?url', import: 'default', eager: true },
);

/** Boss projectile art by file; `futuristic-projectile-art.ts` places each one on its hit circle. */
const PROJECTILE_IDS: Readonly<Record<string, string>> = {
  vfx_meteor_spread: 'projectile-meteor',
  vfx_big_meteor_split: 'projectile-big-meteor',
  vfx_skull_barrage: 'projectile-skull',
  vfx_machine_missile_barrage: 'projectile-missile',
};

function projectileId(path: string): string {
  const id = PROJECTILE_IDS[assetId(path)];
  if (id === undefined) throw new Error(`Unmapped Futuristic projectile path: ${path}`);
  return id;
}

/** Explosion strips of square frames; `blast-presenter.ts` plays them. */
const futuristicBlastFiles = import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/ships/vfx/explosions/vfx_explosion_{fire,plasma}.webp',
  { query: '?url', import: 'default', eager: true },
);

/** `vfx_explosion_fire.webp` is `blast-fire`. */
const blastId = (path: string): string => assetId(path).replace('vfx_explosion_', 'blast-');

const named = (files: Record<string, string>, idOf: (path: string) => string): [string, string][] =>
  Object.entries(files).map(([path, url]) => [idOf(path), url]);

/** Logical id to file URL. */
export const FUTURISTIC_SPRITES: ReadonlyMap<string, string> = new Map([
  ...named(futuristicShipFiles, shipId),
  ...named(futuristicCollectableFiles, collectableId),
  ...named(futuristicProjectileFiles, projectileId),
  ...named(futuristicBlastFiles, blastId),
]);
