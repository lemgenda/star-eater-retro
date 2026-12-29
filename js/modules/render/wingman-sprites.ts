/** The prepared pictures of the Futuristic wingmen, by logical id. Each is fetched when it is first asked for. */
import { assetId } from './asset-id.ts';

const FILES = import.meta.glob<string>('../../../assets/images/styles/futuristic/ships/wingmen/*.webp', { query: '?url', import: 'default', eager: true });

/** `berserker.webp` is `wingman-berserker`. */
export const WINGMAN_SPRITES: ReadonlyMap<string, string> = new Map(Object.entries(FILES).map(([path, url]) => [`wingman-${assetId(path)}`, url]));
