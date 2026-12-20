/** Style-aware HUD icon URLs. Modern owns its complete icon set under assets/images/styles/modern/hud. */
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

function findIcon(files: Record<string, string>, name: string): string | undefined {
  return Object.entries(files).find(([path]) => path.endsWith(`/${name}`))?.[1];
}

export function setHudIcon(image: HTMLImageElement, name: string, style: VisualStyleId): void {
  image.dataset['hudIcon'] = name;
  const url = findIcon(style === 'modern' ? MODERN : BRANDING, name);
  if (url !== undefined) image.src = url;
}

/** Reapply the active style's icon URLs after a style change. */
export function syncHudIcons(root: HTMLElement, style: VisualStyleId): void {
  for (const image of root.querySelectorAll<HTMLImageElement>('img[data-hud-icon]')) {
    const name = image.dataset['hudIcon'];
    if (name !== undefined) setHudIcon(image, name, style);
  }
}
