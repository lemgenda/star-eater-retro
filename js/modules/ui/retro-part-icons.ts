/** The pixel pictures on the part buttons of the Retro hangar, the same as on the HUD and the collectables. */
import { RETRO_COLLECTABLES } from '../render/retro-collectables.ts';
import { RETRO_HUD_ICONS } from '../render/retro-hud-icons.ts';
import { byId } from './dom.ts';
import { HANGAR_PARTS, type HangarPart } from './hangar-cards.ts';

const ICONS: Readonly<Record<HangarPart, readonly string[]>> = {
  hull: RETRO_HUD_ICONS.hull,
  shield: RETRO_HUD_ICONS.shield,
  engines: RETRO_COLLECTABLES['collectable-engine-parts'],
  blasters: RETRO_COLLECTABLES['collectable-star-blaster'],
  lasers: RETRO_HUD_ICONS.beam,
  ion: RETRO_HUD_ICONS.ion,
};
const COLOURS: Readonly<Record<string, string>> = { '#': '#7fffd4', '+': '#ffffff', o: '#3a4070' };

/** Paints each button once; CSS shows the canvas in Retro only. */
export function paintPartIcons(): void {
  for (const part of HANGAR_PARTS) {
    const host = byId(`bay-part-${part}`, HTMLButtonElement).querySelector('.bay-part-picture');
    if (host?.querySelector('canvas') !== null) continue;
    const rows = ICONS[part];
    const canvas = document.createElement('canvas');
    canvas.width = rows.length;
    canvas.height = rows.length;
    const ctx = canvas.getContext('2d');
    for (const [y, row] of rows.entries()) {
      for (let x = 0; x < row.length; x++) {
        const colour = COLOURS[row.charAt(x)];
        if (ctx === null || colour === undefined) continue;
        ctx.fillStyle = colour;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    host.append(canvas);
  }
}
