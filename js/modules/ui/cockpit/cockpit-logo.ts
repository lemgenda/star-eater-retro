/**
 * The logo of the game on the start screen, in the look of the style: the wide
 * one on the name plate, the square one in the front window. The green windows
 * stand there too; while one is open, no logo shows (cockpit.css).
 */
import type { VisualStyleId } from '../../../../shared/visual-styles.ts';
import { retroLogo, type LogoShape } from '../../render/retro-logo.ts';

const FILES: Readonly<Record<Exclude<VisualStyleId, 'retro'>, Readonly<Record<LogoShape, string>>>> = {
  modern: {
    square: new URL('../../../../assets/images/styles/modern/logo/logo-square.svg', import.meta.url).href,
    plate: new URL('../../../../assets/images/styles/modern/logo/logo-plate.svg', import.meta.url).href,
  },
  futuristic: {
    square: new URL('../../../../assets/images/styles/futuristic/logo/logo-square.webp', import.meta.url).href,
    plate: new URL('../../../../assets/images/styles/futuristic/logo/logo-plate.webp', import.meta.url).href,
  },
};

function drawn(shape: LogoShape): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const { width, height, data } = retroLogo(shape);
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')?.putImageData(new ImageData(data, width, height), 0, 0);
  return canvas;
}

function picture(url: string): HTMLImageElement {
  const image = document.createElement('img');
  image.alt = '';
  image.decoding = 'async';
  image.src = url;
  return image;
}

/** Puts the logo of `style` into `holder`, once for each style. */
export function showLogo(holder: HTMLElement, shape: LogoShape, style: VisualStyleId): void {
  if (holder.dataset['logo'] === style) return;
  holder.dataset['logo'] = style;
  holder.replaceChildren(style === 'retro' ? drawn(shape) : picture(FILES[style][shape]));
}
