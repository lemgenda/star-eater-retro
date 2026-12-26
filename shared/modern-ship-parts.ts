/**
 * The whole Modern ship as one SVG picture: a hull of separate panels
 * (`modern-ship-panels.ts`) with engine, weapons and ion core on it, each in
 * ten steps. The game and the sandbox show this same picture. The nose points
 * up, and the picture is `MODERN_SHIP_SPAN` ship sizes wide, so that the
 * flames fit. Solid colours only; light from port gives the shapes depth.
 */
import { SHIP_BODIES, type Jets, type PanelPaint, type ShipBody, type ShipPanel } from './modern-ship-panels.ts';
import { MODERN_SHIP_SPAN } from './modern-ship-span.ts';
import type { ModernShipDesign } from './ship-designs.ts';
import { needsOutline } from './ship-colours.ts';
import { positionedShipModules, type ShipMountTable } from './ship-mount-geometry.ts';
import { arrangedLayers, DEFAULT_PART_LAYOUT, partOffset, type PartLayout } from './ship-part-layout.ts';
import type { ShipLayer, ShipLayerId } from './ship-presentation.ts';

/** Panel units in one ship size, and the middle of the ship in panel units. */
const UNIT = 427;
const MID = 256;
const DARK = '#111a30';
const OUTLINE = '#eaf8f8';
const STEEL = '#64748b';
const STEEL_LIT = '#cbd5e1';
const HOT = '#fff1b8';
const FLAME = '#ff7a1a';

export interface ModernShipParts {
  readonly layers: readonly ShipLayer[];
  readonly mounts: ShipMountTable;
  readonly design: ModernShipDesign;
  readonly hull: string;
  readonly decal: string | null;
  readonly blaster: string;
  /** Port and starboard beam; the nose emitter takes the first. */
  readonly beams: readonly [string, string];
  readonly ion: string;
  readonly beamCore: string;
  /** Short flames, for every other frame of the flicker. */
  readonly shortFlame?: boolean;
  /** Parts that are moved or in another order. */
  readonly layout?: PartLayout;
  /** A hull with its own art, drawn in place of the panels. */
  readonly ownHull?: { readonly id: string; readonly svg: string };
}

interface Spot {
  readonly x: number;
  readonly y: number;
}

