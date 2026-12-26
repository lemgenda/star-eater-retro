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

/** One file per collectable kind. The items of Santa Adventure have no kind in `data/game.json` yet and stay out of the bundle. */
const futuristicCollectableFiles = import.meta.glob<string>(
  [
    '../../../assets/images/styles/futuristic/collectables/*.webp',
    '!../../../assets/images/styles/futuristic/collectables/{nick_changer_token,present}.webp',
  ],
  { query: '?url', import: 'default', eager: true },
);

/** `gold_star.webp` draws `collectable-gold-star`. */
const collectableId = (path: string): string => `collectable-${assetId(path).replaceAll('_', '-')}`;

/** Projectile sheets: two flight frames and four hit frames each (`futuristic-projectile-art.ts`). */
const futuristicProjectileFiles = import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/ships/vfx/projectiles/vfx_{meteor_spread,big_meteor_split,skull_barrage,machine_missile_barrage,proj_blue,proj_pink,proj_silver,proj_teal}.webp',
  { query: '?url', import: 'default', eager: true },
);

/** Boss projectile sheets by file; the sheets of the enemy shots are named after their colour. */
const PROJECTILE_IDS: Readonly<Record<string, string>> = {
  vfx_meteor_spread: 'projectile-meteor',
  vfx_big_meteor_split: 'projectile-big-meteor',
  vfx_skull_barrage: 'projectile-skull',
  vfx_machine_missile_barrage: 'projectile-missile',
};

/** `vfx_proj_blue.webp` is `shot-blue`. */
const projectileId = (path: string): string => PROJECTILE_IDS[assetId(path)] ?? assetId(path).replace('vfx_proj_', 'shot-');

/** Beams in the colour of the ship that fires them. */
const futuristicEnemyBeamFiles = import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/ships/enemies/{beam-shooter,destroyer}/vfx/vfx_beam_{blue,pink,silver,teal}.webp',
  { query: '?url', import: 'default', eager: true },
);

/** `destroyer/vfx/vfx_beam_blue.webp` is `beam-enemy-destroyer-blue`: the ship's sprite id after its prefix. */
function enemyBeamId(path: string): string {
  const [, ship, colour] = /\/enemies\/([^/]+)\/vfx\/vfx_beam_([a-z]+)\.webp$/u.exec(path) ?? [];
  if (ship === undefined || colour === undefined) throw new Error(`Unmapped Futuristic enemy beam path: ${path}`);
  return `beam-enemy-${ship}-${colour}`;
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
  ...named(futuristicEnemyBeamFiles, enemyBeamId),
  ...named(futuristicBlastFiles, blastId),
]);
