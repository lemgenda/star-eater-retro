/** Draws a generated avatar as a crisp SVG; decorative next to the nickname. */
import { AVATAR_SIZE, avatarOf } from '../accounts/avatar.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function renderAvatar(host: HTMLElement, seed: number): void {
  const { cells, ink, back } = avatarOf(seed);
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${String(AVATAR_SIZE)} ${String(AVATAR_SIZE)}`);
  svg.setAttribute('class', 'avatar');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('shape-rendering', 'crispEdges');
  const bg = document.createElementNS(SVG_NS, 'rect');
  bg.setAttribute('width', String(AVATAR_SIZE));
  bg.setAttribute('height', String(AVATAR_SIZE));
  bg.setAttribute('fill', back);
  svg.append(bg);
  cells.forEach((row, y) => {
    row.forEach((lit, x) => {
      if (!lit) return;
      const px = document.createElementNS(SVG_NS, 'rect');
      px.setAttribute('x', String(x));
      px.setAttribute('y', String(y));
      px.setAttribute('width', '1');
      px.setAttribute('height', '1');
      px.setAttribute('fill', ink);
      svg.append(px);
    });
  });
  host.replaceChildren(svg);
}
