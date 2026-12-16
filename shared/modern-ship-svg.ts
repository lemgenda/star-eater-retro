/**
 * Shared Modern ship hull artwork.
 *
 * The sandbox preview and production canvas renderer use this same
 * recolourable SVG geometry. Colours are restricted to six-digit hex
 * values because they originate in the saved ship appearance settings.
 */
const safeColour = (value: string, fallback: string): string =>
  /^#[0-9a-f]{6}$/iu.test(value) ? value : fallback;

/** Build the vector hull used by both the workbench and the live game. */
export function buildModernShipSvg(hullColour: string, decalColour: string | null, variation: number): string {
  const hull = safeColour(hullColour, '#cbd5e1');
  const decal = decalColour === null ? hull : safeColour(decalColour, '#38bdf8');
  const rank = Math.min(10, Math.max(1, Math.floor(variation)));
  const span = 34 + rank * 1.4;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -60 120 120">
    <g fill="${hull}" stroke="#0f172a" stroke-width="2">
      <path d="M 0,-46 L 14,-22 L ${span},-34 L ${span},14 L 18,34 L -18,34 L -${span},14 L -${span},-34 L -14,-22 Z"/>
    </g>
    <g fill="${decal}">
      <polygon points="0,-38 8,-16 -8,-16"/>
      <rect x="-${span - 3}" y="-26" width="5" height="32" rx="2"/>
      <rect x="${span - 8}" y="-26" width="5" height="32" rx="2"/>
      <circle cx="-13" cy="22" r="7" fill="#0f172a" stroke="${decal}" stroke-width="2"/>
      <circle cx="13" cy="22" r="7" fill="#0f172a" stroke="${decal}" stroke-width="2"/>
    </g>
    <ellipse cx="0" cy="-6" rx="5" ry="11" fill="#0f172a" stroke="${decal}" stroke-width="1.5"/>
  </svg>`;
}