const safe = (colour: string): string => (/^#[0-9a-f]{6}$/iu.test(colour) ? colour : '#cbd5e1');
const n = (value: number): string => String(Math.round(value * 10) / 10);
/** Grows from the look at step 1 to the best at step 10. */
const grow = (step: number, base: number, best: number): number => base + ((best - base) * (step - 1)) / 9;
/** Ship space (nose on +x) in panel units, where the nose points up. */
const spot = (point: Spot): Spot => ({ x: MID + point.y * UNIT, y: MID - point.x * UNIT });
const shape = (d: string, fill: string, more = ''): string => `<path d="${d}" fill="${fill}"${more}/>`;
const rect = (x: number, y: number, w: number, h: number, fill: string, more = ''): string =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${more}/>`;
const disc = (x: number, y: number, r: number, fill: string): string => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"/>`;
const rim = (width: number): string => ` stroke="${DARK}" stroke-width="${String(width)}"`;

/** `colour` moved towards white (above 0) or black (below 0). */
function shade(colour: string, by: number): string {
  const target = by > 0 ? 255 : 0;
  return `#${[1, 3, 5].map((i) => {
    const value = parseInt(colour.slice(i, i + 2), 16);
    return Math.round(value + (target - value) * Math.abs(by)).toString(16).padStart(2, '0');
  }).join('')}`;
}

type Tones = Readonly<Record<PanelPaint, { readonly lit: string; readonly base: string; readonly shadow: string }>>;

function tones(hull: string, decal: string | null): Tones {
  const of = (colour: string): Tones['hull'] => ({ lit: shade(colour, 0.3), base: colour, shadow: shade(colour, -0.28) });
  return {
    hull: of(hull),
    // Without a decal colour these panels are a darker hull.
    decal: of(decal === null ? shade(hull, -0.45) : safe(decal)),
    steel: { lit: STEEL_LIT, base: '#94a3b8', shadow: STEEL },
    glass: { lit: '#c9f5ff', base: '#7de3ff', shadow: '#7de3ff' },
  };
}

/** Panels on a dark chassis that fills their gaps; a hull too dark for the arena gets a light edge. */
function panelledHull(body: ShipBody, step: number, hull: string, decal: string | null): string {
  const paint = tones(hull, decal);
  const panels = body.panels.filter((panel) => step >= panel.from);
  const placed = (panel: ShipPanel, draw: (d: string, port: boolean) => string): string =>
    panel.shapes.map((d, i) => {
      if (panel.root === undefined) return draw(d, i === 0);
      const { y } = panel.root;
      const x = i === 0 ? panel.root.x : MID * 2 - panel.root.x;
      return `<g transform="translate(${n(x)} ${n(y)}) scale(${grow(step, body.start, 1).toFixed(3)}) translate(${n(-x)} ${n(-y)})">${draw(d, i === 0)}</g>`;
    }).join('');
  const chassis = (colour: string, width: number): string =>
    panels.map((panel) => placed(panel, (d) => shape(d, colour, ` stroke="${colour}" stroke-width="${String(width)}" stroke-linejoin="round"`))).join('');
  const plates = panels.map((panel) => {
    const { lit, base, shadow } = paint[panel.paint];
    if (panel.shapes.length > 1) return placed(panel, (d, port) => shape(d, port ? base : shadow));
    // The nested SVG cuts the shape at the axis: its starboard half lies in the shadow.
    return placed(panel, (d) => shape(d, lit) + `<svg x="256" y="0" width="256" height="512" viewBox="256 0 256 512">${shape(d, shadow)}</svg>`);
  }).join('');
  const art = (needsOutline(hull) ? chassis(OUTLINE, 44) : '') + chassis(DARK, 30) + plates;
  return `<g transform="translate(256 ${n(MID + body.shift)}) scale(${String(body.scale)}) translate(-256 -256)">${art}</g>`;
}

type Nozzle = Spot & { readonly scale: number };

/** The nozzles at the tail, and two smaller ones beside them from step 5. */
function nozzles(mount: Spot, step: number, body: ShipBody, own: boolean): Nozzle[] {
  const pair = ({ dx, dy, scale }: Jets): Nozzle[] => (dx === 0 ? [0] : [-dx, dx]).map((x) => ({ x: mount.x + x, y: mount.y + dy, scale }));
  // A hull with its own art is too narrow for the outer pair.
  return own ? pair(SHIP_BODIES.starfighter.jets) : [...(step >= 5 ? pair(body.outerJets) : []), ...pair(body.jets)];
}

function engine(jets: readonly Nozzle[], step: number, colour: string): string {
  return jets.map(({ x, y, scale }) => {
    const w = grow(step, 24, 38) * scale;
    const h = 22 * scale;
    return shape(`M${n(x - w * 0.36)} ${n(y - 6)}h${n(w * 0.72)}l${n(w * 0.2)} ${n(h + 6)}h${n(-w * 1.12)}z`, STEEL, rim(6))
      + rect(x - w * 0.42, y + h * 0.3, w * 0.84, grow(step, 5, 9), colour);
  }).join('');
}

function flames(jets: readonly Nozzle[], step: number, short: boolean): string {
  return jets.map(({ x, y, scale }) => {
    const w = grow(step, 24, 38) * scale;
    const top = y + 22 * scale;
    const length = grow(step, 66, 145) * scale * (short ? 0.8 : 1);
    const tongue = (half: number, long: number, colour: string): string =>
      shape(`M${n(x - half)} ${n(top)}Q${n(x - half * 1.24)} ${n(top + long * 0.45)} ${n(x)} ${n(top + long)}Q${n(x + half * 1.24)} ${n(top + long * 0.45)} ${n(x + half)} ${n(top)}z`, colour);
    return tongue(w * 0.5, length, FLAME) + tongue(w * 0.3, length * 0.62, HOT);
  }).join('');
}

/** A gun: longer and thicker with each step, one more ring every third, a muzzle from step 6. */
function blaster({ x, y }: Spot, step: number, colour: string): string {
  const length = grow(step, 66, 122);
  const w = grow(step, 20, 30);
  const rings = Array.from({ length: 1 + Math.floor(step / 3) }, (_, i) => rect(x - w * 0.75 + 3, y - length * 0.4 + i * 13, w * 1.5 - 6, 7, colour)).join('');
  const muzzle = step < 6 ? '' : rect(x - w * 0.55, y - length - 4, w * 1.1, 13, colour, rim(5));
  return rect(x - w * 0.3, y - length, w * 0.6, length, STEEL_LIT, rim(6)) + rect(x - w * 0.75, y - length * 0.48, w * 1.5, length * 0.62, STEEL, `${rim(6)} rx="5"`) + rings + muzzle;
}

/** A glowing lens between two claws, which reach further with each step. */
function emitter({ x, y }: Spot, step: number, colour: string, core: string): string {
  const r = grow(step, 12, 21);
  const reach = grow(step, 12, 34);
  const claws = `M${n(x - r * 1.5)} ${n(y + r)}L${n(x - r * 1.7)} ${n(y - reach)}L${n(x - r * 0.9)} ${n(y - r * 0.5)}L${n(x - r * 0.8)} ${n(y + r * 1.4)}h${n(r * 1.6)}L${n(x + r * 0.9)} ${n(y - r * 0.5)}L${n(x + r * 1.7)} ${n(y - reach)}L${n(x + r * 1.5)} ${n(y + r)}L${n(x)} ${n(y + r * 2.8)}z`;
  return shape(claws, STEEL, rim(6)) + disc(x, y, r, colour) + disc(x, y, r * 0.5, core);
}

/** The boom that carries the nose emitter in front of the hull. */
const boom = ({ x, y }: Spot): string => rect(x - 7, y + 10, 14, 110, STEEL, rim(6));

/** The reactor: one more lit segment with each step. */
function ionCore(y: number, step: number, colour: string): string {
  const x = MID;
  const at = (r: number, degrees: number): string => `${n(x + r * Math.sin((degrees * Math.PI) / 180))} ${n(y - r * Math.cos((degrees * Math.PI) / 180))}`;
  const segments = Array.from({ length: step }, (_, i) => `<path d="M${at(25, i * 36)}A25 25 0 0 1 ${at(25, i * 36 + 26)}" fill="none" stroke="${colour}" stroke-width="8"/>`).join('');
  return shape(`M${[0, 60, 120, 180, 240, 300].map((degrees) => at(36, degrees)).join('L')}z`, DARK) + segments + disc(x, y, grow(step, 8, 14), '#eafcff');
}

/** An SVG document placed on the ship's square, whatever size its file has. */
const nested = (svg: string): string =>
  svg.slice(svg.indexOf('<svg')).replace(/^<svg[^>]*>/u, (root) =>
    root.replace(/\s(?:x|y|width|height)="[^"]*"/gu, '').replace('<svg', `<svg width="${String(UNIT)}" height="${String(UNIT)}" x="${n(MID - UNIT / 2)}" y="${n(MID - UNIT / 2)}"`));

/** The struts that hold the wing weapons of a hull without wings. */
const struts = (points: readonly Spot[]): string => points.map(({ x, y }) => rect(Math.min(x, MID), y - 5, Math.abs(x - MID), 10, STEEL, rim(5))).join('');

/**
 * The ship with every visible part, back to front in the order of `layers`;
 * the shield is not part of it. The beam emitters sit on the hull, so only
 * their boom lies in the beam layer; the lenses are over everything.
 */
export function buildModernShipPicture(ship: ModernShipParts): string {
  const hull = safe(ship.hull);
  const own = ship.ownHull;
  const body = SHIP_BODIES[ship.design];
  const layout = ship.layout ?? DEFAULT_PART_LAYOUT;
  const moved = (id: ShipLayerId): string => {
    const { x, y } = partOffset(layout, id);
    return x === 0 && y === 0 ? '' : ` transform="translate(${n(y * UNIT)} ${n(-x * UNIT)})"`;
  };
  /** The wing weapons where they are drawn, for the struts that hold them. */
  const held = (id: 'projectileWeapon' | 'beamWeapon', points: readonly Spot[]): Spot[] =>
    points.filter(({ x }) => x !== MID).map(({ x, y }) => ({ x: x + partOffset(layout, id).y * UNIT, y: y - partOffset(layout, id).x * UNIT }));
  const jets = (step: number): Nozzle[] => nozzles(spot(ship.mounts.engine), step, body, own !== undefined);
  const beamLayer = ship.layers.find((layer) => layer.id === 'beamWeapon' && layer.visible);
  const placed = (layer: ShipLayer | undefined) => (layer === undefined ? [] : positionedShipModules(layer, ship.mounts, 1).map((module) => ({ ...module, ...spot(module) })));
  const lasers = placed(beamLayer);
  const guns = placed(ship.layers.find((layer) => layer.id === 'projectileWeapon' && layer.visible));
  const lens = (module: (typeof lasers)[number]): string => emitter(module, module.variation, safe(ship.beams[module.x > MID ? 1 : 0]), ship.beamCore);
  const draw: Partial<Record<ShipLayerId, (layer: ShipLayer) => string>> = {
    engineGlow: (layer) => flames(jets(layer.variation), layer.variation, ship.shortFlame === true),
    engine: (layer) => engine(jets(layer.variation), layer.variation, shade(hull, 0.3)),
    beamWeapon: () => lasers.filter((module) => module.id === 'noseEmitter').map(boom).join(''),
    hull: (layer) => (own === undefined && !body.struts ? '' : struts([...held('projectileWeapon', guns), ...held('beamWeapon', lasers)]))
      + (own === undefined ? panelledHull(body, layer.variation, hull, ship.decal) : nested(own.svg)),
    projectileWeapon: () => guns.map((module) => blaster(module, module.variation, safe(ship.blaster))).join(''),
    ionCore: (layer) => ionCore(own === undefined ? body.core : SHIP_BODIES.starfighter.core, layer.variation, safe(ship.ion)),
  };
  const half = (UNIT * MODERN_SHIP_SPAN) / 2;
  const parts = arrangedLayers(ship.layers, layout).filter((layer) => layer.visible).flatMap((layer) => {
    const art = draw[layer.id]?.(layer);
    if (art === undefined || art === '') return [];
    return `<g data-part="${layer.id}"${moved(layer.id)}${layer.id === 'hull' ? ` data-ship-art="${own?.id ?? ship.design}"` : ''}>${art}</g>`;
  });
  const lenses = lasers.length === 0 ? '' : `<g data-part="beamLenses"${moved('beamWeapon')}>${lasers.map(lens).join('')}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(MID - half)} ${n(MID - half)} ${n(half * 2)} ${n(half * 2)}">${parts.join('')}${lenses}</svg>`;
}
