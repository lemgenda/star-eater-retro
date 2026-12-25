/**
 * What the explosions, sprays and shock rings of Modern look like at a moment
 * of their life, as solid shapes for `modern-effect-boxes.ts`. The same events
 * are particles or prepared images in the other styles.
 */
import type { Blast, Effects, ShockRing, Spray } from './effects.ts';
import type { EffectView } from './modern-effect-boxes.ts';

/** Outer, middle and inner colour of a fireball. */
const FIREBALL = {
  fire: ['#d6332a', '#ff8a1f', '#ffd23f', '#fff6c8'],
  plasma: ['#5a189a', '#9d4edd', '#c77dff', '#f3e0ff'],
} as const;

/** From this many particles on, a spray has many splinters. */
const MANY = 12;

const easeOut = (t: number): number => 1 - (1 - t) ** 3;
const clamp = (t: number): number => Math.min(1, Math.max(0, t));
/** How much of its life an effect has behind it, 0 to 1. */
const spent = (effect: { readonly life: number; readonly max: number }): number => clamp(1 - effect.life / effect.max);

/** Stars inside each other that burst open. The inner ones go out first, and the outer ones are hollow, so it opens from the middle. */
function fireball(blast: Blast, reducedMotion: boolean): EffectView[] {
  // A projectile's hit has art in Futuristic only.
  if (typeof blast.kind !== 'string') return [];
  const t = spent(blast);
  // Neighbours are turned apart; the place decides, so the turn stays the same.
  const turn = (blast.x * 0.7 + blast.y * 0.3) % (Math.PI * 2);
  return FIREBALL[blast.kind].flatMap((color, i): EffectView[] => {
    const end = 1 - i * 0.2;
    if (t >= end) return [];
    const own = t / end;
    return [{
      shape: i < 2 ? 'shell' : 'star',
      color,
      at: blast,
      width: blast.size * (0.9 - i * 0.2),
      angle: turn + i * 0.5,
      scale: reducedMotion ? 0.8 : 0.25 + 0.75 * easeOut(own),
      // The hot middle stays bright and goes out at once; a slow fade looks muddy.
      opacity: (reducedMotion ? 0.6 : 0.95) * (1 - own ** (i < 2 ? 2 : 12)),
    }];
  });
}

function spray(s: Spray, reducedMotion: boolean): EffectView {
  const t = spent(s);
  return {
    shape: s.count < MANY ? 'splintersFew' : 'splintersMany',
    color: s.color,
    at: s,
    width: s.reach * 2,
    angle: s.angle,
    scale: reducedMotion ? 0.7 : 0.2 + 0.8 * easeOut(t),
    opacity: 1 - t ** 2,
  };
}

function shockRing(ring: ShockRing): EffectView {
  const t = spent(ring);
  const eased = 1 - (1 - t) ** 2;
  return {
    shape: 'ring',
    color: ring.color,
    at: ring,
    width: 2 * (ring.from + (ring.to - ring.from) * eased),
    line: ring.width * (1 - t * 0.6),
    opacity: 1 - t,
  };
}

/** Fireballs lie under everything that can hurt the player, so they never hide it. */
export const effectsUnder = (fx: Effects, reducedMotion: boolean): EffectView[] =>
  fx.blasts.flatMap((blast) => fireball(blast, reducedMotion));

export const effectsOver = (fx: Effects, reducedMotion: boolean): EffectView[] =>
  [...fx.rings.map(shockRing), ...fx.sprays.map((s) => spray(s, reducedMotion))];
