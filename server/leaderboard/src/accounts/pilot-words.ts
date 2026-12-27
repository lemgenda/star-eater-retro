/**
 * Draws a pilot by lot from the lists in `data/pilot-traits.json` and words
 * the request for the picture. Every list is drawn from on every seed; what
 * cannot be seen or makes no sense beside the rest is left out.
 */
import * as z from 'zod';
import traitsJson from '../../../../data/pilot-traits.json' with { type: 'json' };
import { Rng } from '../../../../js/modules/core/rng.ts';
import type { VisualStyleId } from '../../../../shared/visual-styles.ts';

const words = z.array(z.string().min(1)).min(1);
const flagged = <T extends z.ZodRawShape>(flag: T) => z.array(z.strictObject({ words: z.string().min(1), ...flag })).min(1);

export const pilotTraitsSchema = z.strictObject({
  /** How often a human face carries something special. */
  specialShare: z.number().min(0).max(1),
  race: z.array(z.enum(['human', 'alien', 'cyborg', 'robot'])).min(1),
  sex: words,
  age: words,
  build: words,
  mood: words,
  hairCut: flagged({ coloured: z.boolean() }),
  hairColour: words,
  beard: words,
  faceSpecial: words,
  alienSpecial: words,
  cyborgSpecial: words,
  alienKind: flagged({ hair: z.boolean() }),
  robotKind: words,
  humanSkin: words,
  alienSkin: words,
  headgear: flagged({ closed: z.boolean() }),
  suit: words,
  suitColour: words,
  detail: words,
  place: words,
  light: words,
});

const TRAITS = pilotTraitsSchema.parse(traitsJson);

const LOOK: Readonly<Record<VisualStyleId, string>> = {
  retro: '8-bit pixel art, large square pixels, 16 colours, simple dark background',
  modern: 'flat vector illustration, solid colours, no gradients, clean thick shapes',
  futuristic: 'highly detailed 3D render, cinematic rim light',
};

/** The same seed draws the same pilot, as long as the lists stay as they are. */
export function drawPilot(seed: number): string {
  const rng = new Rng(seed);
  const pick = <T>(list: readonly T[]): T => rng.pick(list);
  const d = {
    race: pick(TRAITS.race),
    sex: pick(TRAITS.sex),
    age: pick(TRAITS.age),
    build: pick(TRAITS.build),
    mood: pick(TRAITS.mood),
    cut: pick(TRAITS.hairCut),
    hairColour: pick(TRAITS.hairColour),
    beard: pick(TRAITS.beard),
    special: rng.chance(TRAITS.specialShare),
    face: pick(TRAITS.faceSpecial),
    alienFace: pick(TRAITS.alienSpecial),
    cyborgFace: pick(TRAITS.cyborgSpecial),
    alien: pick(TRAITS.alienKind),
    robot: pick(TRAITS.robotKind),
    humanSkin: pick(TRAITS.humanSkin),
    alienSkin: pick(TRAITS.alienSkin),
    head: pick(TRAITS.headgear),
    suit: pick(TRAITS.suit),
    suitColour: pick(TRAITS.suitColour),
    detail: pick(TRAITS.detail),
    place: pick(TRAITS.place),
    light: pick(TRAITS.light),
  };
  const hair = d.cut.coloured ? `${d.cut.words} ${d.hairColour} hair` : d.cut.words;
  const beard = d.sex === 'male' ? [d.beard] : [];
  const kinds = {
    human: { who: `${d.age} ${d.build} ${d.sex} human`, face: [d.mood, `${d.humanSkin} skin`, hair, ...beard, ...(d.special ? [d.face] : [])] },
    cyborg: { who: `${d.age} ${d.build} ${d.sex} cyborg`, face: [d.mood, `${d.humanSkin} skin`, hair, ...beard, d.cyborgFace] },
    alien: { who: `${d.alien.words} alien`, face: [d.mood, `${d.alienSkin} skin`, ...(d.alien.hair ? [hair] : []), d.alienFace] },
    robot: { who: `${d.robot} robot`, face: ['metal face with glowing eyes'] },
  };
  const { who, face } = kinds[d.race];
  const seen = d.head.closed ? [d.head.words, 'face hidden behind the dark visor'] : [...face, d.head.words];
  return [`${who} as a space pilot`, 'head and shoulders', 'facing the viewer', ...seen, `${d.suitColour} ${d.suit}`, d.detail, d.place, d.light].join(', ');
}

/** What the model is asked for: the pilot in one of the three looks. */
export const portraitPrompt = (pilot: string, style: VisualStyleId): string => `Portrait of a ${pilot}, ${LOOK[style]}, no text`;
