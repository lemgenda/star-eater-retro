/**
 * Local storage keys and envelope version: the one list of what the game
 * keeps on this device. Free of schema code, so the boot script can use it.
 */
export const STORAGE_KEYS = {
  highScores: 'star-eater:v1:high-scores',
  settings: 'star-eater:v1:settings',
  meta: 'star-eater:v1:meta',
  pendingRuns: 'star-eater:v1:pending-runs',
  hangar: 'star-eater:v1:hangar',
  /** Per account on this device: sync progress with the cloud, or keep it local. */
  cloudSync: 'star-eater:v1:cloud-sync',
  /** The account whose progress this device holds, and what other accounts left here (accounts/progress-owner.ts). */
  progressOwner: 'star-eater:v1:progress-owner',
  /** The signed-in account's ship colours, cached so the ship is drawn without a request. */
  shipLook: 'star-eater:v1:ship-look',
  /** The language of the account last signed in here (accounts/account-locale.ts). */
  accountLocale: 'star-eater:v1:account-locale',
  /** The player's one Endless run: the snapshot of its latest level start (spec 20.2). */
  endlessRun: 'star-eater:v1:endless-run',
  /** The ship setup admins saved for every player, as last seen (shared/game-setup.ts). */
  gameSetup: 'star-eater:v1:game-setup',
  /** The difficulty of Survival admins published for every player, as last seen (shared/difficulty-settings.ts). */
  difficulty: 'star-eater:v1:difficulty',
  /** An admin's difficulty settings under test, from the panel in the sandbox. */
  difficultyTest: 'star-eater:v1:difficulty-test',
  /** The player goes on although the game was not tested on this device (ui/device-notice.ts). */
  untestedDevice: 'star-eater:v1:untested-device',
  /** When the player last said "Not now" to installing the game (ui/install-offer.ts). */
  installDeclined: 'star-eater:v1:install-declined',
} as const;

/** Kept only until the game is closed (`sessionStorage`). */
export const OPENING_SEEN_KEY = 'star-eater:v1:opening-seen';

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

/** Every stored value is wrapped as `{ v: STORAGE_VERSION, data }`. */
export const STORAGE_VERSION = 1;
