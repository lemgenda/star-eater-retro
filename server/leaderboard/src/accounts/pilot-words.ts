/**
 * Draws a pilot by lot from the lists in `data/pilot-traits.json` and words
 * the request for the picture. Every list is drawn from on every seed; what
 * cannot be seen or makes no sense beside the rest is left out.
 */
import * as z from 'zod';
import traitsJson from '../../../../data/pilot-traits.json' with { type: 'json' };
import { Rng } from '../../../../js/modules/core/rng.ts';
import type { Profile } from '../../../../shared/accounts-contract.ts';
import { AGE_GROUPS, GENDERS } from '../../../../shared/player-about.ts';
import type { VisualStyleId } from '../../../../shared/visual-styles.ts';

const words = z.array(z.string().min(1)).min(1);
const races = z.array(z.enum(['human', 'alien', 'cyborg', 'robot'])).min(1);
const flagged = <T extends z.ZodRawShape>(flag: T) => z.array(z.strictObject({ words: z.string().min(1), ...flag })).min(1);

/** What a player may put in place of the lot: age group and gender of the profile. */
export type PilotAbout = Pick<Profile, 'ageGroup' | 'gender'>;

export const pilotTraitsSchema = z.strictObject({
  /** The words for the age group and gender of a player who wants them in the picture. */
  profile: z.strictObject({
    age: z.record(z.enum(AGE_GROUPS), z.strictObject({ words: z.string().min(1), years: words })),
    sex: z.record(z.enum(GENDERS).exclude(['unsaid']), z.string().min(1)),
  }),
  /** How often a human face carries something special. */
  specialShare: z.number().min(0).max(1),
  /** Who has given both age group and gender is mostly human; anyone else is mostly a robot or an alien. */
  race: z.strictObject({ known: races, unknown: races }),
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

/**
 * The same seed draws the same pilot, as long as the lists stay as they are.
 * What `about` gives takes the place of the lot; a robot, which has neither age
 * nor sex, comes only to a player who has not given both.
 */
export function drawPilot(seed: number, about: PilotAbout = { ageGroup: null, gender: null }): string {
  const rng = new Rng(seed);
  const pick = <T>(list: readonly T[]): T => rng.pick(list);
  const drawn = {
    race: pick(about.ageGroup !== null && about.gender !== null ? TRAITS.race.known : TRAITS.race.unknown),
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
  const sex = about.gender === null ? undefined : TRAITS.profile.sex[about.gender];
  // Drawn last, so that the rest of the pilot stays that of the seed.
  const age = about.ageGroup === null ? undefined : TRAITS.profile.age[about.ageGroup];
  const inYears = age === undefined ? '' : ` in their ${pick(age.years)}`;
  const d = { ...drawn, ...(sex === undefined ? {} : { sex }) };
  const person = `${age?.words ?? d.age} ${d.build} ${d.sex}`;
  const hair = d.cut.coloured ? `${d.cut.words} ${d.hairColour} hair` : d.cut.words;
  const beard = d.sex === 'male' ? [d.beard] : [];
  const kinds = {
    human: { who: `${person} human${inYears}`, face: [d.mood, `${d.humanSkin} skin`, hair, ...beard, ...(d.special ? [d.face] : [])] },
    cyborg: { who: `${person} cyborg${inYears}`, face: [d.mood, `${d.humanSkin} skin`, hair, ...beard, d.cyborgFace] },
    alien: { who: `${[age?.words, sex, d.alien.words].filter((word) => word !== undefined).join(' ')} alien${inYears}`, face: [d.mood, `${d.alienSkin} skin`, ...(d.alien.hair ? [hair] : []), d.alienFace] },
    robot: { who: `${d.robot} robot`, face: ['metal face with glowing eyes'] },
  };
  const { who, face } = kinds[d.race];
  const seen = d.head.closed ? [d.head.words, 'face hidden behind the dark visor'] : [...face, d.head.words];
  return [`${who} as a space pilot`, 'head and shoulders', 'facing the viewer', ...seen, `${d.suitColour} ${d.suit}`, d.detail, d.place, d.light].join(', ');
}

/** What the model is asked for: the pilot in one of the three looks. */
export const portraitPrompt = (pilot: string, style: VisualStyleId): string => `Portrait of a ${pilot}, ${LOOK[style]}, no text`;
