/** The icons of the round menu: the solid icons of Modern, coloured by each look. */
const MODERN = {
  flask: new URL('../../assets/images/styles/modern/hud/role-icons/tester.svg', import.meta.url).href,
  ship: new URL('../../assets/images/styles/modern/hud/icon-buttons/hangar.svg', import.meta.url).href,
  bosses: new URL('../../assets/images/styles/modern/hud/hud-icons/mission-bosses.svg', import.meta.url).href,
  survival: new URL('../../assets/images/styles/modern/hud/icon-buttons/survival.svg', import.meta.url).href,
  sound: new URL('../../assets/images/styles/modern/hud/hud-controls-sound-on.svg', import.meta.url).href,
  player: new URL('../../assets/images/styles/modern/hud/role-icons/player.svg', import.meta.url).href,
  power: new URL('../../assets/images/styles/modern/hud/hud-player-star-power.svg', import.meta.url).href,
  rocket: new URL('../../assets/images/styles/modern/hud/hud-player-life.svg', import.meta.url).href,
  gear: new URL('../../assets/images/styles/modern/collectables/engine_parts.svg', import.meta.url).href,
  aim: new URL('../../assets/images/styles/modern/hud/hud-icons/mission-hunt.svg', import.meta.url).href,
  skull: new URL('../../assets/images/styles/modern/projectiles/shot-skull.svg', import.meta.url).href,
  star: new URL('../../assets/images/styles/modern/hud/hud-player-score.svg', import.meta.url).href,
  team: new URL('../../assets/images/styles/modern/hud/icon-buttons/network-coop.svg', import.meta.url).href,
  swords: new URL('../../assets/images/styles/modern/hud/hud-icons/mission-kill-all.svg', import.meta.url).href,
  loop: new URL('../../assets/images/styles/modern/hud/hud-player-endless-mode.svg', import.meta.url).href,
  mech: new URL('../../assets/images/styles/modern/hud/icon-buttons/lemnet.svg', import.meta.url).href,
  layers: new URL('../../assets/images/styles/modern/collectables/hull_plate.svg', import.meta.url).href,
  gun: new URL('../../assets/images/styles/modern/hud/hud-player-star-blaster.svg', import.meta.url).href,
  gift: new URL('../../assets/images/styles/modern/collectables/present.svg', import.meta.url).href,
  waves: new URL('../../assets/images/styles/modern/hud/hud-icons/mission-waves.svg', import.meta.url).href,
  flag: new URL('../../assets/images/styles/modern/hud/icon-buttons/campaign.svg', import.meta.url).href,
  cog: new URL('../../assets/images/styles/modern/hud/icon-buttons/game-settings.svg', import.meta.url).href,
  bolt: new URL('../../assets/images/styles/modern/projectiles/shot-blue.svg', import.meta.url).href,
  meteor: new URL('../../assets/images/styles/modern/projectiles/shot-meteor.svg', import.meta.url).href,
  edit: new URL('../../assets/images/styles/modern/collectables/nick_changer_token.svg', import.meta.url).href,
  save: new URL('../../assets/images/styles/modern/sandbox/save.svg', import.meta.url).href,
  list: new URL('../../assets/images/styles/modern/sandbox/list.svg', import.meta.url).href,
  bars: new URL('../../assets/images/styles/modern/sandbox/bars.svg', import.meta.url).href,
  chart: new URL('../../assets/images/styles/modern/sandbox/chart.svg', import.meta.url).href,
  copy: new URL('../../assets/images/styles/modern/sandbox/copy.svg', import.meta.url).href,
} as const;

export type MenuIcon = keyof typeof MODERN;

export const iconUrl = (icon: MenuIcon): string => MODERN[icon];
