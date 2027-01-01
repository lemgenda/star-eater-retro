/**
 * Style-aware HUD icon URLs. Modern has its own icons under
 * assets/images/styles/modern/hud and the shared icon where it has none.
 * Futuristic uses its prepared images where one has the icon's meaning; the player score has none and keeps the shared icon.
 */
import type { VisualStyleId } from '../../../shared/visual-styles.ts';

const BRANDING = import.meta.glob<string>('../../../assets/images/branding/hud-*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
});
const MODERN = import.meta.glob<string>('../../../assets/images/styles/modern/hud/*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
});

const FUTURISTIC = import.meta.glob<string>(
  [
    '../../../assets/images/styles/futuristic/hud/hud-elements/{pause,sound-on,sound-off,shield-cooldown,ion-pulse-cooldown,laser-cooldown}.webp',
    '../../../assets/images/styles/futuristic/hud/hud-icons/survival-hud.webp',
    '../../../assets/images/styles/futuristic/collectables/{blue_star,gold_star,green_star,star_blaster}.webp',
  ],
  { query: '?url', import: 'default', eager: true },
);
/** Shared icon name to the prepared Futuristic file with the same meaning. */
const FUTURISTIC_NAMES: Readonly<Record<string, string>> = {
  'hud-controls-pause.svg': 'pause.webp',
  'hud-controls-sound-on.svg': 'sound-on.webp',
  'hud-controls-sound-off.svg': 'sound-off.webp',
  'hud-top-highscore.svg': 'gold_star.webp',
  'hud-player-shield.svg': 'shield-cooldown.webp',
  'hud-player-ion-pulse.svg': 'ion-pulse-cooldown.webp',
  'hud-player-nose-beam.svg': 'laser-cooldown.webp',
  'hud-player-star-power.svg': 'blue_star.webp',
  'hud-player-freeze.svg': 'green_star.webp',
  'hud-player-star-blaster.svg': 'star_blaster.webp',
  'hud-player-endless-mode.svg': 'survival-hud.webp',
};

function findIcon(files: Record<string, string>, name: string): string | undefined {
  return Object.entries(files).find(([path]) => path.endsWith(`/${name}`))?.[1];
}

export function setHudIcon(image: HTMLImageElement, name: string, style: VisualStyleId): void {
  image.dataset['hudIcon'] = name;
  const prepared = style === 'futuristic' ? FUTURISTIC_NAMES[name] : undefined;
  const own = style === 'modern' ? findIcon(MODERN, name) : undefined;
  const url = prepared === undefined ? own ?? findIcon(BRANDING, name) : findIcon(FUTURISTIC, prepared);
  if (url !== undefined) image.src = url;
}

/** Reapply the active style's icon URLs after a style change. */
export function syncHudIcons(root: HTMLElement, style: VisualStyleId): void {
  for (const image of root.querySelectorAll<HTMLImageElement>('img[data-hud-icon]')) {
    const name = image.dataset['hudIcon'];
    if (name !== undefined) setHudIcon(image, name, style);
  }
}
